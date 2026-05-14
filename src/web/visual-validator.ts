import { Page, expect } from '@playwright/test';
import { createAgentLogger } from '../core/logger';

const log = createAgentLogger('VisualValidator');

export interface VisualValidationResult {
  passed: boolean;
  differences: VisualDifference[];
  screenshot: Buffer;
}

export interface VisualDifference {
  area: string;
  type: 'missing' | 'added' | 'changed' | 'moved';
  description: string;
}

/**
 * Visual Validator - Screenshot comparison and visual regression testing.
 */
export class VisualValidator {
  /**
   * Take a full page screenshot and compare with baseline.
   */
  async validateFullPage(
    page: Page,
    testName: string,
    options?: {
      threshold?: number;
      maxDiffPixelRatio?: number;
      mask?: string[];
    }
  ): Promise<void> {
    log.info(`Visual validation: ${testName}`, { action: 'validateFullPage' });

    await expect(page).toHaveScreenshot(`${testName}.png`, {
      fullPage: true,
      threshold: options?.threshold ?? 0.2,
      maxDiffPixelRatio: options?.maxDiffPixelRatio ?? 0.01,
      mask: options?.mask?.map(selector => page.locator(selector)) || [],
      animations: 'disabled',
    });
  }

  /**
   * Validate a specific component/element visually.
   */
  async validateComponent(
    page: Page,
    selector: string,
    snapshotName: string,
    options?: { threshold?: number }
  ): Promise<void> {
    log.info(`Component visual validation: ${snapshotName}`, { action: 'validateComponent' });

    const element = page.locator(selector);
    await expect(element).toHaveScreenshot(`${snapshotName}.png`, {
      threshold: options?.threshold ?? 0.2,
      animations: 'disabled',
    });
  }

  /**
   * Check layout consistency (element positions, sizes, visibility).
   */
  async validateLayout(
    page: Page,
    expectations: Array<{
      selector: string;
      visible?: boolean;
      minWidth?: number;
      minHeight?: number;
    }>
  ): Promise<void> {
    log.info('Layout validation', { action: 'validateLayout', count: expectations.length });

    for (const exp of expectations) {
      const locator = page.locator(exp.selector);

      if (exp.visible !== undefined) {
        if (exp.visible) {
          await expect(locator).toBeVisible();
        } else {
          await expect(locator).toBeHidden();
        }
      }

      if (exp.minWidth || exp.minHeight) {
        const box = await locator.boundingBox();
        if (box) {
          if (exp.minWidth && box.width < exp.minWidth) {
            throw new Error(
              `Element ${exp.selector} width ${box.width}px is less than expected ${exp.minWidth}px`
            );
          }
          if (exp.minHeight && box.height < exp.minHeight) {
            throw new Error(
              `Element ${exp.selector} height ${box.height}px is less than expected ${exp.minHeight}px`
            );
          }
        }
      }
    }
  }

  /**
   * Validate responsive design across viewports.
   */
  async validateResponsive(
    page: Page,
    testName: string,
    viewports: Array<{ width: number; height: number; name: string }>
  ): Promise<void> {
    log.info('Responsive validation', { action: 'validateResponsive', viewports: viewports.length });

    for (const viewport of viewports) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.waitForTimeout(500); // Allow reflow
      await expect(page).toHaveScreenshot(`${testName}-${viewport.name}.png`, {
        fullPage: true,
        animations: 'disabled',
      });
    }
  }
}

export const visualValidator = new VisualValidator();
