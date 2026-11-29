# C216-L1-Sistemas-Distribuidos
Repositório para atividades práticas da matéria de Sistemas Distribuídos

# Projeto Final - Deadlock Builds

Sistema simples para montar **builds** de heróis de Deadlock: uma build é um herói mais uma lista **ordenada** de itens (ordem de compra). Os dados de heróis e itens vêm da [Deadlock Assets API](https://assets.deadlock-api.com) e ficam salvos em JSON, de onde são importados para o Postgres.

A apresentação do projeto pode ser acessada [aqui](https://youtu.be/6QsIvWn_pXQ).

## Stack

| Parte | Tecnologias |
| --- | --- |
| Backend | Python, FastAPI, SQLAlchemy, Pydantic, Alembic, Poetry |
| Banco | PostgreSQL 16 |
| Frontend | React, Vite, react-router, Biome |
| Testes | Pytest, Vitest + Testing Library + MSW, Playwright |
| Infra | Docker Compose e Makefile |

## Estrutura

```
.
├── backend/
│   ├── app/
│   │   ├── core/          # configuração (DATABASE_URL, ...)
│   │   ├── database/      # conexão e SessionDep
│   │   ├── models/        # Hero, Item, Build, BuildItem
│   │   ├── repositories/  # acesso ao banco
│   │   ├── services/      # regras de negócio das builds
│   │   ├── routers/       # rotas HTTP
│   │   ├── data/          # heroes.json e items.json
│   │   └── utils/seed.py  # importa os JSON para o banco
│   └── tests/
├── frontend/
│   ├── src/               # api/, pages/, components/, test/
│   └── tests/e2e/         # testes Playwright
├── docker-compose.yml
└── Makefile
```

## Como rodar

Pré-requisitos: Docker, Docker Compose, Make, Node.js e Poetry para rodar o backend fora do Docker.

```bash
# 1. sobe frontend + api + banco, aplica as migrations e importa heróis e itens
make docker-setup
```

A API fica em `http://localhost:8000`, com documentação interativa em `/docs`. O frontend usa a porta padrão do Vite `http://localhost:5173`. No frontend, as chamadas vão para `/api/...` e o proxy do Vite repassa para o backend, removendo o prefixo `/api`.

Dentro do Docker o frontend alcança a API por `API_PROXY_TARGET=http://api:8000`.

Para rodar um comando só uma vez em um ambiente novo: `make help` lista todos os alvos.

## Dados de heróis e itens

- Heróis: apenas os jogáveis.
- Itens: apenas os `shopable`.
- `make docker-seed` importa os JSON para o banco e pode ser executado de novo sem duplicar registros.

## API

| Método | Rota | Descrição |
| --- | --- | --- |
| GET | `/heroes/all_heroes` | lista os heróis |
| GET | `/heroes/{id}` | um herói |
| GET | `/heroes/{id}/builds` | builds de um herói |
| GET | `/builds/items` | catálogo de itens |
| POST | `/builds` | cria uma build |
| GET | `/builds/{id}` | uma build |
| PUT | `/builds/{id}` | atualiza nome, descrição e itens |
| DELETE | `/builds/{id}` | apaga a build |

Regras das builds:

- de 1 a **12 itens**, sem repetir o mesmo item na build;
- a ordem dos itens é guardada em `position`;
- `404` quando herói, build ou item não existem; `422` quando a lista de itens é vazia, tem duplicados ou passa do limite.

## Testes

```bash
make backend-test        # pytest (service e rotas)
make backend-test-cov    # com cobertura
make frontend-test       # Vitest: unidade e integração (usa MSW, não precisa do backend)
make frontend-test-e2e   # Playwright: precisa de make docker-setup feito
make check-all           # lint + todos os testes + build
```

## Banco e migrations

```bash
make db-upgrade                    # aplica as migrations pendentes
make db-downgrade                  # desfaz a última
make db-current                    # versão atual
make db-history                    # histórico
make db-migration MSG="descricao"  # gera uma nova migration (autogenerate)
```

## Comandos úteis do Docker

```bash
make docker-up        # sobe e espera os serviços ficarem saudáveis
make docker-logs      # acompanha os logs
make docker-down      # derruba os containers
make docker-clean     # derruba e APAGA o volume do banco
make docker-build     # reconstrói as imagens sem cache
```

`docker compose up -d` não reconstrói imagens sozinho: depois de mudar dependências ou Dockerfile, rode `make docker-build`.
