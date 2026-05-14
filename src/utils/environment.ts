export type Environment = 'local' | 'dev' | 'staging' | 'production';

export interface EnvironmentConfig {
  name: Environment;
  baseUrl: string;
  apiBaseUrl: string;
  credentials?: {
    username: string;
    password: string;
  };
  features: {
    selfHealing: boolean;
    visualTesting: boolean;
    performanceAssertions: boolean;
  };
}

const environments: Record<Environment, EnvironmentConfig> = {
  local: {
    name: 'local',
    baseUrl: 'http://localhost:3000',
    apiBaseUrl: 'http://localhost:3001/api',
    credentials: { username: 'admin', password: 'admin' },
    features: { selfHealing: true, visualTesting: false, performanceAssertions: false },
  },
  dev: {
    name: 'dev',
    baseUrl: 'https://dev.example.com',
    apiBaseUrl: 'https://dev-api.example.com',
    credentials: { username: 'test', password: 'test123' },
    features: { selfHealing: true, visualTesting: true, performanceAssertions: false },
  },
  staging: {
    name: 'staging',
    baseUrl: 'https://staging.example.com',
    apiBaseUrl: 'https://staging-api.example.com',
    features: { selfHealing: true, visualTesting: true, performanceAssertions: true },
  },
  production: {
    name: 'production',
    baseUrl: 'https://www.example.com',
    apiBaseUrl: 'https://api.example.com',
    features: { selfHealing: false, visualTesting: true, performanceAssertions: true },
  },
};

/**
 * Get environment configuration based on ENV variable or default.
 */
export function getEnvironment(): EnvironmentConfig {
  const envName = (process.env.TEST_ENV || 'local') as Environment;
  return environments[envName] || environments.local;
}

export function isCI(): boolean {
  return process.env.CI === 'true';
}
