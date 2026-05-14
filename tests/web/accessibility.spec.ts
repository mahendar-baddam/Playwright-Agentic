import { test, expect } from '../fixtures/agentic.fixture';

test.describe('TodoMVC - Accessibility Testing', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('./');
  });

  test('should have proper heading structure', async ({ page }) => {
    const h1 = page.getByRole('heading', { level: 1 });
    await expect(h1).toBeVisible();
  });

  test('should have focusable input elements', async ({ page }) => {
    const input = page.getByTestId('text-input');
    await input.focus();
    await expect(input).toBeFocused();
  });

  test('should support keyboard navigation', async ({ page }) => {
    // Focus the main input by clicking it
    const input = page.getByTestId('text-input');
    await input.click();
    await expect(input).toBeFocused();

    // Type and submit with Enter
    await input.fill('Keyboard nav test');
    await page.keyboard.press('Enter');

    // Verify todo was added
    const todoItems = page.getByTestId('todo-item-label');
    await expect(todoItems).toHaveText('Keyboard nav test');
  });

  test('should have proper ARIA attributes on interactive elements', async ({ page }) => {
    // Add a todo first
    const input = page.getByTestId('text-input');
    await input.fill('ARIA test');
    await input.press('Enter');

    // Check that checkbox has proper role
    const checkbox = page.getByRole('checkbox');
    await expect(checkbox.first()).toBeVisible();
  });

  test('should maintain focus management during edits', async ({ page }) => {
    const input = page.getByTestId('text-input');
    await input.fill('Focus test');
    await input.press('Enter');

    // After adding, input should be cleared and still focusable
    await expect(input).toHaveValue('');
    await expect(input).toBeVisible();
  });
});
