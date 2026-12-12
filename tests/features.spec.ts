import { test, expect } from "@playwright/test";
test("sample preparation, stage history and workspace views", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/signup");
  await page.getByLabel("Email address").fill("extras@example.test");
  await page.getByLabel("Password", { exact: true }).fill("browser-pass-123");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByRole("button", { name: "Load sample applications" }).click();
  await page.getByRole("link", { name: "Board", exact: true }).click();
  const sample = page.getByRole("link", {
    name: "Example Labs, Backend Intern",
  });
  await sample.click();
  await expect(page.getByLabel("Compensation")).toHaveValue("₹40,000/month");
  const check = page.getByRole("checkbox", { name: "Review SQL joins" });
  await check.click();
  await expect(page.getByText("1 / 2 complete")).toBeVisible();
  await page.reload();
  await expect(check).toBeChecked();
  await page.getByLabel("Document label").fill("Resume");
  await page.getByLabel("Document URL").fill("https://example.org/resume");
  await page.getByRole("button", { name: "Add document" }).click();
  await expect(page.getByRole("link", { name: "Resume" })).toHaveAttribute(
    "href",
    "https://example.org/resume",
  );
  await page.getByLabel("Recruiter name").fill("Alex");
  await page.getByLabel("Recruiter email").fill("alex@example.org");
  await page.getByRole("button", { name: "Add contact" }).click();
  await expect(page.getByText("Alex · alex@example.org")).toBeVisible();
  await page
    .getByRole("textbox", { name: "Message", exact: true })
    .fill("Can we schedule a call?");
  await page.getByRole("button", { name: "Save message" }).click();
  await page.getByRole("button", { name: "Copy message" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    "Can we schedule a call?",
  );
  await page.getByText("Suggested next action", { exact: true }).click();
  await page.getByLabel("Suggested task").fill("Review prompt");
  await page.getByLabel("Suggested deadline").fill("2027-04-07T18:00");
  page.once("dialog", (d) => d.dismiss());
  await page.getByRole("button", { name: "Schedule action" }).click();
  await expect(
    page.getByText("Submit coding test", { exact: true }),
  ).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Schedule action" }).click();
  await expect(page.getByText("Review prompt", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Board", exact: true }).click();
  await page
    .getByLabel("Move Backend Intern to stage")
    .selectOption("interview");
  await page.getByRole("button", { name: "Save application" }).click();
  await expect(page.getByText(/Assessment → Interview/)).toBeVisible();
  await page.getByRole("link", { name: "Analytics", exact: true }).click();
  await expect(page.getByText("7 applications in total")).toBeVisible();
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveAttribute("data-scheme", "dark");
  const contrast = await page.locator(".panel h2").evaluate((el) => {
    const lum = (color: string) => {
      const [r, g, b] = color
        .match(/[\d.]+/g)!
        .slice(0, 3)
        .map(Number)
        .map((n) => {
          const v = n / 255;
          return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
        });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const a = lum(getComputedStyle(el).color),
      b = lum(getComputedStyle(el.closest(".panel")!).backgroundColor);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  });
  expect(contrast).toBeGreaterThan(4.5);
  await page.getByLabel("Appearance").selectOption("light");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-scheme", "light");
  await page.getByLabel("Appearance").selectOption("dark");
  await page.getByRole("link", { name: "Calendar", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Action calendar" }),
  ).toBeVisible();
  const heading = page.locator(".section-top h2");
  const label = await heading.textContent();
  await page.getByRole("button", { name: "Next month" }).click();
  await expect(heading).not.toHaveText(label!);
  await page.getByRole("button", { name: "Previous month" }).click();
  await expect(heading).toHaveText(label!);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.getByRole("link", { name: "Board", exact: true }).click();
  await sample.click();
  await expect(
    page.getByRole("combobox", { name: "Stage", exact: true }),
  ).toHaveValue("interview");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("link", { name: "Applications", exact: true }).click();
  await page.getByLabel("Search").fill("Example Labs");
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Export CSV" }).click();
  expect((await download).suggestedFilename()).toBe(
    "applytrack-applications.csv",
  );
});
