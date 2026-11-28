import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import SelectedItems from "../../src/components/SelectedItems.jsx";
import { makeItem } from "../test/fixtures.js";

const items = [makeItem(1), makeItem(2), makeItem(3)];

function setup(props = {}) {
    const onMove = vi.fn();
    const onRemove = vi.fn();
    render(
        <SelectedItems
            items={items}
            onMove={onMove}
            onRemove={onRemove}
            {...props}
        />,
    );
    return { onMove, onRemove, user: userEvent.setup() };
}

describe("SelectedItems", () => {
    it("mostra uma mensagem quando não há itens", () => {
        setup({ items: [] });
        expect(
            screen.getByText("Nenhum item escolhido ainda."),
        ).toBeInTheDocument();
    });

    it("lista os itens na ordem recebida", () => {
        setup();
        const names = screen.getAllByRole("listitem").map((li) => li.textContent);
        expect(names[0]).toContain("Item 1");
        expect(names[1]).toContain("Item 2");
        expect(names[2]).toContain("Item 3");
    });

    it("subir chama onMove(índice, -1)", async () => {
        const { user, onMove } = setup();
        await user.click(
            screen.getByRole("button", { name: "Mover Item 2 para cima" }),
        );
        expect(onMove).toHaveBeenCalledWith(1, -1);
    });

    it("descer chama onMove(índice, 1)", async () => {
        const { user, onMove } = setup();
        await user.click(
            screen.getByRole("button", { name: "Mover Item 2 para baixo" }),
        );
        expect(onMove).toHaveBeenCalledWith(1, 1);
    });

    it("remover chama onRemove(id do item)", async () => {
        const { user, onRemove } = setup();
        await user.click(screen.getByRole("button", { name: "Remover Item 3" }));
        expect(onRemove).toHaveBeenCalledWith(3);
    });

    it("o primeiro não sobe e o último não desce", () => {
        setup();
        expect(
            screen.getByRole("button", { name: "Mover Item 1 para cima" }),
        ).toBeDisabled();
        expect(
            screen.getByRole("button", { name: "Mover Item 3 para baixo" }),
        ).toBeDisabled();
        expect(
            screen.getByRole("button", { name: "Mover Item 2 para cima" }),
        ).toBeEnabled();
    });
});
