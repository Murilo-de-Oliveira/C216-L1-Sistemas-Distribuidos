from fastapi import HTTPException
from sqlalchemy.exc import SQLAlchemyError

from app.repositories import repository
from app.database.connection import Session


def get_hero_by_id(id: int, session: Session):
    try:
        hero = repository.get_hero_by_id(id, session)
    except SQLAlchemyError as exc:
        raise HTTPException(
            status_code=500, detail="Erro ao buscar o herói"
        ) from exc

    if hero is None:
        raise HTTPException(status_code=404, detail="Herói não encontrado")

    return hero


def get_all_heroes(session: Session):
    try:
        return repository.get_all_heroes(session)
    except SQLAlchemyError as exc:
        raise HTTPException(
            status_code=500, detail="Não foi possível buscar os heróis"
        ) from exc