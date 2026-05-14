import { plannerAgent, PlannerInput } from './planner.agent';
import { generatorAgent, GeneratorInput } from './generator.agent';
import { healerAgent, HealerInput, HealingReport } from './healer.agent';
import { createAgentLogger } from '../core/logger';

const log = createAgentLogger('AgentOrchestrator');

export interface OrchestratorInput {
  url: string;
  objective?: string;
  prd?: string;
  seedTestPath?: string;
  autoHeal?: boolean;
  options?: {
    usePageObjects?: boolean;
    includeA11y?: boolean;
    includePerformance?: boolean;
  };
}

export interface OrchestratorResult {
  planPath: string;
  generatedTests: string[];
  healingReport?: HealingReport;
  summary: {
    scenariosPlanned: number;
    testsGenerated: number;
    testsHealed: number;
    duration: number;
  };
}

/**
 * Agent Orchestrator - Coordinates the full Planner → Generator → Healer pipeline.
 * 
 * This is the main entry point for the agentic loop:
 * 1. Plan: Explore app and create test specs
 * 2. Generate: Create Playwright test files from specs
 * 3. Heal: Run tests and fix any failures
 */
export class AgentOrchestrator {
  /**
   * Execute the full agentic pipeline.
   */
  async execute(input: OrchestratorInput): Promise<OrchestratorResult> {
    const startTime = Date.now();
    log.info('🎭 Agent Orchestrator: Starting full pipeline', {
      action: 'execute',
      url: input.url,
    });

    // Phase 1: Plan
    log.info('━━━ Phase 1: Planning ━━━');
    const plan = await plannerAgent.plan({
      url: input.url,
      objective: input.objective,
      prd: input.prd,
      seedTestPath: input.seedTestPath,
    });

    const planPath = `specs/${plan.name}.md`;

    // Phase 2: Generate
    log.info('━━━ Phase 2: Generating Tests ━━━');
    const generated = await generatorAgent.generate({
      planPath: require('path').resolve(process.cwd(), planPath),
      seedTestPath: input.seedTestPath,
      options: input.options,
    });

    const generatedPaths = generated.map(t => t.filePath);

    // Phase 3: Heal (optional)
    let healingReport: HealingReport | undefined;
    if (input.autoHeal !== false) {
      log.info('━━━ Phase 3: Healing ━━━');
      healingReport = await healerAgent.heal({
        maxRetries: 3,
      });
    }

    const result: OrchestratorResult = {
      planPath,
      generatedTests: generatedPaths,
      healingReport,
      summary: {
        scenariosPlanned: plan.scenarios.length,
        testsGenerated: generated.length,
        testsHealed: healingReport?.healedTests || 0,
        duration: Date.now() - startTime,
      },
    };

    log.info('🎭 Agent Orchestrator: Pipeline complete', {
      action: 'complete',
      ...result.summary,
    });

    return result;
  }

  /**
   * Run only the planning phase.
   */
  async planOnly(input: PlannerInput) {
    return plannerAgent.plan(input);
  }

  /**
   * Run only the generation phase.
   */
  async generateOnly(input: GeneratorInput) {
    return generatorAgent.generate(input);
  }

  /**
   * Run only the healing phase.
   */
  async healOnly(input?: HealerInput) {
    return healerAgent.heal(input);
  }
}

export const orchestrator = new AgentOrchestrator();
