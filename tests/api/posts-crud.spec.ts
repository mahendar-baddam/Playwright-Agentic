import { test, expect } from '../fixtures/agentic.fixture';
import { APIAssertions } from '../../src/api/api-client';
import { apiChain } from '../../src/api/api-chain';

test.describe('Posts API - CRUD & Chaining', () => {
  test('GET /posts - should return all posts', async ({ api }) => {
    const response = await api.get('/posts');

    APIAssertions.from(response)
      .hasStatus(200)
      .isNonEmptyArray()
      .respondedWithin(5000);

    expect(response.body.length).toBe(100);
  });

  test('GET /posts/:id - should return a single post', async ({ api }) => {
    const response = await api.get('/posts/1');

    APIAssertions.from(response)
      .hasStatus(200)
      .hasField('userId')
      .hasField('id')
      .hasField('title')
      .hasField('body')
      .fieldEquals('id', 1);
  });

  test('POST /posts - should create a new post', async ({ api }) => {
    const newPost = {
      title: 'Agentic Framework Post',
      body: 'Testing the AI-powered framework',
      userId: 1,
    };

    const response = await api.post('/posts', newPost);

    APIAssertions.from(response)
      .hasStatus(201)
      .hasField('id')
      .fieldEquals('title', 'Agentic Framework Post')
      .fieldEquals('userId', 1);
  });

  test('GET /posts/:id/comments - should return post comments', async ({ api }) => {
    const response = await api.get('/posts/1/comments');

    APIAssertions.from(response)
      .hasStatus(200)
      .isNonEmptyArray();

    // All comments should reference post 1
    for (const comment of response.body) {
      expect(comment.postId).toBe(1);
      expect(comment).toHaveProperty('email');
      expect(comment).toHaveProperty('body');
    }
  });

  test('API Chain: Create post then fetch existing', async ({ request }) => {
    const chain = apiChain(request);

    await chain
      .post('/posts', {
        title: 'Chained Post',
        body: 'Created via API chain',
        userId: 1,
      })
      .assertStatus(201)
      .assertField('title', 'Chained Post')
      // JSONPlaceholder doesn't persist, so fetch an existing post to demonstrate chaining
      .get('/posts/1')
      .assertStatus(200)
      .assertField('userId', 1)
      .execute();
  });

  test('API Chain: Full CRUD lifecycle', async ({ request }) => {
    const chain = apiChain(request);

    await chain
      // Create
      .post('/posts', {
        title: 'Lifecycle Test',
        body: 'Full CRUD test',
        userId: 1,
      })
      .assertStatus(201)
      .assertField('title', 'Lifecycle Test')
      // Read existing
      .get('/posts/1')
      .assertStatus(200)
      .extractField('id', 'postId')
      // Update existing
      .put('/posts/${postId}', {
        id: 1,
        title: 'Updated Lifecycle Test',
        body: 'Updated body',
        userId: 1,
      })
      .assertStatus(200)
      .assertField('title', 'Updated Lifecycle Test')
      // Delete existing
      .delete('/posts/${postId}')
      .assertStatus(200)
      .execute();
  });

  test('Performance: API response times should be acceptable', async ({ api }) => {
    const endpoints = ['/posts', '/users', '/comments'];

    for (const endpoint of endpoints) {
      const response = await api.get(endpoint);
      APIAssertions.from(response)
        .hasStatus(200)
        .respondedWithin(3000);
    }
  });

  test('GET /posts?userId=1 - should filter posts by user', async ({ api }) => {
    const response = await api.get('/posts', { params: { userId: '1' } });

    APIAssertions.from(response)
      .hasStatus(200)
      .isNonEmptyArray();

    for (const post of response.body) {
      expect(post.userId).toBe(1);
    }
  });
});
