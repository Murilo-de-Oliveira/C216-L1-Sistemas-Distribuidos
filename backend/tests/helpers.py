from app.models.models import Hero, Item

BIG_ITEM_ID = 2951612397


def make_hero(id: int = 1, name: str = "Infernus", **overrides) -> Hero:
    data = {
        "id": id,
        "name": name,
        "hero_type": "mystic",
        "complexity": 1,
        "lore": "lore",
        "tags": ["a", "b"],
        "icon_url": "https://example.com/icon.webp",
        "color_ui": "#ff462d",
        "color_style": "#c93c26",
    }
    return Hero(**{**data, **overrides})


def make_item(id: int, **overrides) -> Item:
    data = {
        "id": id,
        "name": f"Item {id}",
        "shop_image": f"https://example.com/{id}.png",
        "item_slot_type": "weapon",
        "item_tier": 1,
        "cost": 500,
    }
    return Item(**{**data, **overrides})


def item_ids(build) -> list[int]:
    """Ids dos itens de um Build (ORM), na ordem de compra."""
    return [bi.item_id for bi in sorted(build.items, key=lambda bi: bi.position)]


def body_item_ids(body: dict) -> list[int]:
    """Ids dos itens no JSON de resposta de uma build, na ordem em que vieram."""
    return [entry["item"]["id"] for entry in body["items"]]
