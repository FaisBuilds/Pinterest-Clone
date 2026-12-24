import { expect, test } from "@playwright/test";

test("home page renders the M0 setup screen without errors", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => {
    pageErrors.push(error.message);
  });

  const response = await page.goto("/");
  expect(response?.ok()).toBe(true);

  await expect(page.getByRole("heading", { name: "Pinboard" })).toBeVisible();
  expect(pageErrors).toEqual([]);
});
