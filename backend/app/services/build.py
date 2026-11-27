from fastapi import HTTPException

from app.schemas.build import BuildCreate, BuildUpdate
from app.models.models import Build, BuildItem, Item
from app.repositories.repository import (
    create_build,
    delete_build,
    get_build,
    get_existing_item_ids,
    get_hero_by_id,
    list_build_by_hero,
    get_all_items
)
from app.database.connection import Session

MAX_ITEMS = 12


def _validate_items(item_ids: list[int], session: Session) -> None:
    if not item_ids:
        raise HTTPException(status_code=422, detail="A build precisa ter ao menos 1 item")
    if len(item_ids) > MAX_ITEMS:
        raise HTTPException(status_code=422, detail=f"Máximo de {MAX_ITEMS} itens por build")
    if len(set(item_ids)) != len(item_ids):
        raise HTTPException(status_code=422, detail="Há itens repetidos na build")
    missing = set(item_ids) - get_existing_item_ids(item_ids, session)
    if missing:
        raise HTTPException(status_code=404, detail=f"Itens não encontrados: {sorted(missing)}")


def _to_build_items(item_ids: list[int]) -> list[BuildItem]:
    return [BuildItem(item_id=item_id, position=pos) for pos, item_id in enumerate(item_ids)]


def _get_build_or_404(id: int, session: Session) -> Build:
    build = get_build(id, session)
    if build is None:
        raise HTTPException(status_code=404, detail="Build não encontrada")
    return build


def create_build_service(payload: BuildCreate, session: Session):
    if get_hero_by_id(payload.hero_id, session) is None:
        raise HTTPException(status_code=404, detail="Herói não encontrado")
    _validate_items(payload.items, session)

    build = Build(name=payload.name, description=payload.description, hero_id=payload.hero_id)
    build.items = _to_build_items(payload.items)
    return create_build(build, session)


def get_build_service(id: int, session: Session):
    return _get_build_or_404(id, session)


def update_build_service(id: int, payload: BuildUpdate, session: Session):
    build = _get_build_or_404(id, session)
    _validate_items(payload.items, session)

    build.name = payload.name
    build.description = payload.description

    build.items.clear()
    session.flush()
    build.items = _to_build_items(payload.items)

    session.commit()
    return get_build(id, session)


def delete_build_service(id: int, session: Session) -> None:
    _get_build_or_404(id, session)
    delete_build(id, session)


def list_build_by_hero_service(id: int, session: Session) -> list[Build]:
    return list_build_by_hero(id, session)


def list_all_items_service(session: Session) -> list[Item]:
    return get_all_items(session)