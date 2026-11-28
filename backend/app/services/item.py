from fastapi import HTTPException
from sqlalchemy.exc import SQLAlchemyError

from app.database.connection import Session
from app.repositories import repository


def get_item_by_id(id: int, session: Session):
    try:
        item = repository.get_item_by_id(id, session)
    except SQLAlchemyError as exc:
        raise HTTPException(
            status_code=500, detail="Erro ao buscar o item"
        ) from exc

    if item is None:
        raise HTTPException(status_code=404, detail="Item não encontrado")

    return item


def get_all_items(session: Session):
    try:
        return repository.get_all_items(session)
    except SQLAlchemyError as exc:
        raise HTTPException(
            status_code=500, detail="Não foi possível buscar os itens"
        ) from exc