from fastapi import HTTPException
from sqlalchemy.exc import SQLAlchemyError

from app.schemas.build import BuildCreate, BuildUpdate
from app.models.models import Build, BuildItem, Item
from app.repositories.repository import (
    create_build,
    delete_build,
    get_build,
    get_existing_item_ids,
    get_hero_by_id,
    list_build_by_hero,
    get_all_items,
)
from app.database.connection import Session

MAX_ITEMS = 12


def _validate_items(item_ids: list[int], session: Session) -> None:
    if not item_ids:
        raise HTTPException(status_code=422, detail="A build precisa ter ao menos 1 item")
    if len(item_ids) > MAX_ITEMS:
        raise HTTPException(
            status_code=422, detail=f"Máximo de {MAX_ITEMS} itens por build"
        )
    if len(set(item_ids)) != len(item_ids):
        raise HTTPException(status_code=422, detail="Há itens repetidos na build")

    try:
        existing_ids = get_existing_item_ids(item_ids, session)
    except SQLAlchemyError as exc:
        raise HTTPException(
            status_code=500, detail="Erro ao validar os itens da build"
        ) from exc

    missing = set(item_ids) - set(existing_ids)
    if missing:
        raise HTTPException(
            status_code=404, detail=f"Itens não encontrados: {sorted(missing)}"
        )


def _to_build_items(item_ids: list[int]) -> list[BuildItem]:
    return [BuildItem(item_id=item_id, position=pos) for pos, item_id in enumerate(item_ids)]


def _get_build_or_404(id: int, session: Session) -> Build:
    try:
        build = get_build(id, session)
    except SQLAlchemyError as exc:
        raise HTTPException(
            status_code=500, detail="Erro ao buscar a build"
        ) from exc

    if build is None:
        raise HTTPException(status_code=404, detail="Build não encontrada")
    return build


def create_build_service(payload: BuildCreate, session: Session):
    try:
        hero = get_hero_by_id(payload.hero_id, session)
    except SQLAlchemyError as exc:
        raise HTTPException(
            status_code=500, detail="Erro ao verificar o herói da build"
        ) from exc

    if hero is None:
        raise HTTPException(status_code=404, detail="Herói não encontrado")

    _validate_items(payload.items, session)

    try:
        build = Build(
            name=payload.name,
            description=payload.description,
            hero_id=payload.hero_id,
        )
        build.items = _to_build_items(payload.items)
        return create_build(build, session)
    except HTTPException:
        raise
    except SQLAlchemyError as exc:
        session.rollback()
        raise HTTPException(
            status_code=500, detail="Não foi possível criar a build"
        ) from exc


def get_build_service(id: int, session: Session):
    return _get_build_or_404(id, session)


def update_build_service(id: int, payload: BuildUpdate, session: Session):
    build = _get_build_or_404(id, session)
    _validate_items(payload.items, session)

    if not payload.name:
        raise HTTPException(status_code=422, detail="Selecione um nome para a build.")

    try:
        build.name = payload.name
        build.description = payload.description

        build.items.clear()
        session.flush()
        build.items = _to_build_items(payload.items)

        session.commit()
        return get_build(id, session)
    except HTTPException:
        raise
    except SQLAlchemyError as exc:
        session.rollback()
        raise HTTPException(
            status_code=500, detail="Não foi possível atualizar a build"
        ) from exc


def delete_build_service(id: int, session: Session) -> None:
    _get_build_or_404(id, session)
    try:
        delete_build(id, session)
    except SQLAlchemyError as exc:
        session.rollback()
        raise HTTPException(
            status_code=500, detail="Não foi possível remover a build"
        ) from exc


def list_build_by_hero_service(id: int, session: Session) -> list[Build]:
    try:
        return list_build_by_hero(id, session)
    except SQLAlchemyError as exc:
        raise HTTPException(
            status_code=500, detail="Erro ao listar builds do herói"
        ) from exc


def list_all_items_service(session: Session) -> list[Item]:
    try:
        return get_all_items(session)
    except SQLAlchemyError as exc:
        raise HTTPException(
            status_code=500, detail="Erro ao listar os itens"
        ) from exc