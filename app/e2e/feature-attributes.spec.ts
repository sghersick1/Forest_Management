/*
 * Creating a text attribute writes the feature document.
 * The same name and value show on the map and on the plan page.
 */

import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  attributeMapPath,
  attributePlanPath,
  resetAttributeFeature,
} from "./helpers/attribute-feature";
import { openMapAsEditor, signIn } from "./helpers/auth";

async function openAttributeFeature(page: Page) {
  const env = await openMapAsEditor(page);
  await resetAttributeFeature(env.projectId);
  await page.goto(attributeMapPath(env.projectId));
  await expect(page.getByRole("complementary", { name: "Feature details" })).toBeVisible();
  return env;
}

async function createAttribute(page: Page, name: string, value: string) {
  await page.getByRole("button", { name: "Add field" }).click();
  await page.getByRole("menuitem", { name: "Text" }).click();
  const dialog = page.getByRole("dialog", { name: "Text Attribute" });
  await expect(dialog.getByRole("button", { name: "Create Attribute" })).toBeDisabled();
  await dialog.getByLabel("Name").fill(name);
  if (value) await dialog.getByLabel("Value").fill(value);
  await dialog.getByRole("button", { name: "Create Attribute" }).click();
  await expect(dialog).toHaveCount(0);
}

function featurePlan(page: Page) {
  return page.getByRole("region", { name: "Feature plan sections" });
}

async function warningAbove(warning: Locator, field: Locator) {
  const warningBox = await warning.boundingBox();
  const fieldBox = await field.boundingBox();
  expect(warningBox).not.toBeNull();
  expect(fieldBox).not.toBeNull();
  if (!warningBox || !fieldBox) return;
  expect(warningBox.y + warningBox.height).toBeLessThan(fieldBox.y);
  const center = warningBox.x + warningBox.width / 2;
  expect(center).toBeGreaterThan(fieldBox.x);
  expect(center).toBeLessThan(fieldBox.x + fieldBox.width);
}

test.describe("feature attributes", () => {
  test("editor creates an attribute and sees it on the map and the plan", async ({ page }) => {
    const env = await openAttributeFeature(page);
    const name = `Basal area ${Date.now()}`;
    const value = "90 square feet";

    await createAttribute(page, name, value);

    const plan = featurePlan(page);
    await expect(plan.getByText(name, { exact: true })).toBeVisible();
    await expect(plan.getByRole("textbox", { name: "Paragraph" })).toHaveValue(value);

    await page.getByRole("link", { name: "Document" }).click();
    await expect(page).toHaveURL(new RegExp(`/projects/${env.projectId}/plan`));
    const document = page.getByRole("region", { name: "Feature document" });
    await expect(document.getByText(name, { exact: true })).toBeVisible();
    await expect(document.getByText(value, { exact: true })).toBeVisible();

    await page.goto(attributeMapPath(env.projectId));
    await expect(featurePlan(page).getByText(name, { exact: true })).toBeVisible();
    await expect(featurePlan(page).getByRole("textbox", { name: "Paragraph" })).toHaveValue(value);
  });

  test("title and description cannot be attribute names", async ({ page }) => {
    await openAttributeFeature(page);
    await page.getByRole("button", { name: "Add field" }).click();
    await page.getByRole("menuitem", { name: "Text" }).click();
    const dialog = page.getByRole("dialog", { name: "Text Attribute" });
    const nameInput = dialog.getByLabel("Name");

    for (const reserved of ["Title", "DESCRIPTION"]) {
      await nameInput.fill(reserved);
      const warning = dialog.getByRole("tooltip", { name: "Attribute already exists." });
      await expect(warning).toBeVisible();
      await expect(dialog.getByRole("button", { name: "Create Attribute" })).toBeDisabled();
      await warningAbove(warning, nameInput);
    }
  });

  test("an existing attribute name disables create, including different capitalization", async ({ page }) => {
    await openAttributeFeature(page);
    const name = `Current conditions ${Date.now()}`;
    await createAttribute(page, name, "Oak slope");

    await page.getByRole("button", { name: "Add field" }).click();
    await page.getByRole("menuitem", { name: "Text" }).click();
    const dialog = page.getByRole("dialog", { name: "Text Attribute" });
    await dialog.getByLabel("Name").fill(name.toUpperCase());
    const warning = dialog.getByRole("tooltip", { name: "Attribute already exists." });
    const nameInput = dialog.getByLabel("Name");
    await expect(warning).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Create Attribute" })).toBeDisabled();
    await warningAbove(warning, nameInput);

    await dialog.getByLabel("Name").fill(`${name} note`);
    await expect(dialog.getByText("Attribute already exists.")).toHaveCount(0);
    await expect(dialog.getByRole("button", { name: "Create Attribute" })).toBeEnabled();
  });

  test("a second attribute is added to the same feature document", async ({ page }) => {
    await openAttributeFeature(page);
    const firstName = `Species ${Date.now()}`;
    const secondName = `Age ${Date.now()}`;

    await createAttribute(page, firstName, "Red oak");
    await createAttribute(page, secondName, "80 years");

    const plan = featurePlan(page);
    await expect(plan.getByText(firstName, { exact: true })).toBeVisible();
    await expect(plan.getByText(secondName, { exact: true })).toBeVisible();
    await expect(plan.getByRole("textbox", { name: "Paragraph" })).toHaveCount(2);
  });

  test("viewer sees the attribute on the map and the plan without Add field", async ({ page }) => {
    const env = await openAttributeFeature(page);
    const name = `Viewer attribute ${Date.now()}`;
    const value = "Kept for viewers";

    await createAttribute(page, name, value);
    await expect(featurePlan(page).getByText(name, { exact: true })).toBeVisible();

    await page.context().clearCookies();
    await signIn(page, env.viewerEmail, env.viewerPassword, attributeMapPath(env.projectId));
    await expect(page.getByRole("button", { name: "Add field" })).toHaveCount(0);
    const plan = featurePlan(page);
    await expect(plan.getByText(name, { exact: true })).toBeVisible();
    await expect(plan.getByText(value, { exact: true })).toBeVisible();

    await page.goto(attributePlanPath(env.projectId));
    const document = page.getByRole("region", { name: "Feature document" });
    await expect(document.getByText(name, { exact: true })).toBeVisible();
    await expect(document.getByText(value, { exact: true })).toBeVisible();
  });
});
