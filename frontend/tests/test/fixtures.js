
export const makeHero = (overrides = {}) => ({
    id: 1,
    name: "Infernus",
    hero_type: "mystic",
    complexity: 1,
    lore: "lore",
    tags: ["Arsonist", "Explosive"],
    icon_url: "https://example.com/infernus.webp",
    color_ui: "#ff462d",
    color_style: "#c93c26",
    gun_tag: "Rapid Fire",
    role: "Burner",
    playstyle: "Queima tudo",
    hideout_rich_presence: "Mixing Drinks",
    ...overrides,
});

export const makeItem = (id, overrides = {}) => ({
    id,
    name: `Item ${id}`,
    shop_image: `https://example.com/item-${id}.png`,
    item_slot_type: "weapon",
    item_tier: 1,
    cost: 500,
    ...overrides,
});


export const makeBuild = ({
    id = 10,
    heroId = 1,
    itemIds = [1, 2],
    ...rest
} = {}) => ({
    id,
    name: `Build ${id}`,
    description: null,
    hero_id: heroId,
    created_at: "2026-11-01T12:00:00Z",
    items: itemIds.map((itemId, position) => ({
        position,
        item: { id: itemId, name: `Item ${itemId}` },
    })),
    ...rest,
});
