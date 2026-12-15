/*
 * Main Resources behaviors on the action details sidebar.
 */

import { expect, test, type Page } from "@playwright/test";
import { mapPath, openMapAsEditor, openMapAsViewer } from "./helpers/auth";

async function createResourceOnOpenAction(page: Page, title: string, url: string) {
  await page.getByRole("button", { name: "Add resource" }).click();
  await page.getByLabel("Resource title").fill(title);
  await page.getByLabel("Resource URL").fill(url);
  await page.getByRole("button", { name: "Create resource" }).click();
  await expect(page.getByTestId("action-resource-card").filter({ hasText: title })).toBeVisible();
}

async function openFirstAction(page: Page) {
  const action = page.getByTestId("action-list-item").first();
  await expect(action).toBeVisible();
  await action.click();
  await expect(page.getByRole("button", { name: "Close action" })).toBeVisible();
}

async function openResourcesLibrary(page: Page) {
  await page.getByRole("button", { name: "Resources" }).click();
  await expect(page.getByTestId("resources-library")).toBeVisible();
}

test.describe("action resources", () => {
  test("editor opens the Resources library popup", async ({ page }) => {
    await openMapAsEditor(page);
    await openFirstAction(page);

    const resources = page.getByRole("button", { name: "Resources" });
    await expect(resources).toBeEnabled();
    await resources.click();

    const library = page.getByTestId("resources-library");
    await expect(library).toBeVisible();
    await expect(library.getByText("Resources", { exact: true })).toBeVisible();
    await expect(library.getByPlaceholder("Search")).toBeVisible();
    await expect(library.getByPlaceholder("Search")).toBeFocused();
    await expect(library.getByRole("button", { name: "Add resource" })).toBeVisible();
    await expect(library.getByRole("button", { name: "Close resources" })).toBeVisible();
  });

  test("editor creates a link resource and sees it on the action", async ({ page }) => {
    await openMapAsEditor(page);
    await openFirstAction(page);
    await openResourcesLibrary(page);

    const title = `E2E guide ${Date.now()}`;
    const url = "https://example.com/e2e-resource";

    await page.getByRole("button", { name: "Add resource" }).click();
    await page.getByLabel("Resource title").fill(title);
    await page.getByLabel("Resource URL").fill(url);
    await page.getByRole("button", { name: "Create resource" }).click();

    const card = page.getByTestId("action-resource-card").filter({ hasText: title });
    await expect(card).toBeVisible();
    await expect(card.getByText(url)).toBeVisible();
  });

  test("editor attaches an existing library item and search filters the list", async ({
    page,
  }) => {
    await openMapAsEditor(page);
    await openFirstAction(page);
    await openResourcesLibrary(page);

    const title = `E2E library ${Date.now()}`;
    const url = "https://example.com/e2e-library";

    await page.getByRole("button", { name: "Add resource" }).click();
    await page.getByLabel("Resource title").fill(title);
    await page.getByLabel("Resource URL").fill(url);
    await page.getByRole("button", { name: "Create resource" }).click();

    await openResourcesLibrary(page);
    await page.getByTestId("resources-library-item").filter({ hasText: title }).click();
    await expect(page.getByTestId("action-resource-card").filter({ hasText: title })).toHaveCount(
      0,
    );

    await openResourcesLibrary(page);
    await page.getByPlaceholder("Search").fill("no-such-resource-zzzz");
    await expect(page.getByTestId("resources-library-item")).toHaveCount(0);

    await page.getByPlaceholder("Search").fill(title);
    const item = page.getByTestId("resources-library-item").filter({ hasText: title });
    await expect(item).toBeVisible();
    await item.click();

    await expect(page.getByTestId("action-resource-card").filter({ hasText: title })).toBeVisible();
    await expect(item).toHaveAttribute("data-attached", "true");
  });

  test("owner unlinks a resource and can re-attach it from the library", async ({ page }) => {
    await openMapAsEditor(page);
    await openFirstAction(page);
    await openResourcesLibrary(page);

    const title = `E2E unlink ${Date.now()}`;
    const url = "https://example.com/e2e-unlink";

    await page.getByRole("button", { name: "Add resource" }).click();
    await page.getByLabel("Resource title").fill(title);
    await page.getByLabel("Resource URL").fill(url);
    await page.getByRole("button", { name: "Create resource" }).click();

    const card = page.getByTestId("action-resource-card").filter({ hasText: title });
    await expect(card).toBeVisible();
    await openResourcesLibrary(page);
    const item = page.getByTestId("resources-library-item").filter({ hasText: title });
    await expect(item).toHaveAttribute("data-attached", "true");
    await item.click();
    await expect(card).toHaveCount(0);

    await openResourcesLibrary(page);
    await expect(item).toBeVisible();
    await expect(item).toHaveAttribute("data-attached", "false");
    await item.click();
    await expect(page.getByTestId("action-resource-card").filter({ hasText: title })).toBeVisible();
  });

  test("viewer sees attached cards without Resources or unlink controls", async ({ page }) => {
    await openMapAsEditor(page);
    await openFirstAction(page);
    await openResourcesLibrary(page);

    const title = `E2E viewer ${Date.now()}`;
    const url = "https://example.com/e2e-viewer";

    await page.getByRole("button", { name: "Add resource" }).click();
    await page.getByLabel("Resource title").fill(title);
    await page.getByLabel("Resource URL").fill(url);
    await page.getByRole("button", { name: "Create resource" }).click();
    await expect(page.getByTestId("action-resource-card").filter({ hasText: title })).toBeVisible();

    await page.context().clearCookies();
    await openMapAsViewer(page);
    await openFirstAction(page);

    await expect(page.getByRole("button", { name: "Resources" })).toHaveCount(0);
    const card = page.getByTestId("action-resource-card").filter({ hasText: title });
    await expect(card).toBeVisible();
    await expect(card.getByText(url)).toBeVisible();
    await expect(card.getByRole("button", { name: "Unlink resource" })).toHaveCount(0);
    await expect(card).toHaveAttribute("role", "link");
  });

  test("library follows the account: a resource made in one project is in another", async ({
    page,
  }) => {
    const env = await openMapAsEditor(page);
    await openFirstAction(page);
    await openResourcesLibrary(page);

    const title = `E2E account ${Date.now()}`;
    await createResourceOnOpenAction(page, title, "https://example.com/e2e-account");

    await page.goto(mapPath(env.secondProjectId));
    await openFirstAction(page);
    await expect(page.getByTestId("action-resource-card").filter({ hasText: title })).toHaveCount(
      0,
    );

    await openResourcesLibrary(page);
    await page.getByPlaceholder("Search").fill(title);
    const item = page.getByTestId("resources-library-item").filter({ hasText: title });
    await expect(item).toBeVisible();
    await expect(item).toHaveAttribute("data-attached", "false");
    await item.click();
    await expect(page.getByTestId("action-resource-card").filter({ hasText: title })).toBeVisible();

    await page.goto(mapPath(env.projectId));
    await openFirstAction(page);
    await expect(page.getByTestId("action-resource-card").filter({ hasText: title })).toBeVisible();
  });

  test("viewer sees a resource owned by another user when it is attached in their project", async ({
    page,
  }) => {
    const env = await openMapAsEditor(page);
    await page.goto(mapPath(env.secondProjectId));
    await openFirstAction(page);
    await openResourcesLibrary(page);

    const title = `E2E second viewer ${Date.now()}`;
    const url = "https://example.com/e2e-second-viewer";
    await createResourceOnOpenAction(page, title, url);

    await page.context().clearCookies();
    await openMapAsViewer(page, env.secondProjectId);
    await openFirstAction(page);

    const card = page.getByTestId("action-resource-card").filter({ hasText: title });
    await expect(card).toBeVisible();
    await expect(card).toHaveAttribute("role", "link");
    await expect(page.getByRole("button", { name: "Resources" })).toHaveCount(0);
  });
});
