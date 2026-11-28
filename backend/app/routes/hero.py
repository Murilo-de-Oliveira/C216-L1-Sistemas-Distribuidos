import logging

from fastapi import APIRouter, HTTPException, status

from app.database.connection import SessionDep
from app.schemas.build import BuildOut
from app.schemas.hero import Hero
from app.services import build as build_service
from app.services import hero as hero_service

logger = logging.getLogger(__name__)
router = APIRouter(tags=["Heróis"], prefix="/heroes")


@router.get(
    "/all_heroes",
    response_model=list[Hero],
    responses={500: {"description": "Erro interno ao buscar heróis"}},
)
def get_all_hero_route(session: SessionDep):
    try:
        return hero_service.get_all_heroes(session)
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("Erro inesperado ao buscar todos os heróis")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Não foi possível buscar os heróis",
        ) from exc


@router.get(
    "/{id}",
    response_model=Hero,
    responses={
        404: {"description": "Herói não encontrado"},
        500: {"description": "Erro interno ao buscar herói"},
    },
)
def get_hero_route(id: int, session: SessionDep):
    try:
        return hero_service.get_hero_by_id(id, session)
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("Erro inesperado ao buscar herói %s", id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Erro ao buscar o herói",
        ) from exc


@router.get(
    "/{id}/builds",
    response_model=list[BuildOut],
    responses={500: {"description": "Erro interno ao listar builds do herói"}},
)
def list_hero_builds(id: int, session: SessionDep):
    try:
        return build_service.list_build_by_hero_service(id, session)
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("Erro inesperado ao listar builds do herói %s", id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Erro ao listar builds do herói",
        ) from exc
