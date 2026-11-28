import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import { createFakeApi } from "../test/fakeApi.js";
import { makeBuild, makeHero, makeItem } from "../test/fixtures.js";
import { renderApp } from "../test/render.jsx";
import { server } from "../test/server.js";

// 15 itens: "Item A" (id 1) ... "Item O" (id 15). Custo crescente => a lista já vem em ordem.
const items = Array.from({ length: 15 }, (_, i) =>
    makeItem(i + 1, {
        name: `Item ${String.fromCharCode(65 + i)}`,
        cost: (i + 1) * 100,
    }),
);

const hero = makeHero({ id: 1, name: "Infernus" });

function setup(builds = []) {
    const api = createFakeApi({ heroes: [hero], items, builds });
    server.use(...api.handlers);
    return { api, user: userEvent.setup() };
}

const pick = (user, name) =>
    user.click(screen.getByRole("button", { name: new RegExp(`^${name}`) }));
const save = (user, label = "Salvar build") =>
    user.click(screen.getByRole("button", { name: label }));

// ordem de compra atual, lida dos botões "Remover <item>" da lista de escolhidos
const chosen = () =>
    screen
        .queryAllByRole("button", { name: /^Remover / })
        .map((b) => b.getAttribute("aria-label").replace("Remover ", ""));

describe("criar build (/heroes/:id/builds/new)", () => {
    it("carrega o herói e o catálogo de itens", async () => {
        setup();
        renderApp("/heroes/1/builds/new");

        expect(
            await screen.findByRole("heading", { name: "Nova build para Infernus" }),
        ).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /^Item A/ })).toBeInTheDocument();
        expect(
            screen.getByText("Nenhum item escolhido ainda."),
        ).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "← Infernus" })).toHaveAttribute(
            "href",
            "/heroes/1",
        );
    });

    it("cria a build com os itens na ordem escolhida e volta para o herói", async () => {
        const { api, user } = setup();
        renderApp("/heroes/1/builds/new");
        await screen.findByRole("heading", { name: "Nova build para Infernus" });

        await user.type(screen.getByLabelText("Nome"), "  Queima total  ");
        await user.type(
            screen.getByLabelText("Descrição (opcional)"),
            "Foco em burn",
        );
        await pick(user, "Item C");
        await pick(user, "Item A");
        await pick(user, "Item B");
        await user.click(
            screen.getByRole("button", { name: "Mover Item B para cima" }),
        );
        expect(chosen()).toEqual(["Item C", "Item B", "Item A"]);

        await save(user);

        // foi para a página do herói e a build nova aparece lá
        expect(
            await screen.findByRole("heading", { name: "Queima total" }),
        ).toBeInTheDocument();
        expect(api.calls).toEqual([
            {
                method: "POST",
                path: "/builds",
                // nome sem espaços nas pontas, hero_id numérico, ids na ordem de compra
                body: {
                    name: "Queima total",
                    description: "Foco em burn",
                    hero_id: 1,
                    items: [3, 2, 1],
                },
            },
        ]);
    });

    it("descrição vazia é enviada como null", async () => {
        const { api, user } = setup();
        renderApp("/heroes/1/builds/new");
        await screen.findByLabelText("Nome");

        await user.type(screen.getByLabelText("Nome"), "Sem descrição");
        await pick(user, "Item A");
        await save(user);

        await screen.findByRole("heading", { name: "Infernus" });
        expect(api.calls[0].body.description).toBeNull();
    });

    describe("itens escolhidos", () => {
        it("item escolhido não pode ser adicionado de novo", async () => {
            const { user } = setup();
            renderApp("/heroes/1/builds/new");
            await screen.findByLabelText("Nome");

            await pick(user, "Item A");

            expect(screen.getByRole("button", { name: /^Item A/ })).toBeDisabled();
            expect(chosen()).toEqual(["Item A"]);
        });

        it("remover tira da lista e libera o item no catálogo", async () => {
            const { user } = setup();
            renderApp("/heroes/1/builds/new");
            await screen.findByLabelText("Nome");

            await pick(user, "Item A");
            await pick(user, "Item B");
            await user.click(screen.getByRole("button", { name: "Remover Item A" }));

            expect(chosen()).toEqual(["Item B"]);
            expect(screen.getByRole("button", { name: /^Item A/ })).toBeEnabled();
        });

        it("limita a 12 itens e desabilita o resto do catálogo", async () => {
            const { user } = setup();
            renderApp("/heroes/1/builds/new");
            await screen.findByLabelText("Nome");

            for (const letter of "ABCDEFGHIJKL") {
                await pick(user, `Item ${letter}`);
            }

            expect(
                screen.getByRole("heading", { name: "Ordem de compra (12/12)" }),
            ).toBeInTheDocument();
            expect(screen.getByRole("button", { name: /^Item M/ })).toBeDisabled();
        });

        it("o contador acompanha a quantidade de itens", async () => {
            const { user } = setup();
            renderApp("/heroes/1/builds/new");
            await screen.findByLabelText("Nome");

            expect(
                screen.getByRole("heading", { name: "Ordem de compra (0/12)" }),
            ).toBeInTheDocument();
            await pick(user, "Item A");
            expect(
                screen.getByRole("heading", { name: "Ordem de compra (1/12)" }),
            ).toBeInTheDocument();
        });
    });

    describe("validação no cliente (nada é enviado)", () => {
        it("exige nome", async () => {
            const { api, user } = setup();
            renderApp("/heroes/1/builds/new");
            await screen.findByLabelText("Nome");

            await pick(user, "Item A");
            await save(user);

            expect(screen.getByRole("alert")).toHaveTextContent(
                "Dê um nome para a build.",
            );
            expect(api.calls).toEqual([]);
        });

        it("nome só com espaços também é recusado", async () => {
            const { api, user } = setup();
            renderApp("/heroes/1/builds/new");
            await screen.findByLabelText("Nome");

            await user.type(screen.getByLabelText("Nome"), "    ");
            await pick(user, "Item A");
            await save(user);

            expect(screen.getByRole("alert")).toHaveTextContent(
                "Dê um nome para a build.",
            );
            expect(api.calls).toEqual([]);
        });

        it("exige ao menos 1 item", async () => {
            const { api, user } = setup();
            renderApp("/heroes/1/builds/new");
            await screen.findByLabelText("Nome");

            await user.type(screen.getByLabelText("Nome"), "Vazia");
            await save(user);

            expect(screen.getByRole("alert")).toHaveTextContent(
                "Escolha ao menos 1 item.",
            );
            expect(api.calls).toEqual([]);
        });
    });

    describe("erros do servidor", () => {
        async function fillAndSave(user) {
            await screen.findByLabelText("Nome");
            await user.type(screen.getByLabelText("Nome"), "Minha build");
            await pick(user, "Item A");
            await save(user);
        }

        it("mostra o `detail` e continua na tela com o botão liberado", async () => {
            const { user } = setup();
            server.use(
                http.post("*/api/builds", () =>
                    HttpResponse.json(
                        { detail: "Itens não encontrados: [99]" },
                        { status: 404 },
                    ),
                ),
            );
            renderApp("/heroes/1/builds/new");

            await fillAndSave(user);

            expect(await screen.findByRole("alert")).toHaveTextContent(
                "Itens não encontrados: [99]",
            );
            expect(
                screen.getByRole("button", { name: "Salvar build" }),
            ).toBeEnabled();
            expect(screen.getByLabelText("Nome")).toHaveValue("Minha build"); // não perde o que digitou
        });

        it("formata erros de validação (422)", async () => {
            const { user } = setup();
            server.use(
                http.post("*/api/builds", () =>
                    HttpResponse.json(
                        { detail: [{ loc: ["body", "name"], msg: "Field required" }] },
                        { status: 422 },
                    ),
                ),
            );
            renderApp("/heroes/1/builds/new");

            await fillAndSave(user);

            expect(await screen.findByRole("alert")).toHaveTextContent(
                "name: Field required",
            );
        });

        it("durante o envio o botão fica desabilitado, evitando duplo clique", async () => {
            const { user } = setup();
            let release;
            const gate = new Promise((resolve) => {
                release = resolve;
            });
            server.use(
                http.post("*/api/builds", async () => {
                    await gate;
                    return HttpResponse.json(makeBuild(), { status: 201 });
                }),
            );
            renderApp("/heroes/1/builds/new");

            await fillAndSave(user);

            expect(
                screen.getByRole("button", { name: "Salvando..." }),
            ).toBeDisabled();
            release();
            await screen.findByRole("heading", { name: "Infernus" });
        });
    });

    it("herói inexistente mostra erro", async () => {
        setup();
        renderApp("/heroes/99/builds/new");

        expect(await screen.findByRole("alert")).toHaveTextContent(
            "Build ou herói não encontrado.",
        );
    });
});

describe("editar build (/builds/:id/edit)", () => {
    // a API devolve os itens fora de ordem de propósito: o formulário ordena por position
    const existing = () => {
        const build = makeBuild({
            id: 10,
            name: "Original",
            description: "desc",
            itemIds: [3, 1, 2],
        });
        build.items.reverse();
        return build;
    };

    it("preenche nome, descrição e itens na ordem de compra", async () => {
        setup([existing()]);
        renderApp("/builds/10/edit");

        expect(
            await screen.findByRole("heading", { name: "Editar build de Infernus" }),
        ).toBeInTheDocument();
        expect(screen.getByLabelText("Nome")).toHaveValue("Original");
        expect(screen.getByLabelText("Descrição (opcional)")).toHaveValue("desc");
        expect(chosen()).toEqual(["Item C", "Item A", "Item B"]);
        expect(
            screen.getByRole("button", { name: "Salvar alterações" }),
        ).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "← Infernus" })).toHaveAttribute(
            "href",
            "/heroes/1",
        );
    });

    it("descrição nula vira campo vazio", async () => {
        setup([makeBuild({ id: 10, description: null })]);
        renderApp("/builds/10/edit");

        expect(await screen.findByLabelText("Descrição (opcional)")).toHaveValue(
            "",
        );
    });

    it("salva com PUT (sem hero_id) e volta para o herói com a build atualizada", async () => {
        const { api, user } = setup([existing()]);
        renderApp("/builds/10/edit");
        await screen.findByDisplayValue("Original");

        await user.clear(screen.getByLabelText("Nome"));
        await user.type(screen.getByLabelText("Nome"), "Renomeada");
        await user.click(screen.getByRole("button", { name: "Remover Item A" }));
        await pick(user, "Item D");
        await save(user, "Salvar alterações");

        expect(
            await screen.findByRole("heading", { name: "Renomeada" }),
        ).toBeInTheDocument();
        expect(api.calls).toEqual([
            {
                method: "PUT",
                path: "/builds/10",
                body: { name: "Renomeada", description: "desc", items: [3, 2, 4] },
            },
        ]);
    });

    it("a validação também vale na edição", async () => {
        const { api, user } = setup([existing()]);
        renderApp("/builds/10/edit");
        await screen.findByDisplayValue("Original");

        await user.clear(screen.getByLabelText("Nome"));
        await save(user, "Salvar alterações");

        expect(screen.getByRole("alert")).toHaveTextContent(
            "Dê um nome para a build.",
        );
        expect(api.calls).toEqual([]);
    });

    it("mostra o erro do servidor ao salvar", async () => {
        const { user } = setup([existing()]);
        server.use(
            http.put("*/api/builds/:id", () =>
                HttpResponse.json(
                    { detail: "Há itens repetidos na build" },
                    { status: 422 },
                ),
            ),
        );
        renderApp("/builds/10/edit");
        await screen.findByDisplayValue("Original");

        await save(user, "Salvar alterações");

        expect(await screen.findByRole("alert")).toHaveTextContent(
            "Há itens repetidos na build",
        );
    });

    it("build inexistente mostra erro", async () => {
        setup();
        renderApp("/builds/999/edit");

        expect(await screen.findByRole("alert")).toHaveTextContent(
            "Build ou herói não encontrado.",
        );
    });

    it("não envia nada se o carregamento falhar", async () => {
        const { api } = setup([existing()]);
        server.use(
            http.get(
                "*/api/builds/items",
                () => new HttpResponse("boom", { status: 500 }),
            ),
        );
        renderApp("/builds/10/edit");

        await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
        expect(
            screen.queryByRole("button", { name: "Salvar alterações" }),
        ).not.toBeInTheDocument();
        expect(api.calls).toEqual([]);
    });
});
