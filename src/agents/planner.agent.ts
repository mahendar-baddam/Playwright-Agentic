import { Page } from 'playwright';
import { getAIEngine } from '../core/ai-engine';
import { browserManager } from '../core/browser-manager';
import { pageInspector } from '../web/page-inspector';
import { createAgentLogger } from '../core/logger';
import fs from 'fs';
import path from 'path';

const log = createAgentLogger('Planner');

export interface PlannerInput {
  /** URL to explore */
  url: string;
  /** Specific areas or flows to plan for */
  objective?: string;
  /** Product requirements document content */
  prd?: string;
  /** Seed test file path for context */
  seedTestPath?: string;
  /** Output directory for generated specs */
  outputDir?: string;
}

export interface TestPlan {
  name: string;
  description: string;
  scenarios: TestScenario[];
  metadata: {
    url: string;
    generatedAt: string;
    elementsDiscovered: number;
    coverage: string;
  };
}

export interface TestScenario {
  name: string;
  priority: 'P0' | 'P1' | 'P2';
  type: 'smoke' | 'regression' | 'e2e' | 'api';
  steps: string[];
  expectedResults: string[];
  testData?: Record<string, any>;
}

/**
 * 🎭 Planner Agent - Explores the application and produces comprehensive test plans.
 * 
 * The Planner:
 * 1. Navigates to the target URL
 * 2. Inspects the page structure and interactive elements
 * 3. Explores multiple pages/routes if needed
 * 4. Generates a structured Markdown test plan
 * 5. Saves the plan to specs/ directory
 */
export class PlannerAgent {
  private aiEngine = getAIEngine();

  async plan(input: PlannerInput): Promise<TestPlan> {
    log.info('🎭 Planner Agent started', { action: 'plan', url: input.url });

    // Launch browser and navigate
    const session = await browserManager.launch('chromium', 'planner');
    const { page } = session;

    try {
      await page.goto(input.url, { waitUntil: 'networkidle' });

      // Inspect the page
      const analysis = await pageInspector.inspect(page, input.objective);

      // Explore linked pages for broader coverage
      const exploredPages = await this.exploreLinkedPages(page, 3);

      // Read seed test if provided
      let seedTestContent = '';
      if (input.seedTestPath && fs.existsSync(input.seedTestPath)) {
        seedTestContent = fs.readFileSync(input.seedTestPath, 'utf-8');
      }

      // Generate the test plan using AI
      const appContext = `
URL: ${input.url}
Title: ${analysis.title}
Elements Found: ${analysis.elements.length}
Interactive Elements: ${analysis.elements.filter(e => e.isInteractive).length}
Page Structure:
${analysis.structure}

Discovered Pages:
${exploredPages.map(p => `- ${p.url}: ${p.title}`).join('\n')}

Key Interactions:
${analysis.interactions.join('\n')}

Suggested Scenarios from Inspection:
${analysis.testScenarios.join('\n')}
`;

      const planMarkdown = await this.aiEngine.generateTestPlan(
        appContext,
        input.prd || input.objective
      );

      // Parse the plan
      const testPlan: TestPlan = {
        name: this.generatePlanName(input.url, input.objective),
        description: input.objective || `Test plan for ${input.url}`,
        scenarios: this.parseScenariosFromMarkdown(planMarkdown),
        metadata: {
          url: input.url,
          generatedAt: new Date().toISOString(),
          elementsDiscovered: analysis.elements.length,
          coverage: 'comprehensive',
        },
      };

      // Save the plan
      const outputDir = input.outputDir || path.resolve(process.cwd(), 'specs');
      await this.savePlan(testPlan, planMarkdown, outputDir);

      log.info('🎭 Planner Agent completed', {
        action: 'plan',
        scenarios: testPlan.scenarios.length,
      });

      return testPlan;
    } finally {
      await browserManager.close('planner');
    }
  }

  /**
   * Explore linked pages to discover broader application structure.
   */
  private async exploreLinkedPages(
    page: Page,
    maxPages: number
  ): Promise<Array<{ url: string; title: string }>> {
    const explored: Array<{ url: string; title: string }> = [];
    const baseUrl = new URL(page.url()).origin;

    try {
      const links = await page.locator('a[href]').all();
      const uniqueUrls = new Set<string>();

      for (const link of links.slice(0, maxPages * 2)) {
        const href = await link.getAttribute('href');
        if (!href) continue;

        let fullUrl: string;
        try {
          fullUrl = new URL(href, baseUrl).href;
        } catch {
          continue;
        }

        // Only explore same-origin pages
        if (!fullUrl.startsWith(baseUrl) || uniqueUrls.has(fullUrl)) continue;
        uniqueUrls.add(fullUrl);

        if (explored.length >= maxPages) break;

        try {
          await page.goto(fullUrl, { waitUntil: 'domcontentloaded', timeout: 10000 });
          explored.push({ url: fullUrl, title: await page.title() });
        } catch {
          // Skip unreachable pages
        }
      }
    } catch (error) {
      log.warn('Error exploring linked pages', { error });
    }

    return explored;
  }

  private parseScenariosFromMarkdown(markdown: string): TestScenario[] {
    const scenarios: TestScenario[] = [];
    const scenarioBlocks = markdown.split(/### Scenario:/);

    for (const block of scenarioBlocks.slice(1)) {
      const nameMatch = block.match(/^\s*(.+?)$/m);
      const priorityMatch = block.match(/\*\*Priority:\*\*\s*(P[012])/i);
      const typeMatch = block.match(/\*\*Type:\*\*\s*(\w+)/i);
      const stepsMatch = block.match(/\*\*Steps:\*\*([\s\S]*?)(?=\*\*Expected|\*\*Test Data|###|$)/);
      const expectedMatch = block.match(/\*\*Expected Results:\*\*([\s\S]*?)(?=\*\*Test Data|###|$)/);

      const steps = stepsMatch
        ? stepsMatch[1].split('\n').filter(l => l.trim().match(/^\d+\./)).map(l => l.replace(/^\s*\d+\.\s*/, '').trim())
        : [];

      const expectedResults = expectedMatch
        ? expectedMatch[1].split('\n').filter(l => l.trim().startsWith('-')).map(l => l.replace(/^\s*-\s*/, '').trim())
        : [];

      if (nameMatch) {
        scenarios.push({
          name: nameMatch[1].trim(),
          priority: (priorityMatch?.[1] as 'P0' | 'P1' | 'P2') || 'P1',
          type: (typeMatch?.[1]?.toLowerCase() as any) || 'e2e',
          steps,
          expectedResults,
        });
      }
    }

    return scenarios;
  }

  private generatePlanName(url: string, objective?: string): string {
    if (objective) {
      return objective.toLowerCase().replace(/[^a-z0-9]+/g, '-').substring(0, 50);
    }
    const hostname = new URL(url).hostname.replace(/\./g, '-');
    return `${hostname}-test-plan`;
  }

  private async savePlan(plan: TestPlan, markdown: string, outputDir: string): Promise<void> {
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    const fileName = `${plan.name}.md`;
    const filePath = path.join(outputDir, fileName);
    
    const header = `# Test Plan: ${plan.name}
> Generated: ${plan.metadata.generatedAt}
> URL: ${plan.metadata.url}
> Elements Discovered: ${plan.metadata.elementsDiscovered}
> Scenarios: ${plan.scenarios.length}

---

`;
    fs.writeFileSync(filePath, header + markdown, 'utf-8');
    log.info(`Test plan saved: ${filePath}`, { action: 'savePlan' });
  }
}

export const plannerAgent = new PlannerAgent();
