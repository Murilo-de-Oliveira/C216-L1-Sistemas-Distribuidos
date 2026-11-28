import pytest
from sqlalchemy import func, select

from app.models.models import Build, BuildItem
from tests.helpers import BIG_ITEM_ID, body_item_ids


def payload(items=(3, 1, 2), hero_id=1, name="Burn", description="Build de queima"):
    return {
        "name": name,
        "description": description,
        "hero_id": hero_id,
        "items": list(items),
    }


def update_payload(items=(1, 2, 3), name="Novo nome", description=None):
    return {"name": name, "description": description, "items": list(items)}


def create(client, **kwargs):
    response = client.post("/builds", json=payload(**kwargs))
    assert response.status_code == 201, response.text
    return response.json()


def count(session, model) -> int:
    return session.scalar(select(func.count()).select_from(model))


# ------------------------------------------------------------------ POST


class TestCreateRoute:
    def test_returns_201_with_the_created_build(self, client):
        response = client.post("/builds", json=payload())

        assert response.status_code == 201
        body = response.json()
        assert body["id"] > 0
        assert (body["name"], body["description"], body["hero_id"]) == (
            "Burn",
            "Build de queima",
            1,
        )
        assert body["created_at"]
        assert body_item_ids(body) == [3, 1, 2]
        assert [entry["position"] for entry in body["items"]] == [0, 1, 2]

    def test_item_details_come_nested(self, client):
        body = create(client, items=[1])
        assert body["items"][0]["item"]["name"] == "Item 1"

    def test_accepts_item_with_id_above_32_bits(self, client):
        assert body_item_ids(create(client, items=[BIG_ITEM_ID])) == [BIG_ITEM_ID]

    def test_description_is_optional(self, client):
        response = client.post(
            "/builds", json={"name": "x", "hero_id": 1, "items": [1]}
        )
        assert response.status_code == 201
        assert response.json()["description"] is None

    def test_hero_not_found(self, client):
        assert client.post("/builds", json=payload(hero_id=99)).status_code == 404

    def test_item_not_found(self, client):
        response = client.post("/builds", json=payload(items=[1, 99]))
        assert response.status_code == 404
        assert "99" in response.json()["detail"]

    @pytest.mark.parametrize("items", [[], [1, 1]], ids=["vazia", "repetido"])
    def test_business_rule_violations_return_422(self, client, items):
        assert client.post("/builds", json=payload(items=items)).status_code == 422

    def test_error_response_saves_nothing(self, client, session):
        client.post("/builds", json=payload(items=[1, 99]))
        assert count(session, Build) == 0
        assert count(session, BuildItem) == 0

    @pytest.mark.parametrize(
        "body",
        [
            {"hero_id": 1, "items": [1]},  # sem name
            {"name": "x", "items": [1]},  # sem hero_id
            {"name": "x", "hero_id": 1},  # sem items
            {"name": "x", "hero_id": "abc", "items": [1]},  # hero_id inválido
            {"name": "x", "hero_id": 1, "items": "1,2"},  # items não é lista
            {"name": "x", "hero_id": 1, "items": ["a"]},  # item não numérico
        ],
        ids=[
            "sem_name",
            "sem_hero_id",
            "sem_items",
            "hero_id_texto",
            "items_texto",
            "item_texto",
        ],
    )
    def test_malformed_payload_returns_422(self, client, body):
        assert client.post("/builds", json=body).status_code == 422


# ------------------------------------------------------------------- GET


class TestGetRoute:
    def test_returns_the_build(self, client):
        created = create(client)
        response = client.get(f"/builds/{created['id']}")

        assert response.status_code == 200
        body = response.json()
        assert body["id"] == created["id"]
        assert body_item_ids(body) == [3, 1, 2]

    def test_not_found(self, client):
        assert client.get("/builds/999").status_code == 404

    def test_non_numeric_id_returns_422(self, client):
        assert client.get("/builds/abc").status_code == 422


class TestListItemsRoute:
    def test_returns_the_catalog(self, client):
        response = client.get("/builds/items")

        # se a rota /{id} capturasse "items", viria 422 em vez de 200
        assert response.status_code == 200
        items = response.json()
        assert len(items) == 16
        assert {"id", "name"} <= set(items[0])
        assert BIG_ITEM_ID in {item["id"] for item in items}


# ------------------------------------------------------------------- PUT


class TestUpdateRoute:
    def test_updates_name_description_and_items(self, client):
        build = create(client, items=[1, 2, 3])

        response = client.put(
            f"/builds/{build['id']}",
            json=update_payload(items=[3, 4, 1], name="Renomeada", description="nova"),
        )

        assert response.status_code == 200
        body = response.json()
        assert (body["name"], body["description"]) == ("Renomeada", "nova")
        assert body_item_ids(body) == [3, 4, 1]
        assert body["hero_id"] == 1  # herói não muda

    def test_change_is_persisted(self, client):
        build = create(client, items=[1, 2, 3])
        client.put(f"/builds/{build['id']}", json=update_payload(items=[5, 6]))

        body = client.get(f"/builds/{build['id']}").json()
        assert body["name"] == "Novo nome"
        assert body_item_ids(body) == [5, 6]

    def test_description_can_be_cleared(self, client):
        build = create(client, description="algo")
        response = client.put(
            f"/builds/{build['id']}", json=update_payload(description=None)
        )
        assert response.json()["description"] is None

    def test_same_items_in_new_order(self, client):
        build = create(client, items=[1, 2, 3])
        response = client.put(
            f"/builds/{build['id']}", json=update_payload(items=[3, 2, 1])
        )
        assert body_item_ids(response.json()) == [3, 2, 1]

    def test_build_not_found(self, client):
        assert client.put("/builds/999", json=update_payload()).status_code == 404

    @pytest.mark.parametrize(
        ("items", "status"),
        [([], 422), ([1, 1], 422), ([1, 99], 404)],
        ids=["vazia", "repetido", "item_inexistente"],
    )
    def test_invalid_items_leave_the_build_untouched(self, client, items, status):
        build = create(client, items=[1, 2, 3])

        response = client.put(
            f"/builds/{build['id']}",
            json=update_payload(items=items, name="NAO DEVE SALVAR"),
        )

        assert response.status_code == status
        body = client.get(f"/builds/{build['id']}").json()
        assert body["name"] == "Burn"
        assert body_item_ids(body) == [1, 2, 3]

    @pytest.mark.parametrize(
        "body",
        [{"description": None, "items": [1]}, {"name": "x", "description": None}],
        ids=["sem_name", "sem_items"],
    )
    def test_malformed_payload_returns_422(self, client, body):
        build = create(client)
        assert client.put(f"/builds/{build['id']}", json=body).status_code == 422

    def test_does_not_touch_other_builds(self, client):
        other = create(client, items=[4, 5], name="Outra")
        build = create(client, items=[1, 2])
        client.put(f"/builds/{build['id']}", json=update_payload(items=[3]))
        assert body_item_ids(client.get(f"/builds/{other['id']}").json()) == [4, 5]


# ---------------------------------------------------------------- DELETE


class TestDeleteRoute:
    def test_returns_204_without_body_and_removes_the_build(self, client):
        build = create(client)

        response = client.delete(f"/builds/{build['id']}")

        assert response.status_code == 204
        assert response.content == b""
        assert client.get(f"/builds/{build['id']}").status_code == 404

    def test_removes_item_links_but_keeps_catalog(self, client, session):
        build = create(client, items=[1, 2, 3])
        client.delete(f"/builds/{build['id']}")

        assert count(session, BuildItem) == 0
        assert len(client.get("/builds/items").json()) == 16

    def test_not_found(self, client):
        assert client.delete("/builds/999").status_code == 404

    def test_second_delete_returns_404(self, client):
        build = create(client)
        assert client.delete(f"/builds/{build['id']}").status_code == 204
        assert client.delete(f"/builds/{build['id']}").status_code == 404

    def test_only_deletes_the_requested_build(self, client):
        keep = create(client, name="Fica", items=[4, 5])
        gone = create(client, name="Sai", items=[1, 2])

        client.delete(f"/builds/{gone['id']}")

        assert client.get(f"/builds/{keep['id']}").json()["name"] == "Fica"


# ------------------------------------------------------------------ fluxo


def test_full_crud_flow(client):
    created = create(client, items=[1, 2, 3])
    build_id = created["id"]

    assert body_item_ids(client.get(f"/builds/{build_id}").json()) == [1, 2, 3]

    updated = client.put(
        f"/builds/{build_id}", json=update_payload(items=[3, 1], name="v2")
    )
    assert updated.status_code == 200
    assert body_item_ids(updated.json()) == [3, 1]

    assert client.delete(f"/builds/{build_id}").status_code == 204
    assert client.get(f"/builds/{build_id}").status_code == 404
