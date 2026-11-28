import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { createFakeApi } from "./test/fakeApi.js";
import { makeBuild, makeHero, makeItem } from "./test/fixtures.js";
import { renderApp } from "./test/render.jsx";
import { server } from "./test/server.js";

describe("rotas", () => {
    it("caminho desconhecido mostra 'Página não encontrada.'", () => {
        renderApp("/nao-existe");
        expect(screen.getByText("Página não encontrada.")).toBeInTheDocument();
    });

    it("navega: Home -> herói -> nova build -> volta para o herói", async () => {
        server.use(
            ...createFakeApi({
                heroes: [makeHero({ id: 1, name: "Infernus" })],
                items: [makeItem(1)],
            }).handlers,
        );
        const user = userEvent.setup();
        renderApp("/");

        await user.click(await screen.findByRole("link", { name: "Infernus" }));
        await user.click(await screen.findByRole("link", { name: "Nova build" }));
        expect(
            await screen.findByRole("heading", { name: "Nova build para Infernus" }),
        ).toBeInTheDocument();

        await user.click(screen.getByRole("link", { name: "← Infernus" }));
        expect(
            await screen.findByRole("heading", { name: "Builds" }),
        ).toBeInTheDocument();
    });

    it("navega da página do herói para a edição de uma build", async () => {
        server.use(
            ...createFakeApi({
                heroes: [makeHero({ id: 1, name: "Infernus" })],
                items: [makeItem(1), makeItem(2)],
                builds: [makeBuild({ id: 10, name: "Queima", itemIds: [1, 2] })],
            }).handlers,
        );
        const user = userEvent.setup();
        renderApp("/heroes/1");

        await user.click(await screen.findByRole("link", { name: "Editar" }));

        expect(
            await screen.findByRole("heading", { name: "Editar build de Infernus" }),
        ).toBeInTheDocument();
        expect(screen.getByLabelText("Nome")).toHaveValue("Queima");
    });
});
