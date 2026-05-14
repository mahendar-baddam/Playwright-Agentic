import { test, expect } from '../fixtures/agentic.fixture';

test.describe('TodoMVC - Self-Healing Demonstration', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('./');
  });

  test('should self-heal when locator changes @self-healing', async ({ healablePage }) => {
    await healablePage.goto('./');
    
    // Use the self-healing page - if locators break, they auto-repair
    const input = healablePage.locator('.new-todo');
    await input.fill('Self-healing test item');
    await input.press('Enter');

    // Verify the item was added
    const todoList = healablePage.locator('.todo-list li');
    await expect(todoList).toHaveCount(1);
  });

  test.skip('should inspect page and discover elements @ai-inspect', async ({ page, inspector }) => {
    await page.goto('./');
    
    // Use the AI inspector to analyze the page
    const analysis = await inspector.inspect(page, 'Find all todo input elements');
    
    expect(analysis.elements.length).toBeGreaterThan(0);
    expect(analysis.url).toContain('todomvc');
    expect(analysis.title).toBeTruthy();
  });

  test('should demonstrate resilient locator strategies @resilient', async ({ page }) => {
    await page.goto('./');

    // Primary: role-based locator (most resilient)
    const primaryLocator = page.getByPlaceholder('What needs to be done?');
    
    // Fallback chain: try multiple strategies
    const locators = [
      primaryLocator,
      page.locator('.new-todo'),
      page.locator('input[placeholder]'),
      page.locator('header input'),
    ];

    let found = false;
    for (const locator of locators) {
      if (await locator.isVisible().catch(() => false)) {
        await locator.fill('Resilient test');
        await locator.press('Enter');
        found = true;
        break;
      }
    }

    expect(found).toBeTruthy();
  });
});
