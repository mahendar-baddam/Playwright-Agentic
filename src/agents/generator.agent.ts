import { getAIEngine } from '../core/ai-engine';
import { createAgentLogger } from '../core/logger';
import fs from 'fs';
import path from 'path';

const log = createAgentLogger('Generator');

export interface GeneratorInput {
  /** Path to the test plan markdown file */
  planPath: string;
  /** Path to the seed test file for reference */
  seedTestPath?: string;
  /** Output directory for generated tests */
  outputDir?: string;
  /** Test framework configuration */
  options?: GeneratorOptions;
}

export interface GeneratorOptions {
  /** Use page object model pattern */
  usePageObjects?: boolean;
  /** Include accessibility assertions */
  includeA11y?: boolean;
  /** Include performance assertions */
  includePerformance?: boolean;
  /** Generate data-driven tests */
  datadriven?: boolean;
  /** Custom fixture imports */
  fixtureImport?: string;
}

export interface GeneratedTest {
  fileName: string;
  filePath: string;
  code: string;
  scenario: string;
}

/**
 * 🎭 Generator Agent - Transforms Markdown test plans into executable Playwright tests.
 * 
 * The Generator:
 * 1. Reads the test plan from specs/
 * 2. Parses scenarios and steps
 * 3. Generates Playwright test code using AI
 * 4. Validates generated code structure
 * 5. Saves tests to tests/ directory
 */
export class GeneratorAgent {
  private aiEngine = getAIEngine();

  async generate(input: GeneratorInput): Promise<GeneratedTest[]> {
    log.info('🎭 Generator Agent started', { action: 'generate', plan: input.planPath });

    // Read the test plan
    const planContent = fs.readFileSync(input.planPath, 'utf-8');

    // Read seed test for reference
    let seedTest = this.getDefaultSeedTest();
    if (input.seedTestPath && fs.existsSync(input.seedTestPath)) {
      seedTest = fs.readFileSync(input.seedTestPath, 'utf-8');
    }

    // Parse scenarios from plan
    const scenarios = this.parseScenarios(planContent);
    log.info(`Found ${scenarios.length} scenarios to generate`, { action: 'generate' });

    // Generate tests for each scenario
    const generatedTests: GeneratedTest[] = [];
    const outputDir = input.outputDir || path.resolve(process.cwd(), 'tests/generated');

    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    for (const scenario of scenarios) {
      try {
        const testCode = await this.generateTest(scenario, seedTest, input.options);
        const validatedCode = this.validateAndClean(testCode);
        const fileName = this.generateFileName(scenario.name);
        const filePath = path.join(outputDir, fileName);

        fs.writeFileSync(filePath, validatedCode, 'utf-8');

        generatedTests.push({
          fileName,
          filePath,
          code: validatedCode,
          scenario: scenario.name,
        });

        log.info(`Generated: ${fileName}`, { action: 'generate', scenario: scenario.name });
      } catch (error) {
        log.error(`Failed to generate test for: ${scenario.name}`, { error });
      }
    }

    log.info('🎭 Generator Agent completed', {
      action: 'generate',
      generated: generatedTests.length,
      total: scenarios.length,
    });

    return generatedTests;
  }

  /**
   * Generate a single test file from a scenario description.
   */
  private async generateTest(
    scenario: { name: string; content: string },
    seedTest: string,
    options?: GeneratorOptions
  ): Promise<string> {
    const optionsContext = options
      ? `
Additional Requirements:
${options.usePageObjects ? '- Use Page Object Model pattern' : ''}
${options.includeA11y ? '- Include accessibility checks (axe-core or built-in)' : ''}
${options.includePerformance ? '- Include performance timing assertions' : ''}
${options.datadriven ? '- Use data-driven approach with test.describe/test parametrize' : ''}
${options.fixtureImport ? `- Import fixtures from: ${options.fixtureImport}` : ''}
`.trim()
      : '';

    const planWithOptions = `${scenario.content}\n\n${optionsContext}`;
    return await this.aiEngine.generateTestCode(planWithOptions, seedTest);
  }

  /**
   * Parse individual scenarios from the markdown plan.
   */
  private parseScenarios(planContent: string): Array<{ name: string; content: string }> {
    const scenarios: Array<{ name: string; content: string }> = [];
    
    // Split by scenario headers (### Scenario: or ## Scenario:)
    const parts = planContent.split(/(?=###?\s*Scenario:)/);
    
    for (const part of parts) {
      const nameMatch = part.match(/###?\s*Scenario:\s*(.+)/);
      if (nameMatch) {
        scenarios.push({
          name: nameMatch[1].trim(),
          content: part.trim(),
        });
      }
    }

    // If no explicit scenarios found, treat the whole plan as one scenario
    if (scenarios.length === 0 && planContent.trim().length > 50) {
      const titleMatch = planContent.match(/^#\s+(.+)/m);
      scenarios.push({
        name: titleMatch?.[1] || 'Full Test Suite',
        content: planContent,
      });
    }

    return scenarios;
  }

  /**
   * Validate and clean generated code.
   */
  private validateAndClean(code: string): string {
    // Remove markdown code fences if present
    let cleaned = code.replace(/^```(?:typescript|ts)?\n?/gm, '').replace(/```$/gm, '');
    
    // Ensure proper imports
    if (!cleaned.includes("from '@playwright/test'") && !cleaned.includes("from './fixtures'")) {
      cleaned = `import { test, expect } from '@playwright/test';\n\n${cleaned}`;
    }

    // Ensure file ends with newline
    if (!cleaned.endsWith('\n')) {
      cleaned += '\n';
    }

    return cleaned;
  }

  /**
   * Generate a kebab-case file name from scenario name.
   */
  private generateFileName(scenarioName: string): string {
    const kebab = scenarioName
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .substring(0, 60);
    return `${kebab}.spec.ts`;
  }

  /**
   * Default seed test template.
   */
  private getDefaultSeedTest(): string {
    return `import { test, expect } from '@playwright/test';

test('seed', async ({ page }) => {
  // Navigate to the application
  await page.goto('/');
  
  // Verify the page loads successfully
  await expect(page).toHaveTitle(/.+/);
});
`;
  }
}

export const generatorAgent = new GeneratorAgent();
