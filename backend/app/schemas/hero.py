from pydantic import BaseModel, ConfigDict


class Hero(BaseModel):
    id: int
    name: str
    hero_type: str
    complexity: int
    lore: str
    tags: list[str]
    icon_url: str
    color_ui: str
    color_style: str

    model_config = ConfigDict(from_attributes=True)
