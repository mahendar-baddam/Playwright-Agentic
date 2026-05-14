import { Page, Locator } from 'playwright';
import { getAIEngine } from '../core/ai-engine';
import { createAgentLogger } from '../core/logger';
import { config } from '../core/config';

const log = createAgentLogger('SelfHealing');

export interface HealingResult {
  originalLocator: string;
  healedLocator: string;
  strategy: string;
  confidence: number;
  healed: boolean;
}

export interface LocatorHistory {
  selector: string;
  strategy: string;
  lastSeen: Date;
  attributes: Record<string, string>;
}

/**
 * Self-Healing Locator Engine - Automatically repairs broken locators at runtime.
 * 
 * When a locator fails, this engine:
 * 1. Searches for similar elements using multiple strategies
 * 2. Uses AI to identify the most likely replacement
 * 3. Validates the new locator
 * 4. Records the healing for future reference
 */
export class SelfHealingEngine {
  private healingHistory: Map<string, HealingResult[]> = new Map();
  private locatorCache: Map<string, LocatorHistory> = new Map();
  private aiEngine = getAIEngine();

  /**
   * Attempt to heal a broken locator by finding the element through alternative strategies.
   */
  async heal(
    page: Page,
    originalSelector: string,
    context?: { testName?: string; stepDescription?: string }
  ): Promise<HealingResult> {
    if (!config.agent.enableSelfHealing) {
      return {
        originalLocator: originalSelector,
        healedLocator: originalSelector,
        strategy: 'none',
        confidence: 0,
        healed: false,
      };
    }

    log.info(`Attempting to heal locator: ${originalSelector}`, {
      action: 'heal',
      testName: context?.testName,
    });

    // Strategy 1: Try attribute-based fallback
    const attrResult = await this.tryAttributeHealing(page, originalSelector);
    if (attrResult) return this.recordHealing(originalSelector, attrResult);

    // Strategy 2: Try text-based matching
    const textResult = await this.tryTextHealing(page, originalSelector);
    if (textResult) return this.recordHealing(originalSelector, textResult);

    // Strategy 3: Try proximity-based healing
    const proximityResult = await this.tryProximityHealing(page, originalSelector);
    if (proximityResult) return this.recordHealing(originalSelector, proximityResult);

    // Strategy 4: Use AI for intelligent healing
    const aiResult = await this.tryAIHealing(page, originalSelector, context);
    if (aiResult) return this.recordHealing(originalSelector, aiResult);

    log.warn(`Failed to heal locator: ${originalSelector}`, { action: 'heal' });
    return {
      originalLocator: originalSelector,
      healedLocator: originalSelector,
      strategy: 'failed',
      confidence: 0,
      healed: false,
    };
  }

  /**
   * Strategy 1: Try healing using element attributes (id, name, data-testid).
   */
  private async tryAttributeHealing(
    page: Page,
    originalSelector: string
  ): Promise<HealingResult | null> {
    const variations = this.generateSelectorVariations(originalSelector);

    for (const variation of variations) {
      try {
        const locator = page.locator(variation);
        const count = await locator.count();
        if (count === 1 && (await locator.isVisible())) {
          log.info(`Healed via attribute fallback: ${variation}`, { action: 'attributeHeal' });
          return {
            originalLocator: originalSelector,
            healedLocator: variation,
            strategy: 'attribute-fallback',
            confidence: 0.8,
            healed: true,
          };
        }
      } catch {
        continue;
      }
    }
    return null;
  }

  /**
   * Strategy 2: Try healing using visible text content.
   */
  private async tryTextHealing(
    page: Page,
    originalSelector: string
  ): Promise<HealingResult | null> {
    // Extract potential text from selector
    const textMatch = originalSelector.match(/text[=~]"([^"]+)"|:text\("([^"]+)"\)/);
    if (!textMatch) return null;

    const text = textMatch[1] || textMatch[2];
    const textLocator = page.getByText(text, { exact: false });

    try {
      const count = await textLocator.count();
      if (count === 1 && (await textLocator.isVisible())) {
        const healed = `text="${text}"`;
        log.info(`Healed via text matching: ${healed}`, { action: 'textHeal' });
        return {
          originalLocator: originalSelector,
          healedLocator: healed,
          strategy: 'text-matching',
          confidence: 0.75,
          healed: true,
        };
      }
    } catch {
      return null;
    }
    return null;
  }

  /**
   * Strategy 3: Try healing using DOM proximity (siblings, parent elements).
   */
  private async tryProximityHealing(
    page: Page,
    originalSelector: string
  ): Promise<HealingResult | null> {
    try {
      // Try to find element near known landmarks
      const parentSelectors = this.extractParentContext(originalSelector);
      
      for (const parentSel of parentSelectors) {
        const parent = page.locator(parentSel);
        if ((await parent.count()) === 1) {
          // Search within parent context
          const childSelectors = this.generateChildSelectors(originalSelector);
          for (const childSel of childSelectors) {
            const composed = parent.locator(childSel);
            if ((await composed.count()) === 1 && (await composed.isVisible())) {
              const healed = `${parentSel} >> ${childSel}`;
              log.info(`Healed via proximity: ${healed}`, { action: 'proximityHeal' });
              return {
                originalLocator: originalSelector,
                healedLocator: healed,
                strategy: 'proximity',
                confidence: 0.7,
                healed: true,
              };
            }
          }
        }
      }
    } catch {
      return null;
    }
    return null;
  }

  /**
   * Strategy 4: Use AI to intelligently find the element.
   */
  private async tryAIHealing(
    page: Page,
    originalSelector: string,
    context?: { testName?: string; stepDescription?: string }
  ): Promise<HealingResult | null> {
    try {
      const pageContent = await page.content();
      const truncatedContent = pageContent.substring(0, 10000);

      const response = await this.aiEngine.complete({
        messages: [
          {
            role: 'system',
            content: `You are a Playwright locator healing expert. The original selector no longer works.
Analyze the page HTML and find the best replacement locator.
Return JSON: { "selector": "...", "confidence": 0.0-1.0, "reasoning": "..." }
Prefer: getByRole > getByLabel > getByTestId > getByText > CSS selector`,
          },
          {
            role: 'user',
            content: `Original broken selector: ${originalSelector}
Test context: ${context?.stepDescription || context?.testName || 'unknown'}
Page HTML (truncated):\n${truncatedContent}`,
          },
        ],
        responseFormat: 'json',
      });

      const parsed = JSON.parse(response.content);
      if (parsed.selector && parsed.confidence > 0.5) {
        // Validate the AI-suggested selector
        const locator = page.locator(parsed.selector);
        const count = await locator.count();
        if (count === 1) {
          log.info(`Healed via AI: ${parsed.selector} (${parsed.reasoning})`, {
            action: 'aiHeal',
            confidence: parsed.confidence,
          });
          return {
            originalLocator: originalSelector,
            healedLocator: parsed.selector,
            strategy: 'ai-powered',
            confidence: parsed.confidence,
            healed: true,
          };
        }
      }
    } catch (error) {
      log.debug('AI healing failed', { error });
    }
    return null;
  }

  /**
   * Generate selector variations for fallback matching.
   */
  private generateSelectorVariations(selector: string): string[] {
    const variations: string[] = [];

    // Try removing specificity
    const idMatch = selector.match(/#([\w-]+)/);
    if (idMatch) {
      variations.push(`[id="${idMatch[1]}"]`);
      variations.push(`[id*="${idMatch[1]}"]`);
    }

    // Try data-testid variations
    const testIdMatch = selector.match(/\[data-testid="([^"]+)"\]/);
    if (testIdMatch) {
      variations.push(`[data-testid*="${testIdMatch[1]}"]`);
      variations.push(`[data-test-id="${testIdMatch[1]}"]`);
      variations.push(`[data-cy="${testIdMatch[1]}"]`);
    }

    // Try class-based variations
    const classMatch = selector.match(/\.([\w-]+)/);
    if (classMatch) {
      variations.push(`[class*="${classMatch[1]}"]`);
    }

    return variations;
  }

  private extractParentContext(selector: string): string[] {
    const parts = selector.split(/\s*>>\s*|\s+/);
    if (parts.length > 1) {
      return [parts[0]];
    }
    return ['main', '[role="main"]', 'form', '.content'];
  }

  private generateChildSelectors(originalSelector: string): string[] {
    const tag = originalSelector.match(/^(\w+)/)?.[1] || '*';
    return [
      `${tag}:visible`,
      `${tag}:first-of-type`,
      tag,
    ];
  }

  private recordHealing(originalSelector: string, result: HealingResult): HealingResult {
    const history = this.healingHistory.get(originalSelector) || [];
    history.push(result);
    this.healingHistory.set(originalSelector, history);
    return result;
  }

  /**
   * Get healing statistics for reporting.
   */
  getHealingStats(): {
    totalAttempts: number;
    successfulHeals: number;
    failedHeals: number;
    strategies: Record<string, number>;
  } {
    let totalAttempts = 0;
    let successfulHeals = 0;
    const strategies: Record<string, number> = {};

    for (const [, history] of this.healingHistory) {
      for (const result of history) {
        totalAttempts++;
        if (result.healed) {
          successfulHeals++;
          strategies[result.strategy] = (strategies[result.strategy] || 0) + 1;
        }
      }
    }

    return {
      totalAttempts,
      successfulHeals,
      failedHeals: totalAttempts - successfulHeals,
      strategies,
    };
  }
}

export const selfHealingEngine = new SelfHealingEngine();
