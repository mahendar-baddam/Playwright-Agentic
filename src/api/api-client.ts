import { APIRequestContext, APIResponse, expect } from '@playwright/test';
import { createAgentLogger } from '../core/logger';

const log = createAgentLogger('APIClient');

export interface RequestOptions {
  headers?: Record<string, string>;
  params?: Record<string, string>;
  data?: any;
  timeout?: number;
}

export interface APITestResult {
  status: number;
  statusText: string;
  headers: Record<string, string>;
  body: any;
  responseTime: number;
  url: string;
  method: string;
}

/**
 * Enhanced API Client - Provides a fluent, chainable API testing interface
 * with built-in assertions, logging, and performance tracking.
 */
export class APIClient {
  private request: APIRequestContext;
  private baseHeaders: Record<string, string> = {};
  private authToken?: string;

  constructor(request: APIRequestContext) {
    this.request = request;
  }

  /**
   * Set authentication token for all subsequent requests.
   */
  withAuth(token: string, scheme: string = 'Bearer'): this {
    this.authToken = token;
    this.baseHeaders['Authorization'] = `${scheme} ${token}`;
    return this;
  }

  /**
   * Set default headers for all requests.
   */
  withHeaders(headers: Record<string, string>): this {
    this.baseHeaders = { ...this.baseHeaders, ...headers };
    return this;
  }

  /**
   * Perform a GET request with full response tracking.
   */
  async get(endpoint: string, options?: RequestOptions): Promise<APITestResult> {
    return this.executeRequest('GET', endpoint, options);
  }

  /**
   * Perform a POST request.
   */
  async post(endpoint: string, data?: any, options?: RequestOptions): Promise<APITestResult> {
    return this.executeRequest('POST', endpoint, { ...options, data });
  }

  /**
   * Perform a PUT request.
   */
  async put(endpoint: string, data?: any, options?: RequestOptions): Promise<APITestResult> {
    return this.executeRequest('PUT', endpoint, { ...options, data });
  }

  /**
   * Perform a PATCH request.
   */
  async patch(endpoint: string, data?: any, options?: RequestOptions): Promise<APITestResult> {
    return this.executeRequest('PATCH', endpoint, { ...options, data });
  }

  /**
   * Perform a DELETE request.
   */
  async delete(endpoint: string, options?: RequestOptions): Promise<APITestResult> {
    return this.executeRequest('DELETE', endpoint, options);
  }

  /**
   * Execute request with timing and logging.
   */
  private async executeRequest(
    method: string,
    endpoint: string,
    options?: RequestOptions
  ): Promise<APITestResult> {
    const headers = { ...this.baseHeaders, ...options?.headers };
    const startTime = Date.now();

    log.info(`${method} ${endpoint}`, { action: 'request', method, endpoint });

    let response: APIResponse;

    const requestOptions = {
      headers,
      params: options?.params,
      timeout: options?.timeout,
    };

    switch (method) {
      case 'GET':
        response = await this.request.get(endpoint, requestOptions);
        break;
      case 'POST':
        response = await this.request.post(endpoint, { ...requestOptions, data: options?.data });
        break;
      case 'PUT':
        response = await this.request.put(endpoint, { ...requestOptions, data: options?.data });
        break;
      case 'PATCH':
        response = await this.request.patch(endpoint, { ...requestOptions, data: options?.data });
        break;
      case 'DELETE':
        response = await this.request.delete(endpoint, requestOptions);
        break;
      default:
        throw new Error(`Unsupported HTTP method: ${method}`);
    }

    const responseTime = Date.now() - startTime;
    let body: any;
    try {
      body = await response.json();
    } catch {
      body = await response.text();
    }

    const result: APITestResult = {
      status: response.status(),
      statusText: response.statusText(),
      headers: Object.fromEntries(
        response.headers ? Object.entries(response.headers()) : []
      ),
      body,
      responseTime,
      url: response.url(),
      method,
    };

    log.info(`${method} ${endpoint} → ${result.status} (${responseTime}ms)`, {
      action: 'response',
      status: result.status,
      responseTime,
    });

    return result;
  }
}

/**
 * Fluent API assertion builder for readable, chainable API test assertions.
 */
export class APIAssertions {
  private result: APITestResult;

  constructor(result: APITestResult) {
    this.result = result;
  }

  static from(result: APITestResult): APIAssertions {
    return new APIAssertions(result);
  }

  /**
   * Assert HTTP status code.
   */
  hasStatus(expectedStatus: number): this {
    expect(this.result.status, `Expected status ${expectedStatus}, got ${this.result.status}`).toBe(expectedStatus);
    return this;
  }

  /**
   * Assert status is in 2xx range.
   */
  isSuccess(): this {
    expect(this.result.status).toBeGreaterThanOrEqual(200);
    expect(this.result.status).toBeLessThan(300);
    return this;
  }

  /**
   * Assert response body contains a field.
   */
  hasField(field: string): this {
    expect(this.result.body).toHaveProperty(field);
    return this;
  }

  /**
   * Assert response body field equals a value.
   */
  fieldEquals(field: string, value: any): this {
    expect(this.result.body[field]).toEqual(value);
    return this;
  }

  /**
   * Assert response body matches a shape.
   */
  matchesSchema(schema: Record<string, string>): this {
    for (const [field, type] of Object.entries(schema)) {
      expect(this.result.body).toHaveProperty(field);
      expect(typeof this.result.body[field]).toBe(type);
    }
    return this;
  }

  /**
   * Assert response time is within threshold.
   */
  respondedWithin(maxMs: number): this {
    expect(
      this.result.responseTime,
      `Response time ${this.result.responseTime}ms exceeded ${maxMs}ms`
    ).toBeLessThanOrEqual(maxMs);
    return this;
  }

  /**
   * Assert response header exists.
   */
  hasHeader(name: string, value?: string): this {
    const headerValue = this.result.headers[name.toLowerCase()];
    expect(headerValue).toBeDefined();
    if (value) {
      expect(headerValue).toContain(value);
    }
    return this;
  }

  /**
   * Assert body is an array of specific length.
   */
  isArrayOfLength(length: number): this {
    expect(Array.isArray(this.result.body)).toBeTruthy();
    expect(this.result.body).toHaveLength(length);
    return this;
  }

  /**
   * Assert body is a non-empty array.
   */
  isNonEmptyArray(): this {
    expect(Array.isArray(this.result.body)).toBeTruthy();
    expect(this.result.body.length).toBeGreaterThan(0);
    return this;
  }

  /**
   * Get the result for further inspection.
   */
  getResult(): APITestResult {
    return this.result;
  }
}
