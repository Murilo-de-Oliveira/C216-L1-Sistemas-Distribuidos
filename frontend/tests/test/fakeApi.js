import { HttpResponse, http } from "msw";

export function createFakeApi({ heroes = [], items = [], builds = [] } = {}) {
    const db = {
        heroes: [...heroes],
        items: [...items],
        builds: builds.map((b) => structuredClone(b)),
    };
    const calls = [];
    let nextId = Math.max(0, ...db.builds.map((b) => b.id)) + 1;

    const itemsToEntries = (ids) =>
        ids.map((id, position) => {
            const item = db.items.find((i) => i.id === id);
            return { position, item: { id, name: item?.name ?? `Item ${id}` } };
        });

    const notFound = (detail) => HttpResponse.json({ detail }, { status: 404 });

    const handlers = [
        http.get("*/api/heroes/all_heroes", () => HttpResponse.json(db.heroes)),

        http.get("*/api/heroes/:id", ({ params }) => {
            const hero = db.heroes.find((h) => h.id === Number(params.id));
            return hero ? HttpResponse.json(hero) : notFound("Herói não encontrado");
        }),

        http.get("*/api/heroes/:id/builds", ({ params }) =>
            HttpResponse.json(
                db.builds.filter((b) => b.hero_id === Number(params.id)),
            ),
        ),

        http.get("*/api/builds/items", () => HttpResponse.json(db.items)),

        http.get("*/api/builds/:id", ({ params }) => {
            const build = db.builds.find((b) => b.id === Number(params.id));
            return build
                ? HttpResponse.json(build)
                : notFound("Build não encontrada");
        }),

        http.post("*/api/builds", async ({ request }) => {
            const body = await request.json();
            calls.push({ method: "POST", path: "/builds", body });
            const build = {
                id: nextId++,
                name: body.name,
                description: body.description,
                hero_id: body.hero_id,
                created_at: "2026-11-27T12:00:00Z",
                items: itemsToEntries(body.items),
            };
            db.builds.push(build);
            return HttpResponse.json(build, { status: 201 });
        }),

        http.put("*/api/builds/:id", async ({ request, params }) => {
            const body = await request.json();
            calls.push({ method: "PUT", path: `/builds/${params.id}`, body });
            const build = db.builds.find((b) => b.id === Number(params.id));
            if (!build) return notFound("Build não encontrada");
            Object.assign(build, {
                name: body.name,
                description: body.description,
                items: itemsToEntries(body.items),
            });
            return HttpResponse.json(build);
        }),

        http.delete("*/api/builds/:id", ({ params }) => {
            calls.push({ method: "DELETE", path: `/builds/${params.id}` });
            const index = db.builds.findIndex((b) => b.id === Number(params.id));
            if (index === -1) return notFound("Build não encontrada");
            db.builds.splice(index, 1);
            return new HttpResponse(null, { status: 204 });
        }),
    ];

    return { db, calls, handlers };
}
