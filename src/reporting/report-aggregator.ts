import fs from 'fs';
import path from 'path';
import { createAgentLogger } from '../core/logger';
import { selfHealingEngine } from '../web/self-healing';

const log = createAgentLogger('ReportAggregator');

export interface AggregatedReport {
  timestamp: string;
  summary: {
    totalTests: number;
    passed: number;
    failed: number;
    skipped: number;
    duration: number;
    passRate: string;
  };
  selfHealing: {
    totalAttempts: number;
    successfulHeals: number;
    failedHeals: number;
    strategies: Record<string, number>;
  };
  environments: string[];
  projects: ProjectResult[];
}

export interface ProjectResult {
  name: string;
  tests: number;
  passed: number;
  failed: number;
  skipped: number;
  duration: number;
}

/**
 * Report Aggregator - Consolidates test results from multiple sources
 * into a unified report with healing statistics.
 */
export class ReportAggregator {
  /**
   * Aggregate results from Playwright JSON reporter output.
   */
  static aggregate(jsonResultsPath: string): AggregatedReport {
    log.info('Aggregating test results', { action: 'aggregate', path: jsonResultsPath });

    let results: any = { suites: [], stats: {} };
    
    if (fs.existsSync(jsonResultsPath)) {
      const raw = fs.readFileSync(jsonResultsPath, 'utf-8');
      results = JSON.parse(raw);
    }

    const stats = results.stats || {};
    const projects: ProjectResult[] = [];

    // Extract per-project results
    if (results.suites) {
      for (const suite of results.suites) {
        const projectName = suite.title || 'default';
        const projectStats = this.countSuiteResults(suite);
        projects.push({
          name: projectName,
          ...projectStats,
        });
      }
    }

    const totalPassed = projects.reduce((sum, p) => sum + p.passed, 0);
    const totalFailed = projects.reduce((sum, p) => sum + p.failed, 0);
    const totalSkipped = projects.reduce((sum, p) => sum + p.skipped, 0);
    const totalTests = projects.reduce((sum, p) => sum + p.tests, 0);
    const totalDuration = stats.duration || projects.reduce((sum, p) => sum + p.duration, 0);

    const healingStats = selfHealingEngine.getHealingStats();

    const report: AggregatedReport = {
      timestamp: new Date().toISOString(),
      summary: {
        totalTests,
        passed: totalPassed,
        failed: totalFailed,
        skipped: totalSkipped,
        duration: totalDuration,
        passRate: totalTests > 0 ? `${((totalPassed / totalTests) * 100).toFixed(1)}%` : '0%',
      },
      selfHealing: healingStats,
      environments: [process.env.TEST_ENV || 'local'],
      projects,
    };

    // Save aggregated report
    const outputDir = path.resolve(process.cwd(), 'reports');
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    const outputPath = path.join(outputDir, 'aggregated-report.json');
    fs.writeFileSync(outputPath, JSON.stringify(report, null, 2), 'utf-8');
    log.info(`Aggregated report saved: ${outputPath}`);

    // Generate console summary
    this.printSummary(report);
    return report;
  }

  private static countSuiteResults(suite: any): {
    tests: number;
    passed: number;
    failed: number;
    skipped: number;
    duration: number;
  } {
    let tests = 0, passed = 0, failed = 0, skipped = 0, duration = 0;

    if (suite.specs) {
      for (const spec of suite.specs) {
        for (const test of spec.tests || []) {
          tests++;
          const lastResult = test.results?.[test.results.length - 1];
          if (lastResult) {
            duration += lastResult.duration || 0;
            switch (lastResult.status) {
              case 'passed': passed++; break;
              case 'failed': case 'timedOut': failed++; break;
              case 'skipped': skipped++; break;
            }
          }
        }
      }
    }

    if (suite.suites) {
      for (const child of suite.suites) {
        const childStats = this.countSuiteResults(child);
        tests += childStats.tests;
        passed += childStats.passed;
        failed += childStats.failed;
        skipped += childStats.skipped;
        duration += childStats.duration;
      }
    }

    return { tests, passed, failed, skipped, duration };
  }

  private static printSummary(report: AggregatedReport): void {
    console.log('\n' + '═'.repeat(60));
    console.log('  🎭 PLAYWRIGHT AGENTIC FRAMEWORK - TEST REPORT');
    console.log('═'.repeat(60));
    console.log(`  Timestamp:    ${report.timestamp}`);
    console.log(`  Environment:  ${report.environments.join(', ')}`);
    console.log('─'.repeat(60));
    console.log(`  Total Tests:  ${report.summary.totalTests}`);
    console.log(`  ✅ Passed:    ${report.summary.passed}`);
    console.log(`  ❌ Failed:    ${report.summary.failed}`);
    console.log(`  ⏭️  Skipped:   ${report.summary.skipped}`);
    console.log(`  Pass Rate:    ${report.summary.passRate}`);
    console.log(`  Duration:     ${(report.summary.duration / 1000).toFixed(1)}s`);
    console.log('─'.repeat(60));
    console.log('  🔧 Self-Healing Stats:');
    console.log(`     Attempts:  ${report.selfHealing.totalAttempts}`);
    console.log(`     Healed:    ${report.selfHealing.successfulHeals}`);
    console.log(`     Failed:    ${report.selfHealing.failedHeals}`);
    console.log('═'.repeat(60) + '\n');
  }
}

// Run as standalone script
if (require.main === module) {
  const jsonPath = path.resolve(process.cwd(), 'reports/json/results.json');
  ReportAggregator.aggregate(jsonPath);
}
