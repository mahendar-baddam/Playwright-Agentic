import { test, expect } from '../fixtures/agentic.fixture';
import { APIAssertions } from '../../src/api/api-client';
import { SchemaValidator } from '../../src/api/schema-validator';

const schemaValidator = new SchemaValidator();

test.describe('Users API - CRUD Operations', () => {
  test('GET /users - should return a list of users', async ({ api }) => {
    const response = await api.get('/users');

    APIAssertions.from(response)
      .hasStatus(200)
      .respondedWithin(5000)
      .isNonEmptyArray();

    // Validate first user matches schema
    const validation = schemaValidator.validate(
      response.body[0],
      SchemaValidator.schemas.user,
      'user'
    );
    expect(validation.valid).toBeTruthy();
  });

  test('GET /users/:id - should return a specific user', async ({ api }) => {
    const response = await api.get('/users/1');

    APIAssertions.from(response)
      .hasStatus(200)
      .hasField('id')
      .hasField('name')
      .hasField('email')
      .fieldEquals('id', 1);

    // Schema validation
    const validation = schemaValidator.validate(
      response.body,
      SchemaValidator.schemas.user,
      'user'
    );
    expect(validation.valid).toBeTruthy();
  });

  test('GET /users/:id - should return 404 for non-existent user', async ({ api }) => {
    const response = await api.get('/users/99999');
    APIAssertions.from(response).hasStatus(404);
  });

  test('POST /users - should create a new user', async ({ api }) => {
    const newUser = {
      name: 'John Doe',
      username: 'johndoe',
      email: 'john@example.com',
      phone: '1-234-567-8900',
    };

    const response = await api.post('/users', newUser);

    APIAssertions.from(response)
      .hasStatus(201)
      .hasField('id')
      .fieldEquals('name', 'John Doe')
      .fieldEquals('email', 'john@example.com');
  });

  test('PUT /users/:id - should update an existing user', async ({ api }) => {
    const updatedUser = {
      id: 1,
      name: 'Updated Name',
      username: 'updateduser',
      email: 'updated@example.com',
    };

    const response = await api.put('/users/1', updatedUser);

    APIAssertions.from(response)
      .hasStatus(200)
      .fieldEquals('name', 'Updated Name');
  });

  test('PATCH /users/:id - should partially update a user', async ({ api }) => {
    const patch = { name: 'Patched Name' };

    const response = await api.patch('/users/1', patch);

    APIAssertions.from(response)
      .hasStatus(200)
      .fieldEquals('name', 'Patched Name');
  });

  test('DELETE /users/:id - should delete a user', async ({ api }) => {
    const response = await api.delete('/users/1');
    APIAssertions.from(response).hasStatus(200);
  });

  test('GET /users/:id/posts - should return user posts', async ({ api }) => {
    const response = await api.get('/users/1/posts');

    APIAssertions.from(response)
      .hasStatus(200)
      .isNonEmptyArray();

    // All posts should belong to user 1
    for (const post of response.body) {
      expect(post.userId).toBe(1);
    }
  });
});
