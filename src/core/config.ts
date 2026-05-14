import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

export interface FrameworkConfig {
  ai: AIConfig;
  browser: BrowserConfig;
  agent: AgentConfig;
  reporting: ReportingConfig;
  logging: LoggingConfig;
}

export interface AIConfig {
  provider: 'openai' | 'azure-openai';
  apiKey: string;
  model: string;
  azure?: {
    endpoint: string;
    apiKey: string;
    deployment: string;
    apiVersion: string;
  };
  temperature: number;
  maxTokens: number;
}

export interface BrowserConfig {
  headless: boolean;
  defaultTimeout: number;
  actionTimeout: number;
  navigationTimeout: number;
}

export interface AgentConfig {
  maxHealRetries: number;
  maxGenerationRetries: number;
  enableSelfHealing: boolean;
  enableAIAssertions: boolean;
  enableVisualTesting: boolean;
}

export interface ReportingConfig {
  formats: string[];
  screenshotsOnFailure: boolean;
  videoOnFailure: boolean;
  traceOnFailure: boolean;
}

export interface LoggingConfig {
  level: string;
  dir: string;
}

export function loadConfig(): FrameworkConfig {
  return {
    ai: {
      provider: (process.env.AI_PROVIDER as 'openai' | 'azure-openai') || 'openai',
      apiKey: process.env.OPENAI_API_KEY || '',
      model: process.env.OPENAI_MODEL || 'gpt-4o',
      azure: {
        endpoint: process.env.AZURE_OPENAI_ENDPOINT || '',
        apiKey: process.env.AZURE_OPENAI_API_KEY || '',
        deployment: process.env.AZURE_OPENAI_DEPLOYMENT || 'gpt-4o',
        apiVersion: process.env.AZURE_OPENAI_API_VERSION || '2024-10-21',
      },
      temperature: 0.2,
      maxTokens: 4096,
    },
    browser: {
      headless: process.env.HEADLESS !== 'false',
      defaultTimeout: parseInt(process.env.DEFAULT_TIMEOUT || '30000'),
      actionTimeout: parseInt(process.env.ACTION_TIMEOUT || '15000'),
      navigationTimeout: parseInt(process.env.NAVIGATION_TIMEOUT || '30000'),
    },
    agent: {
      maxHealRetries: parseInt(process.env.MAX_HEAL_RETRIES || '3'),
      maxGenerationRetries: parseInt(process.env.MAX_GENERATION_RETRIES || '2'),
      enableSelfHealing: process.env.ENABLE_SELF_HEALING !== 'false',
      enableAIAssertions: process.env.ENABLE_AI_ASSERTIONS !== 'false',
      enableVisualTesting: process.env.ENABLE_VISUAL_TESTING === 'true',
    },
    reporting: {
      formats: (process.env.REPORT_FORMAT || 'html,json').split(','),
      screenshotsOnFailure: process.env.SCREENSHOTS_ON_FAILURE !== 'false',
      videoOnFailure: process.env.VIDEO_ON_FAILURE !== 'false',
      traceOnFailure: process.env.TRACE_ON_FAILURE !== 'false',
    },
    logging: {
      level: process.env.LOG_LEVEL || 'info',
      dir: process.env.LOG_DIR || 'logs',
    },
  };
}

export const config = loadConfig();
