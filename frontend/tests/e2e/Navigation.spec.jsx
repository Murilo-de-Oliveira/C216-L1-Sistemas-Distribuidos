import { expect, test } from "@playwright/test";
import { HERO } from "./helpers.js";

test("a tela inicial lista os heróis", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByRole("heading", { name: "Deadlock Builds" })).toBeVisible();
    await expect(page.getByRole("link", { name: new RegExp(HERO.name) })).toBeVisible();
    // o seed traz dezenas de heróis; basta conferir que não veio só um
    await expect.poll(() => page.getByRole("link").count()).toBeGreaterThan(5);
});

test("abre a página de um herói", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: new RegExp(HERO.name) }).click();

    await expect(page).toHaveURL(`/heroes/${HERO.id}`);
    await expect(page.getByRole("heading", { name: HERO.name, level: 1 })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Builds" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Nova build" })).toBeVisible();
});

test("herói inexistente mostra erro", async ({ page }) => {
    await page.goto("/heroes/999999");

    await expect(page.getByRole("alert")).toBeVisible();
});

test("rota desconhecida mostra 'Página não encontrada.'", async ({ page }) => {
    await page.goto("/isso-nao-existe");

    await expect(page.getByText("Página não encontrada.")).toBeVisible();
});