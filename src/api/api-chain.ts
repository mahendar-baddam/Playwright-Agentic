import { APIRequestContext } from '@playwright/test';
import { APIClient, APITestResult, APIAssertions } from './api-client';
import { SchemaValidator, schemaValidator } from './schema-validator';
import { createAgentLogger } from '../core/logger';

const log = createAgentLogger('APIChain');

export interface ChainContext {
  variables: Map<string, any>;
  results: APITestResult[];
  assertions: number;
}

/**
 * API Chain - Enables fluent, multi-step API test scenarios with
 * variable extraction, chaining, and contextual assertions.
 * 
 * Example:
 *   await apiChain(request)
 *     .post('/users', { name: 'John' })
 *     .extractField('id', 'userId')
 *     .get('/users/${userId}')
 *     .assertStatus(200)
 *     .assertField('name', 'John')
 *     .execute();
 */
export class APIChain {
  private client: APIClient;
  private steps: Array<() => Promise<void>> = [];
  private context: ChainContext = {
    variables: new Map(),
    results: [],
    assertions: 0,
  };

  constructor(request: APIRequestContext) {
    this.client = new APIClient(request);
  }

  /**
   * Set auth token for the chain.
   */
  auth(token: string, scheme?: string): this {
    this.client.withAuth(token, scheme);
    return this;
  }

  /**
   * Set a variable for interpolation in subsequent requests.
   */
  setVariable(name: string, value: any): this {
    this.context.variables.set(name, value);
    return this;
  }

  /**
   * Chain a GET request.
   */
  get(endpoint: string, options?: any): this {
    this.steps.push(async () => {
      const resolvedEndpoint = this.interpolate(endpoint);
      const result = await this.client.get(resolvedEndpoint, options);
      this.context.results.push(result);
    });
    return this;
  }

  /**
   * Chain a POST request.
   */
  post(endpoint: string, data?: any, options?: any): this {
    this.steps.push(async () => {
      const resolvedEndpoint = this.interpolate(endpoint);
      const resolvedData = this.interpolateObject(data);
      const result = await this.client.post(resolvedEndpoint, resolvedData, options);
      this.context.results.push(result);
    });
    return this;
  }

  /**
   * Chain a PUT request.
   */
  put(endpoint: string, data?: any, options?: any): this {
    this.steps.push(async () => {
      const resolvedEndpoint = this.interpolate(endpoint);
      const resolvedData = this.interpolateObject(data);
      const result = await this.client.put(resolvedEndpoint, resolvedData, options);
      this.context.results.push(result);
    });
    return this;
  }

  /**
   * Chain a DELETE request.
   */
  delete(endpoint: string, options?: any): this {
    this.steps.push(async () => {
      const resolvedEndpoint = this.interpolate(endpoint);
      const result = await this.client.delete(resolvedEndpoint, options);
      this.context.results.push(result);
    });
    return this;
  }

  /**
   * Extract a field from the last response into a variable.
   */
  extractField(fieldPath: string, variableName: string): this {
    this.steps.push(async () => {
      const lastResult = this.getLastResult();
      const value = this.getNestedValue(lastResult.body, fieldPath);
      this.context.variables.set(variableName, value);
      log.debug(`Extracted ${fieldPath} = ${value} → $${variableName}`);
    });
    return this;
  }

  /**
   * Assert status of the last response.
   */
  assertStatus(status: number): this {
    this.steps.push(async () => {
      const lastResult = this.getLastResult();
      APIAssertions.from(lastResult).hasStatus(status);
      this.context.assertions++;
    });
    return this;
  }

  /**
   * Assert a field value in the last response.
   */
  assertField(field: string, value: any): this {
    this.steps.push(async () => {
      const lastResult = this.getLastResult();
      APIAssertions.from(lastResult).fieldEquals(field, value);
      this.context.assertions++;
    });
    return this;
  }

  /**
   * Assert last response matches a schema.
   */
  assertSchema(schema: object, schemaName?: string): this {
    this.steps.push(async () => {
      const lastResult = this.getLastResult();
      const result = schemaValidator.validate(lastResult.body, schema, schemaName);
      if (!result.valid) {
        throw new Error(`Schema validation failed: ${JSON.stringify(result.errors)}`);
      }
      this.context.assertions++;
    });
    return this;
  }

  /**
   * Assert response time.
   */
  assertResponseTime(maxMs: number): this {
    this.steps.push(async () => {
      const lastResult = this.getLastResult();
      APIAssertions.from(lastResult).respondedWithin(maxMs);
      this.context.assertions++;
    });
    return this;
  }

  /**
   * Custom assertion step.
   */
  assert(fn: (result: APITestResult, context: ChainContext) => void | Promise<void>): this {
    this.steps.push(async () => {
      const lastResult = this.getLastResult();
      await fn(lastResult, this.context);
      this.context.assertions++;
    });
    return this;
  }

  /**
   * Execute all chained steps sequentially.
   */
  async execute(): Promise<ChainContext> {
    log.info(`Executing API chain with ${this.steps.length} steps`);
    
    for (let i = 0; i < this.steps.length; i++) {
      try {
        await this.steps[i]();
      } catch (error) {
        log.error(`Chain step ${i + 1} failed`, { error });
        throw error;
      }
    }

    log.info(`API chain completed: ${this.context.results.length} requests, ${this.context.assertions} assertions`);
    return this.context;
  }

  private getLastResult(): APITestResult {
    if (this.context.results.length === 0) {
      throw new Error('No API results available. Make a request first.');
    }
    return this.context.results[this.context.results.length - 1];
  }

  private interpolate(str: string): string {
    return str.replace(/\$\{(\w+)\}/g, (_, name) => {
      const value = this.context.variables.get(name);
      if (value === undefined) {
        throw new Error(`Variable '${name}' not found in chain context`);
      }
      return String(value);
    });
  }

  private interpolateObject(obj: any): any {
    if (!obj) return obj;
    if (typeof obj === 'string') return this.interpolate(obj);
    if (Array.isArray(obj)) return obj.map(item => this.interpolateObject(item));
    if (typeof obj === 'object') {
      const result: any = {};
      for (const [key, value] of Object.entries(obj)) {
        result[key] = this.interpolateObject(value);
      }
      return result;
    }
    return obj;
  }

  private getNestedValue(obj: any, path: string): any {
    return path.split('.').reduce((current, key) => {
      if (current === null || current === undefined) return undefined;
      return current[key];
    }, obj);
  }
}

/**
 * Create a new API chain for fluent test construction.
 */
export function apiChain(request: APIRequestContext): APIChain {
  return new APIChain(request);
}
