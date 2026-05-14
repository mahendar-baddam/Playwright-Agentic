#!/usr/bin/env ts-node

import { orchestrator } from '../agents/orchestrator';
import { plannerAgent } from '../agents/planner.agent';
import { generatorAgent } from '../agents/generator.agent';
import { healerAgent } from '../agents/healer.agent';
import { createAgentLogger } from '../core/logger';
import path from 'path';

const log = createAgentLogger('CLI');

const COMMANDS = {
  plan: 'Explore app and generate test plan',
  generate: 'Generate tests from a test plan',
  heal: 'Run tests and auto-fix failures',
  run: 'Execute full pipeline: Plan → Generate → Heal',
};

async function main() {
  const args = process.argv.slice(2);
  const command = args[0];

  if (!command || command === '--help' || command === '-h') {
    printUsage();
    process.exit(0);
  }

  try {
    switch (command) {
      case 'plan': {
        const url = args[1] || process.env.BASE_URL || 'https://demo.playwright.dev/todomvc';
        const objective = args[2];
        
        log.info(`Planning tests for: ${url}`);
        const plan = await plannerAgent.plan({
          url,
          objective,
          seedTestPath: path.resolve(process.cwd(), 'tests/web/seed.spec.ts'),
        });
        
        console.log(`\n✅ Test plan generated: ${plan.name}`);
        console.log(`   Scenarios: ${plan.scenarios.length}`);
        console.log(`   Saved to: specs/${plan.name}.md`);
        break;
      }

      case 'generate': {
        const planPath = args[1];
        if (!planPath) {
          console.error('Usage: agent:generate <plan-path>');
          process.exit(1);
        }
        
        log.info(`Generating tests from: ${planPath}`);
        const tests = await generatorAgent.generate({
          planPath: path.resolve(process.cwd(), planPath),
          seedTestPath: path.resolve(process.cwd(), 'tests/web/seed.spec.ts'),
        });
        
        console.log(`\n✅ Tests generated: ${tests.length}`);
        tests.forEach(t => console.log(`   → ${t.fileName}`));
        break;
      }

      case 'heal': {
        const testFile = args[1];
        
        log.info('Starting healer agent');
        const report = await healerAgent.heal({
          testFile: testFile ? path.resolve(process.cwd(), testFile) : undefined,
        });
        
        console.log(`\n✅ Healing complete:`);
        console.log(`   Total tests: ${report.totalTests}`);
        console.log(`   Failed: ${report.failedTests}`);
        console.log(`   Healed: ${report.healedTests}`);
        console.log(`   Unresolved: ${report.unresolvedTests.length}`);
        if (report.unresolvedTests.length > 0) {
          console.log(`   ❌ Unresolved: ${report.unresolvedTests.join(', ')}`);
        }
        break;
      }

      case 'run': {
        const url = args[1] || process.env.BASE_URL || 'https://demo.playwright.dev/todomvc';
        const objective = args[2];
        
        log.info(`Running full agentic pipeline for: ${url}`);
        const result = await orchestrator.execute({
          url,
          objective,
          autoHeal: true,
        });
        
        console.log(`\n✅ Pipeline complete:`);
        console.log(`   Plan: ${result.planPath}`);
        console.log(`   Scenarios: ${result.summary.scenariosPlanned}`);
        console.log(`   Tests generated: ${result.summary.testsGenerated}`);
        console.log(`   Tests healed: ${result.summary.testsHealed}`);
        console.log(`   Duration: ${(result.summary.duration / 1000).toFixed(1)}s`);
        break;
      }

      default:
        console.error(`Unknown command: ${command}`);
        printUsage();
        process.exit(1);
    }
  } catch (error) {
    log.error('CLI error', { error });
    console.error(`\n❌ Error: ${(error as Error).message}`);
    process.exit(1);
  }
}

function printUsage() {
  console.log(`
🎭 Playwright Agentic Framework CLI
====================================

Usage: npm run agent:<command> [options]

Commands:
  plan [url] [objective]    ${COMMANDS.plan}
  generate <plan-path>      ${COMMANDS.generate}
  heal [test-file]          ${COMMANDS.heal}
  run [url] [objective]     ${COMMANDS.run}

Examples:
  npm run agent:plan -- https://example.com "Test checkout flow"
  npm run agent:generate -- specs/web/checkout.md
  npm run agent:heal
  npm run agent:heal -- tests/web/checkout.spec.ts
  npm run agent:run -- https://example.com
`);
}

main();
