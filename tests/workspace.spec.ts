import { test, expect } from "@playwright/test";
import { mkdirSync } from "node:fs";
test("production workspace on laptop and touch phone", async ({ browser }) => {
  const desktop = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    baseURL: "http://127.0.0.1:4197",
  });
  const page = await desktop.newPage(),
    email = "student@example.test",
    password = "browser-test-password";
  await page.goto("/signup");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Track your first application")).toBeVisible();
  await page.getByRole("button", { name: "Load sample applications" }).click();
  await expect(
    page.getByRole("heading", { name: "Recent applications" }),
  ).toBeVisible();
  mkdirSync("docs/screenshots", { recursive: true });
  await page.screenshot({
    path: "docs/screenshots/dashboard.png",
    fullPage: true,
  });
  await page.getByRole("link", { name: "Add application" }).first().click();
  await page.getByLabel("Company", { exact: true }).fill("Example Labs");
  await page.getByLabel("Role", { exact: true }).fill("Platform Intern");
  await page
    .getByRole("combobox", { name: "Stage", exact: true })
    .selectOption("applied");
  await page.getByLabel("Task", { exact: true }).fill("Prepare questions");
  await page.getByRole("button", { name: "Save application" }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page.getByLabel("Company", { exact: true })).toHaveValue(
    "Example Labs",
  );
  await page.getByLabel("Deadline").fill("2027-01-02T18:00");
  await page.getByRole("button", { name: "Save application" }).dblclick();
  await expect(
    page.getByRole("heading", { name: "Platform Intern" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Interview", exact: true }).click();
  await page.getByRole("button", { name: "Save application" }).click();
  await expect(
    page.getByRole("link", { name: "Interview", exact: true }),
  ).toHaveAttribute("aria-current", "step");
  await page.reload();
  await page.getByRole("button", { name: "Mark done" }).click();
  await expect(page.getByText("No action scheduled.")).toBeVisible();
  await page.getByRole("link", { name: "Applications", exact: true }).click();
  await page.getByLabel("Search").fill("Example Labs");
  await expect(page.getByText("3 applications", { exact: true })).toBeVisible();
  for (const role of ["Backend Intern", "Platform Intern"]) {
    const link = page.getByRole("link", {
      name: "Example Labs, " + role,
      exact: true,
    });
    await link.focus();
    await link.press("Enter");
    await expect(page.getByRole("heading", { name: role })).toBeVisible();
    await page.reload();
    await page.getByRole("button", { name: "Back to applications" }).click();
    await expect(page.getByLabel("Search")).toHaveValue("Example Labs");
    await expect(link).toBeFocused();
  }
  const phone = await browser.newContext({
    viewport: { width: 360, height: 800 },
    hasTouch: true,
    storageState: await desktop.storageState(),
    baseURL: "http://127.0.0.1:4197",
  });
  const mobile = await phone.newPage();
  await mobile.goto("/applications?q=Example");
  for (const role of ["Backend Intern", "Platform Intern"]) {
    await mobile
      .getByRole("link", { name: "Example Labs, " + role, exact: true })
      .tap();
    await expect(mobile.getByRole("heading", { name: role })).toBeVisible();
    if (role === "Backend Intern") {
      await expect(
        mobile.getByText("Review SQL joins before the test."),
      ).toBeVisible();
      await expect(mobile.getByText("Submit coding test")).toBeVisible();
    }
    await mobile.goBack();
  }
  expect(
    await mobile.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await mobile.screenshot({
    path: "docs/screenshots/mobile.png",
    fullPage: true,
  });
  const custom = page.getByRole("link", {
    name: "Example Labs, Platform Intern",
  });
  await custom.click();
  page.once("dialog", (d) => d.dismiss());
  await page.getByRole("button", { name: "Delete application" }).click();
  await expect(
    page.getByRole("heading", { name: "Platform Intern" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("link", { name: "Applications", exact: true }).click();
  await custom.click();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Delete application" }).click();
  await expect(custom).toHaveCount(0);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/signup");
  await page.getByLabel("Email address").fill("second@example.test");
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Track your first application")).toBeVisible();
  for (const path of [
    "/manifest.webmanifest",
    "/icon-192.png",
    "/icon-512.png",
    "/maskable.png",
    "/apple-touch.png",
    "/sw.js",
  ])
    expect((await page.request.get(path)).status()).toBe(200);
  await phone.close();
  await desktop.close();
});
