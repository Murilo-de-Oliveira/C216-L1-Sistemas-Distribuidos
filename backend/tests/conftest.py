from typing import get_args
 
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool
 
from app.database.base import Base
from app.database.connection import SessionDep
from app.main import app
from tests.helpers import BIG_ITEM_ID, make_hero, make_item
 
get_session_dependency = get_args(SessionDep)[1].dependency
 
SEEDED_ITEM_IDS = [*range(1, 16), BIG_ITEM_ID]
 
 
@pytest.fixture
def engine():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
 
    @event.listens_for(engine, "connect")
    def _enable_foreign_keys(dbapi_conn, _):
        dbapi_conn.execute("PRAGMA foreign_keys=ON")
 
    Base.metadata.create_all(engine)
    yield engine
    engine.dispose()
 
 
@pytest.fixture
def session(engine):
    with Session(engine) as s:
        s.add_all([make_hero(1, "Infernus"), make_hero(2, "Seven")])
        s.add_all(make_item(i) for i in SEEDED_ITEM_IDS)
        s.commit()
        yield s
 
 
@pytest.fixture
def client(engine, session): 
    def override():
        with Session(engine) as s:
            yield s
 
    app.dependency_overrides[get_session_dependency] = override
    yield TestClient(app)
    app.dependency_overrides.clear()
 