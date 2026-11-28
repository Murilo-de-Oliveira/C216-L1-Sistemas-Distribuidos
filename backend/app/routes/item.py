import logging

from fastapi import APIRouter, HTTPException, status

from app.database.connection import SessionDep
from app.schemas.item import Item
from app.services import item as service

logger = logging.getLogger(__name__)
router = APIRouter(tags=["Itens"], prefix="/items")


@router.get(
    "/all_items",
    response_model=list[Item],
    responses={500: {"description": "Erro interno ao buscar itens"}},
)
def get_all_item_route(session: SessionDep):
    try:
        return service.get_all_items(session)
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("Erro inesperado ao buscar todos os itens")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Não foi possível buscar os itens",
        ) from exc


@router.get(
    "/{id}",
    response_model=Item,
    responses={
        404: {"description": "Item não encontrado"},
        500: {"description": "Erro interno ao buscar item"},
    },
)
def get_item_route(id: int, session: SessionDep):
    try:
        return service.get_item_by_id(id, session)
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("Erro inesperado ao buscar item %s", id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Erro ao buscar o item",
        ) from exc
