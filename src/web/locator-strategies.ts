import { Page, Locator } from 'playwright';
import { createAgentLogger } from '../core/logger';

const log = createAgentLogger('LocatorStrategies');

export interface LocatorCandidate {
  strategy: string;
  selector: string;
  confidence: number;
  locator: (page: Page) => Locator;
}

/**
 * Smart Locator Strategies - Generates multiple fallback locators for resilient tests.
 * Implements a priority chain: Role > Label > TestId > Text > CSS > XPath
 */
export class LocatorStrategies {
  /**
   * Generate a ranked list of locator candidates for a given element.
   */
  async generateLocators(
    page: Page,
    elementHandle: Locator
  ): Promise<LocatorCandidate[]> {
    const candidates: LocatorCandidate[] = [];

    try {
      const attrs = await elementHandle.evaluate((el) => ({
        tagName: el.tagName.toLowerCase(),
        id: el.id,
        role: el.getAttribute('role'),
        ariaLabel: el.getAttribute('aria-label'),
        ariaLabelledBy: el.getAttribute('aria-labelledby'),
        text: el.textContent?.trim().substring(0, 100),
        placeholder: el.getAttribute('placeholder'),
        testId: el.getAttribute('data-testid'),
        name: el.getAttribute('name'),
        type: el.getAttribute('type'),
        className: el.className,
        href: el.getAttribute('href'),
        title: el.getAttribute('title'),
      }));

      // Strategy 1: Role-based (highest confidence)
      const implicitRole = this.getImplicitRole(attrs.tagName, attrs.type || undefined);
      const role = attrs.role || implicitRole;
      if (role) {
        const name = attrs.ariaLabel || attrs.text || attrs.title;
        if (name) {
          candidates.push({
            strategy: 'role',
            selector: `role=${role}[name="${name}"]`,
            confidence: 0.95,
            locator: (p) => p.getByRole(role as any, { name }),
          });
        }
      }

      // Strategy 2: Label-based
      if (attrs.ariaLabel) {
        candidates.push({
          strategy: 'label',
          selector: `label="${attrs.ariaLabel}"`,
          confidence: 0.9,
          locator: (p) => p.getByLabel(attrs.ariaLabel!),
        });
      }

      // Strategy 3: Placeholder
      if (attrs.placeholder) {
        candidates.push({
          strategy: 'placeholder',
          selector: `placeholder="${attrs.placeholder}"`,
          confidence: 0.85,
          locator: (p) => p.getByPlaceholder(attrs.placeholder!),
        });
      }

      // Strategy 4: Test ID
      if (attrs.testId) {
        candidates.push({
          strategy: 'testId',
          selector: `data-testid="${attrs.testId}"`,
          confidence: 0.9,
          locator: (p) => p.getByTestId(attrs.testId!),
        });
      }

      // Strategy 5: Text-based
      if (attrs.text && attrs.text.length > 0 && attrs.text.length < 60) {
        candidates.push({
          strategy: 'text',
          selector: `text="${attrs.text}"`,
          confidence: 0.7,
          locator: (p) => p.getByText(attrs.text!, { exact: true }),
        });
      }

      // Strategy 6: CSS with ID
      if (attrs.id) {
        candidates.push({
          strategy: 'css-id',
          selector: `#${attrs.id}`,
          confidence: 0.85,
          locator: (p) => p.locator(`#${attrs.id}`),
        });
      }

      // Strategy 7: CSS with unique attributes
      if (attrs.name) {
        candidates.push({
          strategy: 'css-name',
          selector: `${attrs.tagName}[name="${attrs.name}"]`,
          confidence: 0.75,
          locator: (p) => p.locator(`${attrs.tagName}[name="${attrs.name}"]`),
        });
      }
    } catch (error) {
      log.warn('Failed to generate locators for element', { error });
    }

    // Sort by confidence descending
    return candidates.sort((a, b) => b.confidence - a.confidence);
  }

  /**
   * Get implicit ARIA role for common elements.
   */
  private getImplicitRole(tagName: string, type?: string): string | null {
    const roleMap: Record<string, string> = {
      button: 'button',
      a: 'link',
      input: type === 'checkbox' ? 'checkbox' : type === 'radio' ? 'radio' : 'textbox',
      select: 'combobox',
      textarea: 'textbox',
      h1: 'heading',
      h2: 'heading',
      h3: 'heading',
      nav: 'navigation',
      main: 'main',
      footer: 'contentinfo',
      header: 'banner',
      img: 'img',
      table: 'table',
      ul: 'list',
      ol: 'list',
      li: 'listitem',
    };
    return roleMap[tagName] || null;
  }

  /**
   * Verify a locator works on the current page.
   */
  async verifyLocator(page: Page, candidate: LocatorCandidate): Promise<boolean> {
    try {
      const locator = candidate.locator(page);
      const count = await locator.count();
      return count === 1;
    } catch {
      return false;
    }
  }

  /**
   * Find the best working locator from candidates.
   */
  async findBestLocator(
    page: Page,
    candidates: LocatorCandidate[]
  ): Promise<LocatorCandidate | null> {
    for (const candidate of candidates) {
      const works = await this.verifyLocator(page, candidate);
      if (works) {
        log.info(`Best locator found: ${candidate.strategy} → ${candidate.selector}`);
        return candidate;
      }
    }
    return null;
  }
}

export const locatorStrategies = new LocatorStrategies();
