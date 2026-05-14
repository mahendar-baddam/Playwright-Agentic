import { createAgentLogger } from '../core/logger';

const log = createAgentLogger('Retry');

export interface RetryOptions {
  maxAttempts: number;
  delayMs: number;
  backoff?: 'linear' | 'exponential';
  onRetry?: (attempt: number, error: Error) => void;
}

/**
 * Smart retry utility with configurable backoff strategies.
 */
export async function retry<T>(
  fn: () => Promise<T>,
  options: RetryOptions
): Promise<T> {
  const { maxAttempts, delayMs, backoff = 'exponential', onRetry } = options;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      if (attempt === maxAttempts) {
        log.error(`All ${maxAttempts} retry attempts exhausted`, { error });
        throw error;
      }

      const delay = backoff === 'exponential'
        ? delayMs * Math.pow(2, attempt - 1)
        : delayMs * attempt;

      log.warn(`Attempt ${attempt}/${maxAttempts} failed, retrying in ${delay}ms`, {
        action: 'retry',
        attempt,
        error: (error as Error).message,
      });

      if (onRetry) onRetry(attempt, error as Error);
      await sleep(delay);
    }
  }

  throw new Error('Retry logic error: should not reach here');
}

/**
 * Wait for a condition to become true with polling.
 */
export async function waitForCondition(
  condition: () => Promise<boolean>,
  options: { timeoutMs: number; pollIntervalMs?: number; message?: string }
): Promise<void> {
  const { timeoutMs, pollIntervalMs = 500, message = 'Condition not met' } = options;
  const startTime = Date.now();

  while (Date.now() - startTime < timeoutMs) {
    if (await condition()) return;
    await sleep(pollIntervalMs);
  }

  throw new Error(`Timeout after ${timeoutMs}ms: ${message}`);
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}
