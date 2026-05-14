import OpenAI from 'openai';
import { config } from './config';
import { createAgentLogger } from './logger';

const log = createAgentLogger('AIEngine');

export interface AIMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface AICompletionOptions {
  messages: AIMessage[];
  temperature?: number;
  maxTokens?: number;
  responseFormat?: 'text' | 'json';
}

export interface AIResponse {
  content: string;
  usage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  model: string;
}

/**
 * AI Engine - Central LLM integration for the Agentic Framework.
 * Supports OpenAI and Azure OpenAI providers.
 */
export class AIEngine {
  private client: OpenAI;
  private model: string;

  constructor() {
    if (config.ai.provider === 'azure-openai') {
      this.client = new OpenAI({
        apiKey: config.ai.azure?.apiKey || config.ai.apiKey,
        baseURL: `${config.ai.azure?.endpoint}/openai/deployments/${config.ai.azure?.deployment}`,
        defaultQuery: { 'api-version': config.ai.azure?.apiVersion },
        defaultHeaders: { 'api-key': config.ai.azure?.apiKey || '' },
      });
      this.model = config.ai.azure?.deployment || config.ai.model;
    } else {
      this.client = new OpenAI({
        apiKey: config.ai.apiKey,
      });
      this.model = config.ai.model;
    }

    log.info(`AI Engine initialized with provider: ${config.ai.provider}, model: ${this.model}`);
  }

  /**
   * Send a completion request to the AI model.
   */
  async complete(options: AICompletionOptions): Promise<AIResponse> {
    const { messages, temperature, maxTokens, responseFormat } = options;

    log.debug('Sending AI completion request', {
      action: 'complete',
      messageCount: messages.length,
      model: this.model,
    });

    const response = await this.client.chat.completions.create({
      model: this.model,
      messages,
      temperature: temperature ?? config.ai.temperature,
      max_tokens: maxTokens ?? config.ai.maxTokens,
      ...(responseFormat === 'json' && { response_format: { type: 'json_object' } }),
    });

    const content = response.choices[0]?.message?.content || '';
    const usage = response.usage;

    log.info('AI completion received', {
      action: 'complete',
      tokens: usage?.total_tokens,
      model: response.model,
    });

    return {
      content,
      usage: {
        promptTokens: usage?.prompt_tokens || 0,
        completionTokens: usage?.completion_tokens || 0,
        totalTokens: usage?.total_tokens || 0,
      },
      model: response.model,
    };
  }

  /**
   * Analyze page content and identify elements, structure, and interactions.
   */
  async inspectPage(html: string, objective: string): Promise<string> {
    const response = await this.complete({
      messages: [
        {
          role: 'system',
          content: `You are an expert Playwright test engineer. Analyze the provided HTML and identify:
1. Interactive elements (buttons, links, inputs, forms)
2. Key content areas and their purposes
3. Navigation structure
4. Potential test scenarios
5. Recommended Playwright locator strategies (prefer role-based > data-testid > CSS)

Return a structured analysis in JSON format with: elements[], interactions[], locators[], testScenarios[]`,
        },
        {
          role: 'user',
          content: `Objective: ${objective}\n\nHTML Content:\n${html.substring(0, 15000)}`,
        },
      ],
      responseFormat: 'json',
    });
    return response.content;
  }

  /**
   * Generate Playwright test code from a test plan.
   */
  async generateTestCode(plan: string, seedTest: string): Promise<string> {
    const response = await this.complete({
      messages: [
        {
          role: 'system',
          content: `You are a senior Playwright test automation engineer. Generate production-quality Playwright test code.

Rules:
- Use @playwright/test imports
- Use page object pattern where appropriate
- Prefer role-based locators: getByRole, getByLabel, getByText, getByPlaceholder
- Fall back to getByTestId for custom attributes
- Use web-first assertions (expect with auto-waiting)
- Add meaningful test descriptions
- Include proper setup/teardown
- Handle async operations correctly
- Add data-driven scenarios where applicable

Output ONLY valid TypeScript code, no markdown fences.`,
        },
        {
          role: 'user',
          content: `Test Plan:\n${plan}\n\nSeed Test (use as template/reference):\n${seedTest}`,
        },
      ],
    });
    return response.content;
  }

  /**
   * Heal a failing test by analyzing the error and current page state.
   */
  async healTest(
    testCode: string,
    error: string,
    pageSnapshot: string
  ): Promise<{ fixedCode: string; explanation: string }> {
    const response = await this.complete({
      messages: [
        {
          role: 'system',
          content: `You are a Playwright test healer agent. Analyze the failing test and fix it.

Common failure patterns:
- Stale locators (element moved/renamed) → update locator strategy
- Timing issues → add proper waits or use web-first assertions
- Navigation changes → update flow steps
- Data dependency → adjust test data
- API changes → update request/response expectations

Return JSON: { "fixedCode": "...", "explanation": "..." }
- fixedCode: The complete corrected test file
- explanation: Brief description of what was fixed and why`,
        },
        {
          role: 'user',
          content: `Failing Test Code:\n${testCode}\n\nError:\n${error}\n\nCurrent Page State:\n${pageSnapshot}`,
        },
      ],
      responseFormat: 'json',
    });

    const parsed = JSON.parse(response.content);
    return {
      fixedCode: parsed.fixedCode,
      explanation: parsed.explanation,
    };
  }

  /**
   * Generate a test plan from application exploration results.
   */
  async generateTestPlan(
    appStructure: string,
    requirements?: string
  ): Promise<string> {
    const response = await this.complete({
      messages: [
        {
          role: 'system',
          content: `You are a QA architect creating comprehensive test plans for Playwright automation.

Generate a structured Markdown test plan with:
## Test Suite: [Name]
### Scenario: [Name]
- **Priority:** P0/P1/P2
- **Type:** Smoke/Regression/E2E
- **Steps:**
  1. Step description
  2. Step description
- **Expected Results:**
  - Assertion 1
  - Assertion 2
- **Test Data:** Any required data

Cover: happy paths, edge cases, error scenarios, accessibility checks.`,
        },
        {
          role: 'user',
          content: `Application Structure:\n${appStructure}\n\n${requirements ? `Requirements:\n${requirements}` : 'Generate comprehensive coverage for this application.'}`,
        },
      ],
    });
    return response.content;
  }

  /**
   * Identify errors in test code and suggest fixes.
   */
  async identifyErrors(code: string, context?: string): Promise<string> {
    const response = await this.complete({
      messages: [
        {
          role: 'system',
          content: `You are a code review expert specializing in Playwright tests. Identify:
1. Syntax errors
2. Logic errors
3. Anti-patterns (hard waits, brittle locators, missing assertions)
4. Missing error handling
5. Race conditions
6. Flakiness risks

Return JSON: { "errors": [{ "line": number, "severity": "error"|"warning"|"info", "message": string, "fix": string }] }`,
        },
        {
          role: 'user',
          content: `Code to analyze:\n${code}\n\n${context ? `Context: ${context}` : ''}`,
        },
      ],
      responseFormat: 'json',
    });
    return response.content;
  }
}

// Singleton instance
let aiEngineInstance: AIEngine | null = null;

export function getAIEngine(): AIEngine {
  if (!aiEngineInstance) {
    aiEngineInstance = new AIEngine();
  }
  return aiEngineInstance;
}
