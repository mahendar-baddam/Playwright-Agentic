import { execSync } from 'child_process';
import { getAIEngine } from '../core/ai-engine';
import { createAgentLogger } from '../core/logger';
import { config } from '../core/config';
import fs from 'fs';
import path from 'path';

const log = createAgentLogger('Healer');

export interface HealerInput {
  /** Specific test file to heal (optional - heals all failing if not provided) */
  testFile?: string;
  /** Maximum number of healing attempts per test */
  maxRetries?: number;
  /** Project name for targeted test execution */
  project?: string;
}

export interface HealingReport {
  totalTests: number;
  failedTests: number;
  healedTests: number;
  unresolvedTests: string[];
  healingActions: HealingAction[];
  duration: number;
}

export interface HealingAction {
  testFile: string;
  testName: string;
  error: string;
  fix: string;
  attempts: number;
  healed: boolean;
}

/**
 * 🎭 Healer Agent - Automatically repairs failing Playwright tests.
 * 
 * The Healer:
 * 1. Runs the test suite to identify failures
 * 2. For each failing test:
 *    a. Analyzes the error message and stack trace
 *    b. Reads the test file
 *    c. Uses AI to diagnose and fix the issue
 *    d. Applies the fix
 *    e. Re-runs the test to verify
 * 3. Repeats until all tests pass or max retries exhausted
 * 4. Generates a healing report
 */
export class HealerAgent {
  private aiEngine = getAIEngine();

  async heal(input: HealerInput = {}): Promise<HealingReport> {
    const startTime = Date.now();
    const maxRetries = input.maxRetries || config.agent.maxHealRetries;
    
    log.info('🎭 Healer Agent started', { action: 'heal', maxRetries });

    const report: HealingReport = {
      totalTests: 0,
      failedTests: 0,
      healedTests: 0,
      unresolvedTests: [],
      healingActions: [],
      duration: 0,
    };

    // Run tests and collect failures
    let failures = await this.runTests(input.testFile, input.project);
    report.totalTests = failures.totalTests;
    report.failedTests = failures.failedTests.length;

    if (failures.failedTests.length === 0) {
      log.info('All tests passing - no healing needed');
      report.duration = Date.now() - startTime;
      return report;
    }

    // Heal each failing test
    for (const failure of failures.failedTests) {
      let healed = false;
      let attempts = 0;

      while (!healed && attempts < maxRetries) {
        attempts++;
        log.info(`Healing attempt ${attempts}/${maxRetries}: ${failure.testName}`, {
          action: 'healAttempt',
          file: failure.testFile,
        });

        try {
          // Read the current test code
          const testCode = fs.readFileSync(failure.testFile, 'utf-8');

          // Use AI to fix the test
          const healResult = await this.aiEngine.healTest(
            testCode,
            failure.error,
            failure.pageSnapshot || ''
          );

          // Apply the fix
          fs.writeFileSync(failure.testFile, healResult.fixedCode, 'utf-8');
          log.info(`Applied fix: ${healResult.explanation}`, { action: 'applyFix' });

          // Re-run the specific test to verify
          const rerunResult = await this.runSingleTest(failure.testFile, failure.testName);
          
          if (rerunResult.passed) {
            healed = true;
            report.healedTests++;
            log.info(`✅ Healed: ${failure.testName}`, { action: 'healed', attempts });
          }

          report.healingActions.push({
            testFile: failure.testFile,
            testName: failure.testName,
            error: failure.error,
            fix: healResult.explanation,
            attempts,
            healed,
          });
        } catch (error) {
          log.error(`Healing attempt failed for ${failure.testName}`, { error, attempts });
        }
      }

      if (!healed) {
        report.unresolvedTests.push(failure.testName);
        log.warn(`❌ Could not heal: ${failure.testName} after ${attempts} attempts`);
      }
    }

    report.duration = Date.now() - startTime;
    
    log.info('🎭 Healer Agent completed', {
      action: 'heal',
      healed: report.healedTests,
      unresolved: report.unresolvedTests.length,
      duration: `${report.duration}ms`,
    });

    // Save healing report
    this.saveReport(report);
    return report;
  }

  /**
   * Run tests and parse failure results.
   */
  private async runTests(
    testFile?: string,
    project?: string
  ): Promise<{ totalTests: number; failedTests: TestFailure[] }> {
    const cmd = this.buildTestCommand(testFile, project);
    
    try {
      const output = execSync(cmd, {
        encoding: 'utf-8',
        cwd: process.cwd(),
        timeout: 120_000,
        env: { ...process.env, FORCE_COLOR: '0' },
      });
      
      return { totalTests: this.countTests(output), failedTests: [] };
    } catch (error: any) {
      const output = error.stdout || error.message || '';
      return {
        totalTests: this.countTests(output),
        failedTests: this.parseFailures(output),
      };
    }
  }

  /**
   * Run a single test to verify healing.
   */
  private async runSingleTest(
    testFile: string,
    testName: string
  ): Promise<{ passed: boolean; output: string }> {
    const cmd = `npx playwright test "${testFile}" -g "${testName}" --reporter=list`;
    
    try {
      const output = execSync(cmd, {
        encoding: 'utf-8',
        cwd: process.cwd(),
        timeout: 60_000,
        env: { ...process.env, FORCE_COLOR: '0' },
      });
      return { passed: true, output };
    } catch (error: any) {
      return { passed: false, output: error.stdout || error.message || '' };
    }
  }

  private buildTestCommand(testFile?: string, project?: string): string {
    let cmd = 'npx playwright test';
    if (testFile) cmd += ` "${testFile}"`;
    if (project) cmd += ` --project=${project}`;
    cmd += ' --reporter=json';
    return cmd;
  }

  private countTests(output: string): number {
    const match = output.match(/(\d+)\s+(?:test|spec)/i);
    return match ? parseInt(match[1]) : 0;
  }

  private parseFailures(output: string): TestFailure[] {
    const failures: TestFailure[] = [];
    
    // Parse JSON reporter output
    try {
      const jsonMatch = output.match(/\{[\s\S]*"suites"[\s\S]*\}/);
      if (jsonMatch) {
        const results = JSON.parse(jsonMatch[0]);
        this.extractFailuresFromJson(results, failures);
        return failures;
      }
    } catch {
      // Fall back to text parsing
    }

    // Text-based parsing fallback
    const failureBlocks = output.split(/\s+\d+\)\s+/);
    for (const block of failureBlocks.slice(1)) {
      const nameMatch = block.match(/^(.+?)(?:\s+›\s+(.+?))?$/m);
      const errorMatch = block.match(/Error:(.+?)(?:\n\s+at|\n\n)/s);
      const fileMatch = block.match(/at\s+.+?\((.+?\.spec\.ts):\d+:\d+\)/);

      if (nameMatch) {
        failures.push({
          testFile: fileMatch?.[1] || '',
          testName: (nameMatch[2] || nameMatch[1]).trim(),
          error: errorMatch?.[1]?.trim() || block.substring(0, 200),
          pageSnapshot: '',
        });
      }
    }

    return failures;
  }

  private extractFailuresFromJson(results: any, failures: TestFailure[]): void {
    if (results.suites) {
      for (const suite of results.suites) {
        this.extractFailuresFromJson(suite, failures);
      }
    }
    if (results.specs) {
      for (const spec of results.specs) {
        for (const test of spec.tests || []) {
          for (const result of test.results || []) {
            if (result.status === 'failed' || result.status === 'timedOut') {
              failures.push({
                testFile: spec.file || '',
                testName: spec.title || '',
                error: result.error?.message || 'Unknown error',
                pageSnapshot: result.attachments?.find((a: any) => a.name === 'trace')?.path || '',
              });
            }
          }
        }
      }
    }
  }

  private saveReport(report: HealingReport): void {
    const reportDir = path.resolve(process.cwd(), 'reports');
    if (!fs.existsSync(reportDir)) {
      fs.mkdirSync(reportDir, { recursive: true });
    }

    const reportPath = path.join(reportDir, `healing-report-${Date.now()}.json`);
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf-8');
    log.info(`Healing report saved: ${reportPath}`);
  }
}

interface TestFailure {
  testFile: string;
  testName: string;
  error: string;
  pageSnapshot: string;
}

export const healerAgent = new HealerAgent();
