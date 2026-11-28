import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import { deleteJson, getJson, postJson, putJson } from "../../src/api/http.js";
import { server } from "../test/server.js";

// handler que guarda o que o frontend enviou e responde com `response`
function recordRequest(method, response) {
    const seen = {};
    server.use(
        http[method]("*/api/things", async ({ request }) => {
            seen.url = new URL(request.url);
            seen.method = request.method;
            seen.contentType = request.headers.get("content-type");
            seen.body = await request.text();
            return typeof response === "function" ? response() : response;
        }),
    );
    return seen;
}

describe("requisições", () => {
    it("GET devolve o JSON e usa o prefixo /api, sem Content-Type", async () => {
        const seen = recordRequest("get", HttpResponse.json([{ id: 1 }]));

        await expect(getJson("/things")).resolves.toEqual([{ id: 1 }]);
        expect(seen.method).toBe("GET");
        expect(seen.url.pathname).toBe("/api/things");
        expect(seen.contentType).toBeNull();
    });

    it("POST envia o corpo em JSON", async () => {
        const seen = recordRequest(
            "post",
            HttpResponse.json({ id: 7 }, { status: 201 }),
        );

        await expect(postJson("/things", { name: "x" })).resolves.toEqual({
            id: 7,
        });
        expect(seen.method).toBe("POST");
        expect(seen.contentType).toBe("application/json");
        expect(JSON.parse(seen.body)).toEqual({ name: "x" });
    });

    it("PUT envia o corpo em JSON", async () => {
        const seen = recordRequest("put", HttpResponse.json({ ok: true }));

        await putJson("/things", { name: "y" });
        expect(seen.method).toBe("PUT");
        expect(JSON.parse(seen.body)).toEqual({ name: "y" });
    });

    it("DELETE com 204 devolve null (sem tentar ler JSON)", async () => {
        const seen = recordRequest(
            "delete",
            () => new HttpResponse(null, { status: 204 }),
        );

        await expect(deleteJson("/things")).resolves.toBeNull();
        expect(seen.method).toBe("DELETE");
    });

    it("repassa o AbortSignal: requisição abortada rejeita com AbortError", async () => {
        const controller = new AbortController();
        controller.abort();

        await expect(getJson("/things", controller.signal)).rejects.toMatchObject({
            name: "AbortError",
        });
    });
});

describe("erros", () => {
    const failWith = (response) => recordRequest("get", response);

    it("usa o `detail` em texto do FastAPI e guarda o status", async () => {
        failWith(
            HttpResponse.json({ detail: "Build não encontrada" }, { status: 404 }),
        );

        await expect(getJson("/things")).rejects.toMatchObject({
            message: "Build não encontrada",
            status: 404,
        });
    });

    it("formata erros de validação (422) com o campo e a mensagem", async () => {
        failWith(
            HttpResponse.json(
                {
                    detail: [
                        { loc: ["body", "name"], msg: "Field required" },
                        {
                            loc: ["body", "items", 0],
                            msg: "Input should be a valid integer",
                        },
                    ],
                },
                { status: 422 },
            ),
        );

        await expect(getJson("/things")).rejects.toMatchObject({
            message: "name: Field required; items.0: Input should be a valid integer",
            status: 422,
        });
    });

    it("corpo que não é JSON cai na mensagem padrão com o status", async () => {
        failWith(new HttpResponse("Internal Server Error", { status: 500 }));

        await expect(getJson("/things")).rejects.toMatchObject({
            message: "Erro na requisição (HTTP 500)",
            status: 500,
        });
    });

    it("JSON sem `detail` também cai na mensagem padrão", async () => {
        failWith(HttpResponse.json({ outra: "coisa" }, { status: 400 }));

        await expect(getJson("/things")).rejects.toThrow(
            "Erro na requisição (HTTP 400)",
        );
    });
});
