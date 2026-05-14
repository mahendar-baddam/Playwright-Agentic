import { test, expect } from '../fixtures/agentic.fixture';

/**
 * API Seed test - Validates API connectivity.
 */
test('api-seed: verify API is reachable', async ({ api }) => {
  const response = await api.get('/posts/1');
  expect(response.status).toBe(200);
  expect(response.body).toHaveProperty('id', 1);
});
