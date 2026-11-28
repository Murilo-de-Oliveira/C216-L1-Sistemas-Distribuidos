import { HttpResponse, http } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { createBuild, deleteBuild, fetchBuild, updateBuild } from "../../src/api/builds.js";
import { fetchHero, fetchHeroBuilds, fetchHeroes } from "../../src/api/heroes.js";
import { fetchItems } from "../../src/api/items.js";
import { server } from "../test/server.js";

// Confere método, caminho e corpo que cada função da API envia ao backend.
let seen;

beforeEach(() => {
    seen = null;
    server.use(
        http.all("*/api/*", async ({ request }) => {
            seen = {
                method: request.method,
                path: new URL(request.url).pathname,
                body:
                    request.method === "GET" || request.method === "DELETE"
                        ? null
                        : await request.json(),
            };
            return request.method === "DELETE"
                ? new HttpResponse(null, { status: 204 })
                : HttpResponse.json([]);
        }),
    );
});

describe("heróis", () => {
    it("fetchHeroes -> GET /heroes", async () => {
        await fetchHeroes();
        expect(seen).toMatchObject({ method: "GET", path: "/api/heroes/all_heroes" });
    });

    it("fetchHero -> GET /heroes/:id", async () => {
        await fetchHero(3);
        expect(seen).toMatchObject({ method: "GET", path: "/api/heroes/3" });
    });

    it("fetchHeroBuilds -> GET /heroes/:id/builds", async () => {
        await fetchHeroBuilds(3);
        expect(seen).toMatchObject({ method: "GET", path: "/api/heroes/3/builds" });
    });
});

describe("itens", () => {
    it("fetchItems -> GET /builds/items (a rota de itens fica no router de builds)", async () => {
        await fetchItems();
        expect(seen).toMatchObject({ method: "GET", path: "/api/builds/items" });
    });
});

describe("builds", () => {
    it("createBuild -> POST /builds com o payload", async () => {
        const payload = { name: "x", description: null, hero_id: 1, items: [3, 1] };
        await createBuild(payload);
        expect(seen).toEqual({
            method: "POST",
            path: "/api/builds",
            body: payload,
        });
    });

    it("fetchBuild -> GET /builds/:id", async () => {
        await fetchBuild(9);
        expect(seen).toMatchObject({ method: "GET", path: "/api/builds/9" });
    });

    it("updateBuild -> PUT /builds/:id com o payload", async () => {
        const payload = { name: "y", description: "d", items: [2] };
        await updateBuild(9, payload);
        expect(seen).toEqual({
            method: "PUT",
            path: "/api/builds/9",
            body: payload,
        });
    });

    it("deleteBuild -> DELETE /builds/:id", async () => {
        await expect(deleteBuild(9)).resolves.toBeNull();
        expect(seen).toMatchObject({ method: "DELETE", path: "/api/builds/9" });
    });
});
