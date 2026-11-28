import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import ItemPicker from "../../src/components/ItemPicker.jsx";
import { makeItem } from "../test/fixtures.js";

// fora de ordem de propósito: o componente é quem ordena (tier, custo, nome)
const items = [
    makeItem(4, {
        name: "Heroic Aura",
        item_slot_type: "spirit",
        item_tier: 3,
        cost: 3000,
    }),
    makeItem(2, {
        name: "Fleetfoot",
        item_slot_type: "vitality",
        item_tier: 2,
        cost: 1250,
    }),
    makeItem(3, {
        name: "Arcane Surge",
        item_slot_type: "spirit",
        item_tier: 1,
        cost: 800,
    }),
    makeItem(1, {
        name: "Basic Magazine",
        item_slot_type: "weapon",
        item_tier: 1,
        cost: 500,
    }),
];

function setup(props = {}) {
    const onAdd = vi.fn();
    render(
        <ItemPicker
            items={items}
            selectedIds={[]}
            onAdd={onAdd}
            full={false}
            {...props}
        />,
    );
    return { onAdd, user: userEvent.setup() };
}

// nomes dos itens exibidos, na ordem da tela
const shown = () =>
    screen.getAllByRole("button").map((button) => {
        const name = items.find((item) =>
            button.textContent.startsWith(item.name),
        )?.name;
        return name ?? button.textContent;
    });

const option = (select) =>
    within(select)
        .getAllByRole("option")
        .map((o) => o.textContent);

describe("ItemPicker", () => {
    it("ordena por tier, depois custo", () => {
        setup();
        expect(shown()).toEqual([
            "Basic Magazine",
            "Arcane Surge",
            "Fleetfoot",
            "Heroic Aura",
        ]);
    });

    it("mostra tier e custo de cada item", () => {
        setup();
        expect(screen.getByRole("button", { name: /Fleetfoot/ })).toHaveTextContent(
            "T2 · 1250",
        );
    });

    it("as opções dos filtros vêm dos dados", () => {
        setup();
        expect(option(screen.getByLabelText("Filtrar por categoria"))).toEqual([
            "Todas as categorias",
            "spirit",
            "vitality",
            "weapon",
        ]);
        expect(option(screen.getByLabelText("Filtrar por tier"))).toEqual([
            "Todos os tiers",
            "Tier 1",
            "Tier 2",
            "Tier 3",
        ]);
    });

    it("busca pelo nome sem diferenciar maiúsculas de minúsculas", async () => {
        const { user } = setup();
        await user.type(screen.getByLabelText("Buscar item"), "aURA");
        expect(shown()).toEqual(["Heroic Aura"]);
    });

    it("filtra por categoria", async () => {
        const { user } = setup();
        await user.selectOptions(
            screen.getByLabelText("Filtrar por categoria"),
            "spirit",
        );
        expect(shown()).toEqual(["Arcane Surge", "Heroic Aura"]);
    });

    it("filtra por tier", async () => {
        const { user } = setup();
        await user.selectOptions(screen.getByLabelText("Filtrar por tier"), "1");
        expect(shown()).toEqual(["Basic Magazine", "Arcane Surge"]);
    });

    it("combina os filtros", async () => {
        const { user } = setup();
        await user.selectOptions(
            screen.getByLabelText("Filtrar por categoria"),
            "spirit",
        );
        await user.selectOptions(screen.getByLabelText("Filtrar por tier"), "1");
        expect(shown()).toEqual(["Arcane Surge"]);
    });

    it("avisa quando nenhum item bate com os filtros", async () => {
        const { user } = setup();
        await user.type(screen.getByLabelText("Buscar item"), "zzz");
        expect(screen.getByText("Nenhum item encontrado.")).toBeInTheDocument();
        expect(screen.queryAllByRole("button")).toHaveLength(0);
    });

    it("clicar em um item chama onAdd com o id", async () => {
        const { user, onAdd } = setup();
        await user.click(screen.getByRole("button", { name: /Fleetfoot/ }));
        expect(onAdd).toHaveBeenCalledWith(2);
    });

    it("item já escolhido fica desabilitado e marcado como adicionado", async () => {
        const { user, onAdd } = setup({ selectedIds: [2] });
        const button = screen.getByRole("button", { name: /Fleetfoot/ });

        expect(button).toBeDisabled();
        expect(button).toHaveTextContent("Adicionado");
        await user.click(button);
        expect(onAdd).not.toHaveBeenCalled();
    });

    it("com o limite atingido, todos os itens ficam desabilitados", () => {
        setup({ full: true });
        for (const button of screen.getAllByRole("button")) {
            expect(button).toBeDisabled();
        }
    });

    it("item sem imagem não quebra", () => {
        setup({ items: [makeItem(9, { name: "Sem foto", shop_image: null })] });
        expect(
            screen.getByRole("button", { name: /Sem foto/ }),
        ).toBeInTheDocument();
    });
});
