import { chromium, firefox, webkit, Browser, BrowserContext, Page } from 'playwright';
import { config } from './config';
import { createAgentLogger } from './logger';

const log = createAgentLogger('BrowserManager');

export type BrowserType = 'chromium' | 'firefox' | 'webkit';

export interface BrowserSession {
  browser: Browser;
  context: BrowserContext;
  page: Page;
}

/**
 * Browser Manager - Handles browser lifecycle for agent operations.
 * Used when agents need to interact with the browser outside of test runner.
 */
export class BrowserManager {
  private sessions: Map<string, BrowserSession> = new Map();

  async launch(
    browserType: BrowserType = 'chromium',
    sessionId?: string
  ): Promise<BrowserSession> {
    const id = sessionId || `session-${Date.now()}`;
    log.info(`Launching ${browserType} browser`, { action: 'launch', sessionId: id });

    const browserLauncher = {
      chromium: chromium,
      firefox: firefox,
      webkit: webkit,
    }[browserType];

    const browser = await browserLauncher.launch({
      headless: config.browser.headless,
    });

    const context = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      ignoreHTTPSErrors: true,
    });

    context.setDefaultTimeout(config.browser.defaultTimeout);
    context.setDefaultNavigationTimeout(config.browser.navigationTimeout);

    const page = await context.newPage();
    const session: BrowserSession = { browser, context, page };
    this.sessions.set(id, session);

    log.info(`Browser session created: ${id}`);
    return session;
  }

  async getPageSnapshot(page: Page): Promise<string> {
    try {
      return await page.content();
    } catch (error) {
      log.warn('Failed to get page snapshot', { error });
      return '';
    }
  }

  async getAccessibilityTree(page: Page): Promise<string> {
    try {
      const snapshot = await page.locator('body').ariaSnapshot();
      return snapshot;
    } catch (error) {
      log.warn('Failed to get accessibility tree', { error });
      return '{}';
    }
  }

  async takeScreenshot(page: Page, name: string): Promise<Buffer> {
    return await page.screenshot({
      fullPage: true,
      path: `reports/screenshots/${name}-${Date.now()}.png`,
    });
  }

  async close(sessionId: string): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (session) {
      await session.browser.close();
      this.sessions.delete(sessionId);
      log.info(`Browser session closed: ${sessionId}`);
    }
  }

  async closeAll(): Promise<void> {
    for (const [id] of this.sessions) {
      await this.close(id);
    }
  }
}

export const browserManager = new BrowserManager();
