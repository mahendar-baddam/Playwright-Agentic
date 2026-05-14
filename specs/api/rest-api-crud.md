# Test Plan: REST API - JSONPlaceholder
> Generated: 2024-01-01T00:00:00.000Z
> URL: https://jsonplaceholder.typicode.com
> Coverage: Full CRUD + Edge Cases

---

## Test Suite: Users API

### Scenario: Get All Users
- **Priority:** P0
- **Type:** Smoke
- **Steps:**
  1. Send GET request to /users
  2. Validate response status is 200
  3. Validate response body is a non-empty array
  4. Validate each user matches the user schema
- **Expected Results:**
  - Status: 200
  - Body: Array of 10 users
  - Each user has: id, name, email, username
  - Response time < 3000ms

### Scenario: Get Single User
- **Priority:** P0
- **Type:** Smoke
- **Steps:**
  1. Send GET request to /users/1
  2. Validate response structure
- **Expected Results:**
  - Status: 200
  - Body has id = 1
  - Body has required fields: name, email, address, company

### Scenario: Create User
- **Priority:** P0
- **Type:** Regression
- **Steps:**
  1. Send POST request to /users with valid payload
  2. Validate response
- **Expected Results:**
  - Status: 201
  - Response includes generated id
  - Response echoes back sent data

### Scenario: Update User
- **Priority:** P1
- **Type:** Regression
- **Steps:**
  1. Send PUT request to /users/1 with full payload
  2. Validate response
- **Expected Results:**
  - Status: 200
  - Response reflects updated data

### Scenario: Delete User
- **Priority:** P1
- **Type:** Regression
- **Steps:**
  1. Send DELETE request to /users/1
  2. Validate response
- **Expected Results:**
  - Status: 200
  - Response body is empty object

## Test Suite: Posts API

### Scenario: Full Post Lifecycle (CRUD Chain)
- **Priority:** P0
- **Type:** E2E
- **Steps:**
  1. POST /posts - Create a new post
  2. Extract post ID from response
  3. GET /posts/{id} - Fetch the created post
  4. PUT /posts/{id} - Update the post
  5. DELETE /posts/{id} - Delete the post
- **Expected Results:**
  - Create returns 201 with id
  - Get returns the created post
  - Update returns modified data
  - Delete returns 200

### Scenario: Post Comments Relationship
- **Priority:** P1
- **Type:** Regression
- **Steps:**
  1. GET /posts/1/comments
  2. Validate all comments belong to post 1
  3. Validate comment schema (id, postId, name, email, body)
- **Expected Results:**
  - Status: 200
  - All comments have postId = 1
  - 5 comments returned
  - Valid email format in each

### Scenario: Filter Posts by User
- **Priority:** P1
- **Type:** Regression
- **Steps:**
  1. GET /posts?userId=1
  2. Validate all returned posts belong to user 1
- **Expected Results:**
  - Status: 200
  - All posts have userId = 1
  - 10 posts returned

### Scenario: Invalid Resource Returns 404
- **Priority:** P2
- **Type:** Regression
- **Steps:**
  1. GET /posts/99999
  2. GET /users/99999
- **Expected Results:**
  - Status: 404
  - Empty response body
