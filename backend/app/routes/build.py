import logging

from fastapi import APIRouter, HTTPException, status

from app.database.connection import SessionDep
from app.schemas.build import BuildCreate, BuildOut, BuildUpdate, Item
from app.services import build as service

logger = logging.getLogger(__name__)
router = APIRouter(tags=["Builds"], prefix="/builds")


@router.post(
    "",
    response_model=BuildOut,
    status_code=status.HTTP_201_CREATED,
    responses={
        404: {"description": "Herói ou item não encontrado"},
        422: {"description": "Dados ou regras da build inválidos"},
        500: {"description": "Erro interno ao criar a build"},
    },
)
def create_build_route(payload: BuildCreate, session: SessionDep):
    try:
        return service.create_build_service(payload, session)
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("Erro inesperado ao criar build")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Erro interno ao criar a build",
        ) from exc


@router.get(
    "/items",
    response_model=list[Item],
    responses={500: {"description": "Erro interno ao listar itens"}},
)
def list_items_route(session: SessionDep):
    try:
        return service.list_all_items_service(session)
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("Erro inesperado ao listar itens para build")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Erro interno ao listar os itens",
        ) from exc


@router.get(
    "/{id}",
    response_model=BuildOut,
    status_code=status.HTTP_200_OK,
    responses={
        404: {"description": "Build não encontrada"},
        500: {"description": "Erro interno ao buscar a build"},
    },
)
def get_build_route(id: int, session: SessionDep):
    try:
        return service.get_build_service(id, session)
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("Erro inesperado ao buscar build %s", id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Erro interno ao buscar a build",
        ) from exc


@router.put(
    "/{id}",
    response_model=BuildOut,
    status_code=status.HTTP_200_OK,
    responses={
        404: {"description": "Build ou item não encontrado"},
        422: {"description": "Dados ou regras da build inválidos"},
        500: {"description": "Erro interno ao atualizar a build"},
    },
)
def update_build_route(id: int, payload: BuildUpdate, session: SessionDep):
    try:
        return service.update_build_service(id, payload, session)
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("Erro inesperado ao atualizar build %s", id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Erro interno ao atualizar a build",
        ) from exc


@router.delete(
    "/{id}",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={
        404: {"description": "Build não encontrada"},
        500: {"description": "Erro interno ao remover a build"},
    },
)
def delete_build_route(id: int, session: SessionDep):
    try:
        return service.delete_build_service(id, session)
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("Erro inesperado ao remover build %s", id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Erro interno ao remover a build",
        ) from exc
