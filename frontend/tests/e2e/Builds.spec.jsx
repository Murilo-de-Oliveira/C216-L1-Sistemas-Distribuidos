import { expect, test } from "@playwright/test";
import { HERO, chosenItemNames, cleanupE2eBuilds, pickFirstItems, uniqueName } from "./helpers.js";
 
// o card (<li>) de uma build na página do herói, a partir do nome dela
const buildCard = (page, name) =>
  page.getByRole("listitem").filter({ has: page.getByRole("heading", { name, exact: true }) });
 
test.afterEach(async ({ request }) => {
  await cleanupE2eBuilds(request);
});
 
test("o formulário valida nome e itens", async ({ page }) => {
  await page.goto(`/heroes/${HERO.id}/builds/new`);
  await expect(page.getByRole("heading", { name: `Nova build para ${HERO.name}` })).toBeVisible();
 
  await page.getByRole("button", { name: "Salvar build" }).click();
  await expect(page.getByRole("alert")).toHaveText("Dê um nome para a build.");
 
  await page.getByLabel("Nome").fill(uniqueName("validacao"));
  await page.getByRole("button", { name: "Salvar build" }).click();
  await expect(page.getByRole("alert")).toHaveText("Escolha ao menos 1 item.");
  await expect(page).toHaveURL(/\/builds\/new$/); // continuou no formulário
});
 
test("limita a build a 12 itens", async ({ page }) => {
  await page.goto(`/heroes/${HERO.id}/builds/new`);
  await expect(page.getByLabel("Nome")).toBeVisible();
 
  await pickFirstItems(page, 12);
 
  await expect(page.getByRole("heading", { name: "Ordem de compra (12/12)" })).toBeVisible();
  await expect(page.getByRole("button", { name: /T\S+ · \S+/, disabled: false })).toHaveCount(0);
});
 
test("criar, editar e apagar uma build", async ({ page }) => {
  const name = uniqueName("build");
  const renamed = `${name}-editada`;
 
  // ---------- criar
  await page.goto(`/heroes/${HERO.id}`);
  await page.getByRole("link", { name: "Nova build" }).click();
  await expect(page).toHaveURL(`/heroes/${HERO.id}/builds/new`);
 
  await page.getByLabel("Nome").fill(name);
  await page.getByLabel("Descrição (opcional)").fill("criada pelo teste e2e");
  const [first, second, third] = await pickFirstItems(page, 3);
 
  // reordena: o 3º item sobe uma posição
  await page.getByRole("button", { name: `Mover ${third} para cima` }).click();
  expect(await chosenItemNames(page)).toEqual([first, third, second]);
 
  await page.getByRole("button", { name: "Salvar build" }).click();
 
  // volta para o herói e a build aparece, com os itens na ordem escolhida
  await expect(page).toHaveURL(`/heroes/${HERO.id}`);
  let card = buildCard(page, name);
  await expect(card).toBeVisible();
  await expect(card.getByText("criada pelo teste e2e")).toBeVisible();
  await expect(card.getByRole("listitem")).toHaveText([first, third, second]);
 
  // ---------- editar
  await card.getByRole("link", { name: "Editar" }).click();
  await expect(page.getByRole("heading", { name: `Editar build de ${HERO.name}` })).toBeVisible();
  await expect(page.getByLabel("Nome")).toHaveValue(name); // formulário veio preenchido
  expect(await chosenItemNames(page)).toEqual([first, third, second]);
 
  await page.getByLabel("Nome").fill(renamed);
  await page.getByRole("button", { name: `Remover ${first}` }).click();
  await page.getByRole("button", { name: "Salvar alterações" }).click();
 
  await expect(page).toHaveURL(`/heroes/${HERO.id}`);
  await expect(page.getByRole("heading", { name, exact: true })).toHaveCount(0); // nome antigo sumiu
  card = buildCard(page, renamed);
  await expect(card).toBeVisible();
  await expect(card.getByRole("listitem")).toHaveText([third, second]);
 
  // ---------- apagar
  page.once("dialog", (dialog) => dialog.accept()); // window.confirm
  await card.getByRole("button", { name: "Apagar" }).click();
  await expect(page.getByRole("heading", { name: renamed, exact: true })).toHaveCount(0);
 
  // continua apagada depois de recarregar (foi removida no backend, não só na tela)
  await page.reload();
  await expect(page.getByRole("heading", { name: "Builds" })).toBeVisible();
  await expect(page.getByRole("heading", { name: renamed, exact: true })).toHaveCount(0);
});
 
test("cancelar a confirmação mantém a build", async ({ page }) => {
  const name = uniqueName("manter");
 
  await page.goto(`/heroes/${HERO.id}/builds/new`);
  await page.getByLabel("Nome").fill(name);
  await pickFirstItems(page, 1);
  await page.getByRole("button", { name: "Salvar build" }).click();
  await expect(buildCard(page, name)).toBeVisible();
 
  page.once("dialog", (dialog) => dialog.dismiss());
  await buildCard(page, name).getByRole("button", { name: "Apagar" }).click();
 
  await expect(buildCard(page, name)).toBeVisible();
});