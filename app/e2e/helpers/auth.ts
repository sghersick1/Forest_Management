/*
 * Sign-in helpers for Resources e2e.
 */

import { expect, type Page } from "@playwright/test";

export function e2eEnv() {
  const projectId = process.env.E2E_PROJECT_ID;
  const editorEmail = process.env.E2E_EDITOR_EMAIL;
  const editorPassword = process.env.E2E_EDITOR_PASSWORD;
  const viewerEmail = process.env.E2E_VIEWER_EMAIL;
  const viewerPassword = process.env.E2E_VIEWER_PASSWORD;
  if (!projectId || !editorEmail || !editorPassword || !viewerEmail || !viewerPassword) {
    throw new Error(
      "Set E2E_PROJECT_ID, E2E_EDITOR_EMAIL, E2E_EDITOR_PASSWORD, E2E_VIEWER_EMAIL, and E2E_VIEWER_PASSWORD.",
    );
  }
  return { projectId, editorEmail, editorPassword, viewerEmail, viewerPassword };
}

export async function signIn(page: Page, email: string, password: string, nextPath: string) {
  await page.goto(`/auth/login?next=${encodeURIComponent(nextPath)}`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(new RegExp(nextPath.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
}

export async function openMapAsEditor(page: Page) {
  const env = e2eEnv();
  const { clearProjectActionResources } = await import("./clear-action-resources");
  await clearProjectActionResources(env.projectId);
  const path = `/projects/${env.projectId}/map`;
  await signIn(page, env.editorEmail, env.editorPassword, path);
  return env;
}

export async function openMapAsViewer(page: Page) {
  const env = e2eEnv();
  const path = `/projects/${env.projectId}/map`;
  await signIn(page, env.viewerEmail, env.viewerPassword, path);
  return env;
}
