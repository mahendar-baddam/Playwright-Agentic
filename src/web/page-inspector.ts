import { Page, Locator } from 'playwright';
import { getAIEngine } from '../core/ai-engine';
import { createAgentLogger } from '../core/logger';

const log = createAgentLogger('PageInspector');

export interface PageElement {
  tag: string;
  role?: string;
  text?: string;
  attributes: Record<string, string>;
  locatorStrategy: string;
  locator: string;
  isInteractive: boolean;
  boundingBox?: { x: number; y: number; width: number; height: number };
}

export interface PageAnalysis {
  url: string;
  title: string;
  elements: PageElement[];
  interactions: string[];
  locators: Record<string, string>;
  testScenarios: string[];
  structure: string;
}

/**
 * Page Inspector - AI-powered page analysis and element discovery.
 * Inspects the DOM, identifies interactive elements, and recommends locator strategies.
 */
export class PageInspector {
  private aiEngine = getAIEngine();

  /**
   * Perform a full AI-powered inspection of the current page.
   */
  async inspect(page: Page, objective?: string): Promise<PageAnalysis> {
    log.info('Starting page inspection', { action: 'inspect', url: page.url() });

    const [title, html, interactiveElements] = await Promise.all([
      page.title(),
      page.content(),
      this.discoverInteractiveElements(page),
    ]);

    const aiAnalysis = await this.aiEngine.inspectPage(
      html,
      objective || 'Identify all testable elements and interactions'
    );

    let parsedAnalysis: any;
    try {
      parsedAnalysis = JSON.parse(aiAnalysis);
    } catch {
      parsedAnalysis = { elements: [], interactions: [], locators: {}, testScenarios: [] };
    }

    const analysis: PageAnalysis = {
      url: page.url(),
      title,
      elements: interactiveElements,
      interactions: parsedAnalysis.interactions || [],
      locators: parsedAnalysis.locators || {},
      testScenarios: parsedAnalysis.testScenarios || [],
      structure: await this.getPageStructure(page),
    };

    log.info('Page inspection complete', {
      action: 'inspect',
      elementCount: analysis.elements.length,
      scenarioCount: analysis.testScenarios.length,
    });

    return analysis;
  }

  /**
   * Discover all interactive elements on the page using Playwright's built-in methods.
   */
  async discoverInteractiveElements(page: Page): Promise<PageElement[]> {
    const elements: PageElement[] = [];

    const interactiveSelectors = [
      'button', 'a[href]', 'input', 'select', 'textarea',
      '[role="button"]', '[role="link"]', '[role="tab"]',
      '[role="menuitem"]', '[role="checkbox"]', '[role="radio"]',
      '[onclick]', '[tabindex]',
    ];

    for (const selector of interactiveSelectors) {
      const locators = page.locator(selector);
      const count = await locators.count();

      for (let i = 0; i < Math.min(count, 50); i++) {
        try {
          const el = locators.nth(i);
          const isVisible = await el.isVisible().catch(() => false);
          if (!isVisible) continue;

          const tagName = await el.evaluate(e => e.tagName.toLowerCase());
          const role = await el.getAttribute('role');
          const text = await el.textContent().catch(() => '');
          const id = await el.getAttribute('id');
          const testId = await el.getAttribute('data-testid');
          const ariaLabel = await el.getAttribute('aria-label');
          const placeholder = await el.getAttribute('placeholder');
          const type = await el.getAttribute('type');
          const name = await el.getAttribute('name');
          const box = await el.boundingBox().catch(() => null);

          const locatorStrategy = this.determineLocatorStrategy({
            role: role || undefined,
            text: text?.trim() || undefined,
            ariaLabel: ariaLabel || undefined,
            testId: testId || undefined,
            placeholder: placeholder || undefined,
            id: id || undefined,
            tagName,
            type: type || undefined,
            name: name || undefined,
          });

          elements.push({
            tag: tagName,
            role: role || undefined,
            text: text?.trim().substring(0, 100) || undefined,
            attributes: {
              ...(id && { id }),
              ...(testId && { 'data-testid': testId }),
              ...(ariaLabel && { 'aria-label': ariaLabel }),
              ...(placeholder && { placeholder }),
              ...(type && { type }),
              ...(name && { name }),
            },
            locatorStrategy: locatorStrategy.strategy,
            locator: locatorStrategy.locator,
            isInteractive: true,
            ...(box && { boundingBox: box }),
          });
        } catch {
          // Element may have become stale; skip
        }
      }
    }

    return elements;
  }

  /**
   * Determine the best Playwright locator strategy for an element.
   * Priority: role > label > placeholder > testId > text > CSS
   */
  private determineLocatorStrategy(attrs: {
    role?: string;
    text?: string;
    ariaLabel?: string;
    testId?: string;
    placeholder?: string;
    id?: string;
    tagName: string;
    type?: string;
    name?: string;
  }): { strategy: string; locator: string } {
    // Role-based (preferred)
    if (attrs.role && attrs.ariaLabel) {
      return {
        strategy: 'getByRole',
        locator: `getByRole('${attrs.role}', { name: '${attrs.ariaLabel}' })`,
      };
    }

    if (attrs.tagName === 'button' && attrs.text) {
      return {
        strategy: 'getByRole',
        locator: `getByRole('button', { name: '${attrs.text}' })`,
      };
    }

    if (attrs.tagName === 'a' && attrs.text) {
      return {
        strategy: 'getByRole',
        locator: `getByRole('link', { name: '${attrs.text}' })`,
      };
    }

    if (attrs.tagName === 'input' && attrs.type === 'checkbox') {
      return {
        strategy: 'getByRole',
        locator: `getByRole('checkbox', { name: '${attrs.ariaLabel || attrs.name || ''}' })`,
      };
    }

    // Label-based
    if (attrs.ariaLabel) {
      return {
        strategy: 'getByLabel',
        locator: `getByLabel('${attrs.ariaLabel}')`,
      };
    }

    // Placeholder-based
    if (attrs.placeholder) {
      return {
        strategy: 'getByPlaceholder',
        locator: `getByPlaceholder('${attrs.placeholder}')`,
      };
    }

    // Test ID
    if (attrs.testId) {
      return {
        strategy: 'getByTestId',
        locator: `getByTestId('${attrs.testId}')`,
      };
    }

    // Text-based
    if (attrs.text && attrs.text.length < 50) {
      return {
        strategy: 'getByText',
        locator: `getByText('${attrs.text}')`,
      };
    }

    // CSS fallback
    if (attrs.id) {
      return { strategy: 'css', locator: `locator('#${attrs.id}')` };
    }

    return {
      strategy: 'css',
      locator: `locator('${attrs.tagName}${attrs.name ? `[name="${attrs.name}"]` : ''}')`,
    };
  }

  /**
   * Get a simplified page structure for AI consumption.
   */
  private async getPageStructure(page: Page): Promise<string> {
    /* eslint-disable @typescript-eslint/no-explicit-any */
    return await page.evaluate(`
      (function() {
        function getStructure(el, depth) {
          if (depth > 4) return '';
          var indent = '  '.repeat(depth);
          var tag = el.tagName.toLowerCase();
          var id = el.id ? '#' + el.id : '';
          var role = el.getAttribute('role') ? '[role=' + el.getAttribute('role') + ']' : '';
          var classes = el.className && typeof el.className === 'string'
            ? '.' + el.className.split(' ').slice(0, 2).join('.')
            : '';
          var line = indent + '<' + tag + id + role + classes + '>';
          var children = Array.from(el.children);
          if (children.length > 0) {
            var childStructures = children
              .slice(0, 10)
              .map(function(child) { return getStructure(child, depth + 1); })
              .filter(function(s) { return s.length > 0; });
            if (childStructures.length > 0) {
              line += '\\n' + childStructures.join('\\n');
            }
          }
          return line;
        }
        return getStructure(document.body, 0);
      })()
    `);
  }

  /**
   * Find the best locator for a given element description using AI.
   */
  async findElement(page: Page, description: string): Promise<Locator | null> {
    log.info('AI-powered element finding', { action: 'findElement', description });

    const elements = await this.discoverInteractiveElements(page);
    const elementList = elements
      .map((e, i) => `${i}. ${e.tag} | ${e.text || ''} | ${e.locator}`)
      .join('\n');

    const aiResponse = await this.aiEngine.complete({
      messages: [
        {
          role: 'system',
          content: 'Given a list of page elements and a description, return the index of the best matching element. Return ONLY the number.',
        },
        {
          role: 'user',
          content: `Description: "${description}"\n\nElements:\n${elementList}`,
        },
      ],
    });

    const index = parseInt(aiResponse.content.trim());
    if (!isNaN(index) && index >= 0 && index < elements.length) {
      const match = elements[index];
      log.info(`Found element: ${match.locator}`, { action: 'findElement' });
      return page.locator(match.locator.replace(/^(getByRole|getByText|getByLabel|getByPlaceholder|getByTestId|locator)\(/, '').slice(0, -1));
    }

    log.warn('No matching element found', { action: 'findElement', description });
    return null;
  }
}

export const pageInspector = new PageInspector();
