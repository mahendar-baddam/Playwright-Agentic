import { test, expect } from '../fixtures/agentic.fixture';

/**
 * Seed test - Bootstraps the environment for agent operations.
 * This test is used by the Planner agent as a starting point.
 */
test('seed', async ({ page }) => {
  await page.goto('./');
  await expect(page).toHaveTitle(/TodoMVC/i);
});
