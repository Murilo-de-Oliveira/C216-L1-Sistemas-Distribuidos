import { screen } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import { createFakeApi } from "../test/fakeApi.js";
import { makeHero } from "../test/fixtures.js";
import { renderApp } from "../test/render.jsx";
import { server } from "../test/server.js";

describe("Home", () => {
    it("mostra o carregamento e depois a lista de heróis", async () => {
        const api = createFakeApi({
            heroes: [
                makeHero({ id: 1, name: "Infernus" }),
                makeHero({ id: 2, name: "Seven" }),
            ],
        });
        server.use(...api.handlers);

        renderApp("/");

        expect(screen.getByText("Carregando heróis...")).toBeInTheDocument();
        expect(await screen.findByText("Infernus")).toBeInTheDocument();
        expect(screen.getByText("Seven")).toBeInTheDocument();
        expect(screen.queryByText("Carregando heróis...")).not.toBeInTheDocument();
    });

    it("cada herói é um link para a página dele", async () => {
        server.use(
            ...createFakeApi({ heroes: [makeHero({ id: 7, name: "Seven" })] })
                .handlers,
        );

        renderApp("/");

        expect(await screen.findByRole("link", { name: /Seven/ })).toHaveAttribute(
            "href",
            "/heroes/7",
        );
    });

    it("avisa quando não há heróis", async () => {
        server.use(...createFakeApi().handlers);

        renderApp("/");

        expect(
            await screen.findByText("Nenhum herói encontrado."),
        ).toBeInTheDocument();
    });

    it("mostra o erro quando a API falha", async () => {
        server.use(
            http.get("*/api/heroes", () => new HttpResponse("boom", { status: 500 })),
        );

        renderApp("/");

        expect(await screen.findByRole("alert")).toHaveTextContent(
            "Erro na requisição (HTTP 500)",
        );
    });
});
