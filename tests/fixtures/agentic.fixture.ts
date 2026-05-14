import { test as base, expect, Page, APIRequestContext } from '@playwright/test';
import { selfHealingEngine } from '../../src/web/self-healing';
import { pageInspector } from '../../src/web/page-inspector';
import { APIClient, APIAssertions } from '../../src/api/api-client';
import { apiChain } from '../../src/api/api-chain';

/**
 * Extended Playwright test fixtures with agentic capabilities.
 */
export interface AgenticFixtures {
  /** Self-healing page - automatically heals broken locators */
  healablePage: Page;
  /** Page inspector for AI-powered element discovery */
  inspector: typeof pageInspector;
  /** Enhanced API client with fluent assertions */
  api: APIClient;
  /** Chainable API test builder */
  chain: ReturnType<typeof apiChain>;
}

export const test = base.extend<AgenticFixtures>({
  /**
   * A page wrapper that attempts self-healing on locator failures.
   */
  healablePage: async ({ page }, use) => {
    // Wrap page with proxy for self-healing intercepts
    const handler: ProxyHandler<Page> = {
      get(target, prop, receiver) {
        const original = Reflect.get(target, prop, receiver);
        
        // Intercept locator method to add self-healing
        if (prop === 'locator') {
          return (selector: string, options?: any) => {
            const locator = target.locator(selector, options);
            return new Proxy(locator, {
              get(locTarget, locProp, locReceiver) {
                const locOriginal = Reflect.get(locTarget, locProp, locReceiver);
                
                if (typeof locOriginal === 'function' && ['click', 'fill', 'check', 'type'].includes(String(locProp))) {
                  return async (...args: any[]) => {
                    try {
                      return await (locOriginal as Function).apply(locTarget, args);
                    } catch (error) {
                      // Attempt self-healing
                      const healResult = await selfHealingEngine.heal(target, selector);
                      if (healResult.healed) {
                        const healedLocator = target.locator(healResult.healedLocator);
                        return await (healedLocator as any)[locProp](...args);
                      }
                      throw error;
                    }
                  };
                }
                return locOriginal;
              },
            });
          };
        }
        return original;
      },
    };

    const proxiedPage = new Proxy(page, handler);
    await use(proxiedPage);
  },

  inspector: async ({}, use) => {
    await use(pageInspector);
  },

  api: async ({ request }, use) => {
    const client = new APIClient(request);
    await use(client);
  },

  chain: async ({ request }, use) => {
    const chain = apiChain(request);
    await use(chain);
  },
});

export { expect };
