import logging

from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import selectinload

from app.database.connection import Session
from app.models.models import Build, BuildItem, Hero, Item

logger = logging.getLogger(__name__)


def get_hero_by_id(id: int, session: Session) -> Hero | None:
    try:
        return session.get(Hero, id)
    except SQLAlchemyError:
        logger.exception("Erro de banco ao buscar herói por id=%s", id)
        session.rollback()
        raise


def get_all_heroes(session: Session) -> list[Hero]:
    try:
        return list(session.scalars(select(Hero).order_by(Hero.name)).all())
    except SQLAlchemyError:
        logger.exception("Erro de banco ao listar heróis")
        session.rollback()
        raise


def get_item_by_id(id: int, session: Session) -> Item | None:
    try:
        return session.get(Item, id)
    except SQLAlchemyError:
        logger.exception("Erro de banco ao buscar item por id=%s", id)
        session.rollback()
        raise


def get_all_items(session: Session) -> list[Item]:
    try:
        return list(session.scalars(select(Item)).all())
    except SQLAlchemyError:
        logger.exception("Erro de banco ao listar itens")
        session.rollback()
        raise


def create_build(build: Build, session: Session) -> Build:
    try:
        session.add(build)
        session.flush()
        session.commit()
        return build
    except SQLAlchemyError:
        logger.exception("Erro de banco ao criar build")
        session.rollback()
        raise


def get_build(id: int, session: Session) -> Build | None:
    try:
        return session.get(Build, id)
    except SQLAlchemyError:
        logger.exception("Erro de banco ao buscar build por id=%s", id)
        session.rollback()
        raise


def delete_build(id: int, session: Session) -> None:
    try:
        build = session.get(Build, id)
        if build is None:
            return
        session.delete(build)
        session.commit()
    except SQLAlchemyError:
        logger.exception("Erro de banco ao remover build por id=%s", id)
        session.rollback()
        raise


def list_build_by_hero(id: int, session: Session) -> list[Build]:
    try:
        stmt = (
            select(Build)
            .options(selectinload(Build.items).joinedload(BuildItem.item))
            .where(Build.hero_id == id)
            .order_by(Build.created_at.desc())
        )
        return list(session.scalars(stmt).all())
    except SQLAlchemyError:
        logger.exception("Erro de banco ao listar builds do herói id=%s", id)
        session.rollback()
        raise


def get_existing_item_ids(ids: list[int], session: Session) -> set[int]:
    if not ids:
        return set()
    try:
        return set(session.scalars(select(Item.id).where(Item.id.in_(ids))).all())
    except SQLAlchemyError:
        logger.exception("Erro de banco ao buscar ids de itens existentes")
        session.rollback()
        raise
