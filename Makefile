.DEFAULT_GOAL := help

.PHONY: help \
	backend-install backend-test backend-test-cov backend-lint backend-format backend-run \
	db-upgrade db-downgrade db-current db-history db-migration \
	frontend-install frontend-dev frontend-lint frontend-format frontend-check frontend-test frontend-test-e2e frontend-build \
	docker-build docker-up docker-down docker-restart docker-logs docker-clean docker-seed docker-setup \
	check-all

BACKEND := cd backend
POETRY := $(BACKEND) && poetry run
PYTEST := $(POETRY) pytest
COMPOSE := docker compose
NPM := npm --prefix frontend

backend-install:
	$(BACKEND) && poetry install

backend-test:
	$(PYTEST)

backend-test-cov:
	$(PYTEST) --cov=app --cov-report=term-missing

backend-lint:
	$(POETRY) ruff check .

backend-format:
	$(POETRY) ruff format .

backend-run:
	$(POETRY) uvicorn app.main:app --reload

db-upgrade:
	$(COMPOSE) exec api alembic upgrade head

db-downgrade:
	$(COMPOSE) exec api alembic downgrade -1

db-current:
	$(COMPOSE) exec api alembic current

db-history:
	$(COMPOSE) exec api alembic history

db-migration:
	$(COMPOSE) run --rm -v "$(CURDIR)/backend/app/alembic/versions:/app/alembic/versions" api alembic revision --autogenerate -m "$(MSG)"

frontend-install:
	$(NPM) ci

frontend-dev:
	$(NPM) run dev

frontend-lint:
	$(NPM) run lint

frontend-format:
	$(NPM) run format

frontend-check:
	$(NPM) run check

frontend-test:
	$(NPM) run test

frontend-test-e2e:
	$(NPM) run test:e2e

frontend-build:
	$(NPM) run build

docker-build:
	$(COMPOSE) build --no-cache

docker-up:
	$(COMPOSE) up -d --wait

docker-down:
	$(COMPOSE) down

docker-restart: docker-down docker-up

docker-logs:
	$(COMPOSE) logs -f

docker-clean:
	$(COMPOSE) down -v

docker-seed:
	$(COMPOSE) run --rm api python -m app.utils.seed

docker-setup: docker-up db-upgrade docker-seed

check-all: backend-lint backend-test frontend-check frontend-test frontend-build frontend-test-e2e

help:
	@echo "Primeira vez: make docker-setup  (depois: make frontend-install)"
	@echo ""
	@echo "Backend (local, com Poetry):"
	@echo "  make backend-install    - instala dependencias"
	@echo "  make backend-test       - executa os testes"
	@echo "  make backend-test-cov   - executa os testes e mostra a cobertura"
	@echo "  make backend-lint       - verifica o codigo"
	@echo "  make backend-format     - formata o codigo"
	@echo "  make backend-run        - inicia o servidor local"
	@echo ""
	@echo "Docker:"
	@echo "  make docker-build       - gera as imagens (sem cache)"
	@echo "  make docker-up          - sobe api e banco em background e espera ficarem saudaveis"
	@echo "  make docker-down        - derruba os containers"
	@echo "  make docker-restart     - reinicia os containers"
	@echo "  make docker-logs        - acompanha os logs dos servicos"
	@echo "  make docker-clean       - derruba os containers E apaga os volumes"
	@echo "  make docker-seed        - importa herois e itens para o banco"
	@echo "  make docker-setup       - docker-up + db-upgrade + docker-seed"
	@echo ""
	@echo "Banco (Alembic):"
	@echo "  make db-upgrade         - aplica as migrations pendentes"
	@echo "  make db-downgrade       - desfaz a ultima migration"
	@echo "  make db-current         - mostra a versao atual do banco"
	@echo "  make db-history         - lista o historico de migrations"
	@echo "  make db-migration MSG=\"desc\" - cria uma nova migration"
	@echo ""
	@echo "Frontend:"
	@echo "  make frontend-install   - instala as dependencias"
	@echo "  make frontend-dev       - inicia o frontend local"
	@echo "  make frontend-lint      - verifica os arquivos"
	@echo "  make frontend-format    - formata os arquivos"
	@echo "  make frontend-check     - lint + formatacao"
	@echo "  make frontend-test      - testes de unidade e integracao"
	@echo "  make frontend-test-e2e  - testes E2E (precisa do docker-setup feito)"
	@echo "  make frontend-build     - gera o build de producao"
	@echo ""
	@echo "Utilitários:"
	@echo "  make check-all          - valida backend e frontend"
