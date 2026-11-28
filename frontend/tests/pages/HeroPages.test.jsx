import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createFakeApi } from "../test/fakeApi.js";
import { makeBuild, makeHero } from "../test/fixtures.js";
import { renderApp } from "../test/render.jsx";
import { server } from "../test/server.js";

afterEach(() => vi.restoreAllMocks());

const heroes = [
    makeHero({ id: 1, name: "Infernus" }),
    makeHero({ id: 2, name: "Seven" }),
];

function setup(builds = []) {
    const api = createFakeApi({ heroes, builds });
    server.use(...api.handlers);
    return api;
}

// o <li> do card da build, a partir do nome dela
const buildCard = (name) => screen.getByRole("heading", { name }).closest("li");

describe("HeroPage", () => {
    it("mostra os dados do herói", async () => {
        setup();
        renderApp("/heroes/1");

        expect(
            await screen.findByRole("heading", { name: "Infernus" }),
        ).toBeInTheDocument();
        expect(screen.getByText("mystic · Burner")).toBeInTheDocument();
        expect(screen.getByText("Queima tudo")).toBeInTheDocument();
        expect(screen.getByText("Arsonist")).toBeInTheDocument();
        expect(screen.getByText("Explosive")).toBeInTheDocument();
    });

    it("não quebra com herói sem role e playstyle", async () => {
        server.use(
            ...createFakeApi({
                heroes: [makeHero({ role: null, playstyle: null, gun_tag: null })],
            }).handlers,
        );
        renderApp("/heroes/1");

        expect(await screen.findByText("mystic")).toBeInTheDocument();
    });

    it("lista as builds do herói com os itens em ordem de compra", async () => {
        setup([
            makeBuild({
                id: 10,
                name: "Queima",
                description: "Foco em burn",
                itemIds: [3, 1, 2],
            }),
        ]);
        renderApp("/heroes/1");

        await screen.findByRole("heading", { name: "Queima" });
        const card = buildCard("Queima");
        expect(within(card).getByText("Foco em burn")).toBeInTheDocument();
        const items = within(card)
            .getAllByRole("listitem")
            .map((li) => li.textContent);
        expect(items).toEqual(["Item 3", "Item 1", "Item 2"]);
    });

    it("mostra só as builds do herói da página", async () => {
        setup([
            makeBuild({ id: 10, name: "Do Infernus", heroId: 1 }),
            makeBuild({ id: 11, name: "Do Seven", heroId: 2 }),
        ]);
        renderApp("/heroes/1");

        expect(
            await screen.findByRole("heading", { name: "Do Infernus" }),
        ).toBeInTheDocument();
        expect(
            screen.queryByRole("heading", { name: "Do Seven" }),
        ).not.toBeInTheDocument();
    });

    it("avisa quando o herói ainda não tem builds", async () => {
        setup();
        renderApp("/heroes/1");

        expect(
            await screen.findByText("Nenhuma build para este herói ainda."),
        ).toBeInTheDocument();
    });

    it("herói inexistente mostra 'Herói não encontrado.'", async () => {
        setup();
        renderApp("/heroes/99");

        expect(await screen.findByRole("alert")).toHaveTextContent(
            "Herói não encontrado.",
        );
    });

    it("outro erro da API mostra a mensagem do servidor", async () => {
        server.use(
            http.get("*/api/heroes/:id", () =>
                HttpResponse.json({ detail: "banco fora" }, { status: 500 }),
            ),
            http.get("*/api/heroes/:id/builds", () => HttpResponse.json([])),
        );
        renderApp("/heroes/1");

        expect(await screen.findByRole("alert")).toHaveTextContent("banco fora");
    });

    it("tem os links para criar e editar", async () => {
        setup([makeBuild({ id: 10, name: "Queima" })]);
        renderApp("/heroes/1");

        expect(
            await screen.findByRole("link", { name: "Nova build" }),
        ).toHaveAttribute("href", "/heroes/1/builds/new");
        expect(screen.getByRole("link", { name: "Editar" })).toHaveAttribute(
            "href",
            "/builds/10/edit",
        );
    });

    describe("apagar", () => {
        it("confirmando, apaga no backend e remove só aquela build da tela", async () => {
            const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
            const api = setup([
                makeBuild({ id: 10, name: "Apagar" }),
                makeBuild({ id: 11, name: "Manter" }),
            ]);
            const user = userEvent.setup();
            renderApp("/heroes/1");

            await screen.findByRole("heading", { name: "Apagar" });
            await user.click(
                within(buildCard("Apagar")).getByRole("button", { name: "Apagar" }),
            );

            expect(confirm).toHaveBeenCalledWith('Apagar a build "Apagar"?');
            await waitFor(() =>
                expect(
                    screen.queryByRole("heading", { name: "Apagar" }),
                ).not.toBeInTheDocument(),
            );
            expect(
                screen.getByRole("heading", { name: "Manter" }),
            ).toBeInTheDocument();
            expect(api.calls).toEqual([{ method: "DELETE", path: "/builds/10" }]);
        });

        it("cancelando a confirmação, não envia nada", async () => {
            vi.spyOn(window, "confirm").mockReturnValue(false);
            const api = setup([makeBuild({ id: 10, name: "Fica" })]);
            const user = userEvent.setup();
            renderApp("/heroes/1");

            await screen.findByRole("heading", { name: "Fica" });
            await user.click(screen.getByRole("button", { name: "Apagar" }));

            expect(api.calls).toEqual([]);
            expect(screen.getByRole("heading", { name: "Fica" })).toBeInTheDocument();
        });

        it("se o backend falhar, mostra o erro e mantém a build na tela", async () => {
            vi.spyOn(window, "confirm").mockReturnValue(true);
            setup([makeBuild({ id: 10, name: "Fica" })]);
            server.use(
                http.delete("*/api/builds/:id", () =>
                    HttpResponse.json(
                        { detail: "Não foi possível apagar" },
                        { status: 500 },
                    ),
                ),
            );
            const user = userEvent.setup();
            renderApp("/heroes/1");

            await screen.findByRole("heading", { name: "Fica" });
            await user.click(screen.getByRole("button", { name: "Apagar" }));

            expect(await screen.findByRole("alert")).toHaveTextContent(
                "Não foi possível apagar",
            );
            expect(screen.getByRole("heading", { name: "Fica" })).toBeInTheDocument();
        });
    });
});
