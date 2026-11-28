import json
from pathlib import Path

from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.core.config import DATABASE_URL
from app.models.models import Hero, Item

DATA_DIR = Path(__file__).resolve().parents[1] / "data"  # app/data
HEROES_PATH = DATA_DIR / "heroes.json"
ITEMS_PATH = DATA_DIR / "items.json"


def rgb_to_hex(rgb: list[int]) -> str:
    return "#{:02x}{:02x}{:02x}".format(*tuple(rgb))


def hero_from_json(raw: dict) -> Hero:
    return Hero(
        id=raw["id"],
        name=raw["name"],
        lore=raw["description"]["lore"],
        hero_type=raw["hero_type"],
        complexity=raw["complexity"],
        icon_url=raw["images"]["icon_hero_card_webp"],
        tags=raw["tags"],
        color_ui=rgb_to_hex(raw["colors"]["ui"]),
        color_style=rgb_to_hex(raw["colors"]["style"]),
    )


def item_from_json(raw: dict) -> Item:
    return Item(
        name=raw["name"],
        shop_image=raw.get("shop_image"),
        item_slot_type=raw.get("item_slot_type"),
        item_tier=raw.get("item_tier"),
        cost=raw.get("cost"),
    )


def load_json(path: Path) -> list[dict]:
    return json.loads(path.read_text(encoding="utf-8"))


def import_heroes(session: Session, path: Path = HEROES_PATH) -> int:
    playable = [
        h
        for h in load_json(path)
        if h.get("player_selectable") and not h.get("disabled")
    ]
    for raw in playable:
        session.merge(hero_from_json(raw))
    return len(playable)


def import_items(session: Session, path: Path = ITEMS_PATH) -> int:
    items = [i for i in load_json(path) if i.get("shopable")]
    for raw in items:
        session.merge(item_from_json(raw))
    return len(items)


def main() -> None:
    engine = create_engine(DATABASE_URL)
    with Session(engine) as session, session.begin():
        print("heróis:", import_heroes(session))
        print("itens:", import_items(session))


if __name__ == "__main__":
    main()
