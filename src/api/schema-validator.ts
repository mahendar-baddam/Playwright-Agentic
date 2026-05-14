import Ajv, { ValidateFunction, ErrorObject } from 'ajv';
import addFormats from 'ajv-formats';
import { createAgentLogger } from '../core/logger';

const log = createAgentLogger('SchemaValidator');

export interface ValidationResult {
  valid: boolean;
  errors: SchemaError[];
}

export interface SchemaError {
  path: string;
  message: string;
  keyword: string;
  params: Record<string, any>;
}

/**
 * JSON Schema Validator - Validates API responses against JSON schemas.
 * Supports JSON Schema Draft-07 with format validation.
 */
export class SchemaValidator {
  private ajv: Ajv;
  private compiledSchemas: Map<string, ValidateFunction> = new Map();

  constructor() {
    this.ajv = new Ajv({
      allErrors: true,
      verbose: true,
      strict: false,
    });
    addFormats(this.ajv);
  }

  /**
   * Validate data against a JSON schema.
   */
  validate(data: any, schema: object, schemaName?: string): ValidationResult {
    const name = schemaName || 'anonymous';
    log.debug(`Validating against schema: ${name}`, { action: 'validate' });

    let validate: ValidateFunction;
    
    if (schemaName && this.compiledSchemas.has(schemaName)) {
      validate = this.compiledSchemas.get(schemaName)!;
    } else {
      validate = this.ajv.compile(schema);
      if (schemaName) {
        this.compiledSchemas.set(schemaName, validate);
      }
    }

    const valid = validate(data) as boolean;

    if (!valid) {
      const errors = this.formatErrors(validate.errors || []);
      log.warn(`Schema validation failed: ${name}`, {
        action: 'validate',
        errorCount: errors.length,
      });
      return { valid: false, errors };
    }

    log.info(`Schema validation passed: ${name}`, { action: 'validate' });
    return { valid: true, errors: [] };
  }

  /**
   * Common API response schemas for reuse.
   */
  static schemas = {
    /** Standard paginated list response */
    paginatedList: (itemSchema: object) => ({
      type: 'object',
      required: ['data', 'total', 'page', 'limit'],
      properties: {
        data: { type: 'array', items: itemSchema },
        total: { type: 'integer', minimum: 0 },
        page: { type: 'integer', minimum: 1 },
        limit: { type: 'integer', minimum: 1 },
      },
    }),

    /** Standard error response */
    errorResponse: {
      type: 'object',
      required: ['error'],
      properties: {
        error: {
          type: 'object',
          required: ['code', 'message'],
          properties: {
            code: { type: 'string' },
            message: { type: 'string' },
            details: { type: 'array', items: { type: 'object' } },
          },
        },
      },
    },

    /** User object schema */
    user: {
      type: 'object',
      required: ['id', 'name', 'email'],
      properties: {
        id: { type: 'integer' },
        name: { type: 'string', minLength: 1 },
        email: { type: 'string', format: 'email' },
        username: { type: 'string' },
        phone: { type: 'string' },
        website: { type: 'string' },
        company: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            catchPhrase: { type: 'string' },
            bs: { type: 'string' },
          },
        },
        address: {
          type: 'object',
          properties: {
            street: { type: 'string' },
            suite: { type: 'string' },
            city: { type: 'string' },
            zipcode: { type: 'string' },
          },
        },
      },
    },

    /** Post object schema */
    post: {
      type: 'object',
      required: ['id', 'title', 'body', 'userId'],
      properties: {
        id: { type: 'integer' },
        userId: { type: 'integer' },
        title: { type: 'string', minLength: 1 },
        body: { type: 'string', minLength: 1 },
      },
    },
  };

  private formatErrors(errors: ErrorObject[]): SchemaError[] {
    return errors.map((err) => ({
      path: err.instancePath || '/',
      message: err.message || 'Validation failed',
      keyword: err.keyword,
      params: err.params,
    }));
  }
}

export const schemaValidator = new SchemaValidator();
