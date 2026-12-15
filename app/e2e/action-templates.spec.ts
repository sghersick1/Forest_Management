/*
 * Action template library on the action details sidebar.
 */

import { expect, test, type Page } from "@playwright/test";
import { openMapAsEditor, openMapAsViewer } from "./helpers/auth";

async function addNamedAction(page: Page, name: string, description?: string) {
  await page.getByRole("button", { name: "Add action" }).click();
  const title = page.getByRole("textbox", { name: "Action name" });
  await expect(title).toBeVisible();
  await title.fill(name);
  await title.blur();
  await expect(title).toHaveValue(name);
  if (description === undefined) return;
  const field = page.getByRole("textbox", { name: "Description" });
  await field.click();
  await field.fill(description);
  await field.blur();
  await expect(field).toHaveValue(description);
}

async function openNamedAction(page: Page, name: string) {
  const action = page.getByTestId("action-list-item").filter({ hasText: name }).first();
  await expect(action).toBeVisible();
  await action.click();
  await expect(page.getByRole("button", { name: "Close action" })).toBeVisible();
}

async function openTemplates(page: Page) {
  await page.getByRole("button", { name: "Templates" }).click();
  await expect(page.getByTestId("templates-dialog")).toBeVisible();
}

function templateRow(page: Page, name: string) {
  return page.getByTestId("templates-dialog").getByTestId("template-row").filter({ hasText: name });
}

async function createTemplateFromOpenAction(page: Page, name: string) {
  await openTemplates(page);
  await page.getByRole("button", { name: "New Template" }).click();
  await expect(templateRow(page, name).getByTestId("template-use-count")).toHaveText("1");
}

test.describe("action templates", () => {
  test("editor creates a template and the action stays locked after reload", async ({ page }) => {
    await openMapAsEditor(page);
    const name = `E2E template ${Date.now()}`;
    await addNamedAction(page, name, "Clear the corridor");
    await createTemplateFromOpenAction(page, name);

    await expect(page.getByRole("textbox", { name: "Action name" })).toHaveCount(0);
    await expect(page.getByRole("textbox", { name: "Description" })).toHaveCount(0);
    await page.getByRole("button", { name: "Close templates" }).click();

    await page.reload();
    await openNamedAction(page, name);
    await expect(page.getByText(name, { exact: true }).first()).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Action name" })).toHaveCount(0);
    await openTemplates(page);
    await expect(templateRow(page, name)).toBeVisible();
  });

  test("deleting a template leaves the action editable", async ({ page }) => {
    await openMapAsEditor(page);
    const name = `E2E delete template ${Date.now()}`;
    await addNamedAction(page, name);
    await createTemplateFromOpenAction(page, name);

    await templateRow(page, name).getByRole("button", { name: `Template options for ${name}` }).click();
    await page.getByRole("menuitem", { name: "Delete" }).click();
    await expect(templateRow(page, name)).toHaveCount(0);
    await page.getByRole("button", { name: "Close templates" }).click();

    const renamed = `${name} edited`;
    const title = page.getByRole("textbox", { name: "Action name" });
    await expect(title).toBeVisible();
    await title.fill(renamed);
    await title.blur();

    await page.reload();
    await openNamedAction(page, renamed);
    await expect(page.getByRole("textbox", { name: "Action name" })).toHaveValue(renamed);
    await openTemplates(page);
    await expect(templateRow(page, name)).toHaveCount(0);
  });

  test("unsync lets the editor change the title and description", async ({ page }) => {
    await openMapAsEditor(page);
    const name = `E2E unsync ${Date.now()}`;
    await addNamedAction(page, name, "First description");
    await createTemplateFromOpenAction(page, name);
    await page.getByRole("button", { name: "Close templates" }).click();

    await page.getByRole("button", { name: "Unsync template" }).click();
    const renamed = `${name} detached`;
    const title = page.getByRole("textbox", { name: "Action name" });
    await expect(title).toBeVisible();
    await title.fill(renamed);
    await title.blur();
    const description = page.getByRole("textbox", { name: "Description" });
    await description.click();
    await description.fill("Detached description");
    await description.blur();

    await page.reload();
    await openNamedAction(page, renamed);
    await expect(page.getByRole("textbox", { name: "Action name" })).toHaveValue(renamed);
    await expect(page.getByRole("textbox", { name: "Description" })).toHaveValue("Detached description");
    await openTemplates(page);
    const row = templateRow(page, name);
    await expect(row).toBeVisible();
    await expect(row.getByTestId("template-use-count")).toHaveText("0");
  });

  test("applying a template replaces the open action", async ({ page }) => {
    await openMapAsEditor(page);
    const name = `E2E apply ${Date.now()}`;
    await addNamedAction(page, name, "Shared description");
    await createTemplateFromOpenAction(page, name);
    await page.getByRole("button", { name: "Close templates" }).click();
    await page.getByRole("button", { name: "Close action" }).click();

    await page.getByRole("button", { name: "Add action" }).click();
    await expect(page.getByRole("textbox", { name: "Action name" })).toBeVisible();
    await openTemplates(page);
    await templateRow(page, name).getByRole("button").first().click();
    await expect(page.getByTestId("templates-dialog")).toHaveCount(0);
    await expect(page.getByRole("textbox", { name: "Action name" })).toHaveCount(0);
    await expect(page.getByText(name, { exact: true }).first()).toBeVisible();
    await expect(page.getByText("Shared description")).toBeVisible();

    await page.reload();
    await openNamedAction(page, name);
    await expect(page.getByText("Shared description")).toBeVisible();
    await openTemplates(page);
    await expect(templateRow(page, name).getByTestId("template-use-count")).toHaveText("2");
  });

  test("a blank action does not offer create template", async ({ page }) => {
    await openMapAsEditor(page);
    await page.getByRole("button", { name: "Add action" }).click();
    await expect(page.getByRole("textbox", { name: "Action name" })).toBeVisible();
    await openTemplates(page);
    await expect(page.getByRole("button", { name: "New Template" })).toHaveCount(0);
  });

  test("search hides templates that do not match", async ({ page }) => {
    await openMapAsEditor(page);
    const stamp = Date.now();
    const first = `E2E search alpha ${stamp}`;
    const second = `E2E search beta ${stamp}`;
    await addNamedAction(page, first);
    await createTemplateFromOpenAction(page, first);
    await page.getByRole("button", { name: "Close templates" }).click();
    await page.getByRole("button", { name: "Close action" }).click();
    await addNamedAction(page, second);
    await createTemplateFromOpenAction(page, second);
    await page.getByTestId("templates-dialog").getByPlaceholder("Search").fill(first);
    await expect(templateRow(page, first)).toBeVisible();
    await expect(templateRow(page, second)).toHaveCount(0);
  });

  test("a template carries its resource and locks add and unlink until unsync", async ({ page }) => {
    await openMapAsEditor(page);
    const name = `E2E template resource ${Date.now()}`;
    const resource = `E2E template link ${Date.now()}`;
    await addNamedAction(page, name);
    await page.getByRole("button", { name: "Resources" }).click();
    await page.getByRole("button", { name: "Add resource" }).click();
    await page.getByLabel("Resource title").fill(resource);
    await page.getByLabel("Resource URL").fill("https://example.com/e2e-template");
    await page.getByRole("button", { name: "Create resource", exact: true }).click();
    await expect(page.getByTestId("action-resource-card").filter({ hasText: resource })).toBeVisible();

    await createTemplateFromOpenAction(page, name);
    await expect(templateRow(page, name).getByTestId("template-resource-count")).toHaveText("1");
    await page.getByRole("button", { name: "Close templates" }).click();
    await page.getByRole("button", { name: "Close action" }).click();

    await page.getByRole("button", { name: "Add action" }).click();
    await openTemplates(page);
    await templateRow(page, name).getByRole("button").first().click();
    await expect(page.getByTestId("action-resource-card").filter({ hasText: resource })).toBeVisible();
    await expect(page.getByRole("button", { name: "Resources" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Unlink resource" })).toHaveCount(0);

    await page.getByRole("button", { name: "Unsync template" }).click();
    await expect(page.getByRole("button", { name: "Resources" })).toBeVisible();
    await page.getByRole("button", { name: "Resources" }).click();
    await page.getByTestId("resources-library-item").filter({ hasText: resource }).click();
    await expect(page.getByTestId("action-resource-card").filter({ hasText: resource })).toHaveCount(0);
  });

  test("status stays editable while the action is synced", async ({ page }) => {
    await openMapAsEditor(page);
    const name = `E2E template status ${Date.now()}`;
    await addNamedAction(page, name);
    await createTemplateFromOpenAction(page, name);
    await page.getByRole("button", { name: "Close templates" }).click();

    await page.getByRole("button", { name: "Planned. Change status" }).click();
    await page.getByRole("button", { name: "In Progress" }).click();
    await page.reload();
    await openNamedAction(page, name);
    await expect(page.getByRole("button", { name: "In Progress. Change status" })).toBeVisible();
  });

  test("the plan page does not edit a synced title and still links features", async ({ page }) => {
    const env = await openMapAsEditor(page);
    const name = `E2E template plan ${Date.now()}`;
    await addNamedAction(page, name, "Plan lock");
    await createTemplateFromOpenAction(page, name);

    await page.goto(`/projects/${env.projectId}/plan`);
    await page.getByRole("button", { name: "Management Actions" }).click();
    const block = page.getByRole("region", { name: "Management Actions" }).locator("section").filter({ hasText: name });
    await expect(block.getByRole("heading", { name })).toBeVisible();
    await expect(block.getByRole("textbox", { name: "Action name" })).toHaveCount(0);
    await expect(block.getByRole("textbox", { name: `Description for ${name}` })).toHaveCount(0);
    await block.getByRole("button", { name: "Associated Features" }).click();
    await expect(page.getByRole("group", { name: "Associated Features" })).toBeVisible();
  });

  test("a viewer sees the synced action without template controls", async ({ page }) => {
    await openMapAsEditor(page);
    const name = `E2E template viewer ${Date.now()}`;
    const resource = `E2E viewer template ${Date.now()}`;
    await addNamedAction(page, name, "Visible to members");
    await page.getByRole("button", { name: "Resources" }).click();
    await page.getByRole("button", { name: "Add resource" }).click();
    await page.getByLabel("Resource title").fill(resource);
    await page.getByLabel("Resource URL").fill("https://example.com/e2e-template-viewer");
    await page.getByRole("button", { name: "Create resource", exact: true }).click();
    await expect(page.getByTestId("action-resource-card").filter({ hasText: resource })).toBeVisible();
    await createTemplateFromOpenAction(page, name);

    await page.context().clearCookies();
    await openMapAsViewer(page);
    await openNamedAction(page, name);
    await expect(page.getByText(name, { exact: true }).first()).toBeVisible();
    await expect(page.getByText("Visible to members")).toBeVisible();
    const card = page.getByTestId("action-resource-card").filter({ hasText: resource });
    await expect(card).toBeVisible();
    await expect(page.getByRole("button", { name: "Templates" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Unsync template" })).toHaveCount(0);
    await expect(card.getByRole("button", { name: "Unlink resource" })).toHaveCount(0);
  });
});
