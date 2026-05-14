import { test, expect } from '../fixtures/agentic.fixture';

test.describe('TodoMVC - Core Functionality', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('./');
  });

  test('should display the app header', async ({ page }) => {
    const heading = page.getByRole('heading', { name: 'todos' });
    await expect(heading).toBeVisible();
  });

  test('should add a new todo item', async ({ page }) => {
    const input = page.getByTestId('text-input');
    await input.fill('Buy groceries');
    await input.press('Enter');

    const todoLabel = page.getByTestId('todo-item-label');
    await expect(todoLabel).toHaveText('Buy groceries');
  });

  test('should add multiple todo items', async ({ page }) => {
    const input = page.getByTestId('text-input');

    const todos = ['Learn Playwright', 'Write tests', 'Ship to production'];
    for (const todo of todos) {
      await input.fill(todo);
      await input.press('Enter');
    }

    const todoItems = page.getByTestId('todo-item');
    await expect(todoItems).toHaveCount(3);
  });

  test('should mark a todo as completed', async ({ page }) => {
    const input = page.getByTestId('text-input');
    await input.fill('Complete this task');
    await input.press('Enter');

    // Toggle complete
    const toggle = page.getByTestId('todo-item-toggle');
    await toggle.click();

    // Verify completed state
    const todoItem = page.getByTestId('todo-item');
    await expect(todoItem).toHaveClass(/completed/);
  });

  test('should delete a todo item', async ({ page }) => {
    const input = page.getByTestId('text-input');
    await input.fill('Delete me');
    await input.press('Enter');

    // Hover and click destroy button
    const todoItem = page.getByTestId('todo-item');
    await todoItem.hover();
    const destroyButton = page.getByTestId('todo-item-button');
    await destroyButton.click({ force: true });

    // Verify deleted
    await expect(todoItem).toHaveCount(0);
  });

  test('should edit a todo item', async ({ page }) => {
    const input = page.getByTestId('text-input');
    await input.fill('Original text');
    await input.press('Enter');

    // Double-click to edit
    const todoLabel = page.getByTestId('todo-item-label');
    await todoLabel.dblclick();

    // Edit the text — the edit input appears inside the todo-item
    const editInput = page.getByTestId('todo-item').getByTestId('text-input');
    await editInput.fill('Edited text');
    await editInput.press('Enter');

    // Verify edited
    await expect(page.getByTestId('todo-item-label')).toHaveText('Edited text');
  });

  test('should filter active todos', async ({ page }) => {
    const input = page.getByTestId('text-input');

    // Add two todos
    await input.fill('Active todo');
    await input.press('Enter');
    await input.fill('Completed todo');
    await input.press('Enter');

    // Complete the second todo
    const toggles = page.getByTestId('todo-item-toggle');
    await toggles.nth(1).click();

    // Filter by active
    await page.getByRole('link', { name: 'Active' }).click();

    // Verify only active shows
    const todoItems = page.getByTestId('todo-item');
    await expect(todoItems).toHaveCount(1);
    await expect(page.getByTestId('todo-item-label')).toHaveText('Active todo');
  });

  test('should show correct items remaining count', async ({ page }) => {
    const input = page.getByTestId('text-input');

    await input.fill('Item 1');
    await input.press('Enter');
    await input.fill('Item 2');
    await input.press('Enter');
    await input.fill('Item 3');
    await input.press('Enter');

    // Verify count
    const count = page.locator('.todo-count');
    await expect(count).toContainText('3');

    // Complete one
    const toggles = page.getByTestId('todo-item-toggle');
    await toggles.first().click();

    await expect(count).toContainText('2');
  });
});
