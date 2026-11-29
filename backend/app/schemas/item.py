from pydantic import BaseModel


class Item(BaseModel):
    id: int
    name: str
    shop_image: str
    item_slot_type: str
    item_tier: int
    cost: int
