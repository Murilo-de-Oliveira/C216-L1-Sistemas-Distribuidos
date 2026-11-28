export const API_URL = process.env.E2E_API_URL ?? "http://localhost:8000";

// Herói usado nos testes: existe no seed (id 1).
export const HERO = { id: 1, name: "Infernus" };

export const uniqueName = (label) => `e2e-${label}-${Date.now()}`;

// Apaga as builds de teste (nome começa com "e2e-") que tenham sobrado,
// por exemplo se um teste falhar no meio.
export async function cleanupE2eBuilds(request) {
    const response = await request.get(`${API_URL}/heroes/${HERO.id}/builds`);
    if (!response.ok()) return;

    for (const build of await response.json()) {
        if (build.name.startsWith("e2e-")) {
            await request.delete(`${API_URL}/builds/${build.id}`);
        }
    }
}

// Clica nos N primeiros itens disponíveis do catálogo e devolve os nomes escolhidos.
// Não depende de nomes de itens específicos, então segue valendo se o catálogo mudar.
export async function pickFirstItems(page, count) {
    for (let i = 0; i < count; i++) {
        await page
            .getByRole("button", { name: /T\S+ · \S+/, disabled: false })
            .first()
            .click();
    }
    return chosenItemNames(page);
}

// Nomes dos itens escolhidos, na ordem de compra (lidos dos botões "Remover <item>").
export async function chosenItemNames(page) {
    const removeButtons = await page.getByRole("button", { name: /^Remover / }).all();
    return Promise.all(
        removeButtons.map(async (button) =>
            (await button.getAttribute("aria-label")).replace("Remover ", ""),
        ),
    );
}