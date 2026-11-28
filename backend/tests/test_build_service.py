from datetime import UTC, datetime

import pytest
from fastapi import HTTPException
from sqlalchemy import func, select

from app.models.models import Build, BuildItem, Hero, Item
from app.schemas.build import BuildCreate, BuildUpdate
from app.services import build as service
from tests.conftest import SEEDED_ITEM_IDS
from tests.helpers import BIG_ITEM_ID, item_ids


def create(
    session, items=(3, 1, 2), hero_id=1, name="Burn", description="Build de queima"
):
    payload = BuildCreate(
        name=name, description=description, hero_id=hero_id, items=list(items)
    )
    return service.create_build_service(payload, session)


def update(session, build_id, items, name="Novo nome", description=None):
    payload = BuildUpdate(name=name, description=description, items=list(items))
    return service.update_build_service(build_id, payload, session)


def count(session, model) -> int:
    return session.scalar(select(func.count()).select_from(model))


# ---------------------------------------------------------------- create


class TestCreate:
    def test_saves_build_with_items_in_purchase_order(self, session):
        build = create(session, items=[3, 1, 2])

        assert build.id is not None
        assert (build.name, build.description, build.hero_id) == (
            "Burn",
            "Build de queima",
            1,
        )
        assert item_ids(build) == [3, 1, 2]
        assert sorted(bi.position for bi in build.items) == [0, 1, 2]

    def test_accepts_item_with_id_above_32_bits(self, session):
        build = create(session, items=[1, BIG_ITEM_ID])
        assert item_ids(build) == [1, BIG_ITEM_ID]

    def test_hero_not_found(self, session):
        with pytest.raises(HTTPException) as exc:
            create(session, hero_id=99)
        assert exc.value.status_code == 404

    def test_unknown_items_are_reported_together(self, session):
        with pytest.raises(HTTPException) as exc:
            create(session, items=[1, 98, 99])
        assert exc.value.status_code == 404
        assert "98" in exc.value.detail and "99" in exc.value.detail

    @pytest.mark.parametrize(
        "items",
        [[], [1, 1], [2, 3, 2]],
        ids=["vazia", "repetido", "repetido_no_meio"],
    )
    def test_invalid_item_lists_are_rejected(self, session, items):
        with pytest.raises(HTTPException) as exc:
            create(session, items=items)
        assert exc.value.status_code == 422

    def test_rejects_more_than_max_items(self, session):
        too_many = list(range(1, service.MAX_ITEMS + 2))
        with pytest.raises(HTTPException) as exc:
            create(session, items=too_many)
        assert exc.value.status_code == 422

    def test_accepts_exactly_max_items(self, session):
        build = create(session, items=list(range(1, service.MAX_ITEMS + 1)))
        assert len(build.items) == service.MAX_ITEMS

    def test_failed_validation_saves_nothing(self, session):
        with pytest.raises(HTTPException):
            create(session, items=[1, 99])
        assert count(session, Build) == 0
        assert count(session, BuildItem) == 0


# ------------------------------------------------------------------- get


class TestGet:
    def test_returns_the_build(self, session):
        created = create(session)
        found = service.get_build_service(created.id, session)
        assert found.id == created.id
        assert item_ids(found) == [3, 1, 2]

    def test_not_found(self, session):
        with pytest.raises(HTTPException) as exc:
            service.get_build_service(999, session)
        assert exc.value.status_code == 404


# ---------------------------------------------------------------- update


class TestUpdate:
    def test_changes_name_and_description(self, session):
        build = create(session, items=[1, 2])
        updated = update(
            session, build.id, [1, 2], name="Renomeada", description="nova desc"
        )
        assert (updated.name, updated.description) == ("Renomeada", "nova desc")

    def test_can_clear_description(self, session):
        build = create(session, description="algo")
        assert (
            update(session, build.id, [1, 2, 3], description=None).description is None
        )

    def test_replaces_items_and_order(self, session):
        build = create(session, items=[1, 2, 3])
        updated = update(session, build.id, [7, 8])
        assert item_ids(updated) == [7, 8]
        assert count(session, BuildItem) == 2  # os antigos foram removidos

    def test_keeps_some_items_and_reorders(self, session):
        # mantém itens que já estavam na build: não pode violar UNIQUE(build_id, item_id)
        build = create(session, items=[1, 2, 3])
        updated = update(session, build.id, [3, 4, 1])
        assert item_ids(updated) == [3, 4, 1]

    def test_same_items_in_new_order(self, session):
        build = create(session, items=[1, 2, 3])
        assert item_ids(update(session, build.id, [3, 2, 1])) == [3, 2, 1]

    def test_does_not_change_hero(self, session):
        build = create(session, hero_id=2)
        assert update(session, build.id, [1]).hero_id == 2

    def test_does_not_touch_other_builds(self, session):
        other = create(session, items=[4, 5], name="Outra")
        build = create(session, items=[1, 2])
        update(session, build.id, [3])
        session.expire_all()
        assert item_ids(service.get_build_service(other.id, session)) == [4, 5]

    def test_build_not_found(self, session):
        with pytest.raises(HTTPException) as exc:
            update(session, 999, [1])
        assert exc.value.status_code == 404

    @pytest.mark.parametrize(
        ("items", "status"),
        [([], 422), ([1, 1], 422), ([1, 99], 404)],
        ids=["vazia", "repetido", "item_inexistente"],
    )
    def test_invalid_update_keeps_original_build(self, session, items, status):
        build = create(session, items=[1, 2, 3])
        build_id = build.id

        with pytest.raises(HTTPException) as exc:
            update(session, build_id, items, name="NAO DEVE SALVAR")
        assert exc.value.status_code == status

        session.expire_all()
        original = service.get_build_service(build_id, session)
        assert original.name == "Burn"
        assert item_ids(original) == [1, 2, 3]


# ---------------------------------------------------------------- delete


class TestDelete:
    def test_removes_build_and_its_links_but_not_the_catalog(self, session):
        build = create(session, items=[1, 2, 3])
        build_id = build.id

        assert service.delete_build_service(build_id, session) is None

        assert count(session, Build) == 0
        assert count(session, BuildItem) == 0
        assert count(session, Item) == len(SEEDED_ITEM_IDS)
        assert count(session, Hero) == 2

    def test_only_deletes_the_requested_build(self, session):
        keep = create(session, items=[4, 5], name="Fica")
        gone = create(session, items=[1, 2], name="Sai")
        keep_id, gone_id = keep.id, gone.id

        service.delete_build_service(gone_id, session)

        assert service.get_build_service(keep_id, session).name == "Fica"
        assert count(session, BuildItem) == 2

    def test_not_found(self, session):
        with pytest.raises(HTTPException) as exc:
            service.delete_build_service(999, session)
        assert exc.value.status_code == 404

    def test_deleting_twice_returns_404_the_second_time(self, session):
        build = create(session)
        build_id = build.id
        service.delete_build_service(build_id, session)
        with pytest.raises(HTTPException) as exc:
            service.delete_build_service(build_id, session)
        assert exc.value.status_code == 404


# ----------------------------------------------------------- list_by_hero


class TestListByHero:
    def test_returns_only_builds_of_that_hero(self, session):
        create(session, name="A", hero_id=1)
        create(session, name="B", hero_id=2)
        assert [b.name for b in service.list_build_by_hero_service(1, session)] == ["A"]

    def test_newest_first(self, session):
        old = create(session, name="Antiga")
        new = create(session, name="Nova")
        # datas explícitas: não depende da resolução do relógio
        old.created_at = datetime(2026, 1, 1, tzinfo=UTC)
        new.created_at = datetime(2026, 6, 1, tzinfo=UTC)
        session.commit()

        names = [b.name for b in service.list_build_by_hero_service(1, session)]
        assert names == ["Nova", "Antiga"]

    def test_hero_without_builds_returns_empty_list(self, session):
        assert service.list_build_by_hero_service(2, session) == []


# ------------------------------------------------------------- list items


def test_list_all_items_returns_the_whole_catalog(session):
    items = service.list_all_items_service(session)
    assert sorted(i.id for i in items) == sorted(SEEDED_ITEM_IDS)
