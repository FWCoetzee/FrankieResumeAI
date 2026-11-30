// Creator: Franklin Coetzee
// ID number: 8510305083081
// Email: salazar3593@gmail.com
// Built with AI assistance

import { randomUUID } from 'node:crypto';

export type VerificationFlow =
  | 'resume-create'
  | 'resume-load'
  | 'resume-save'
  | 'ai-generation'
  | 'payment-create'
  | 'payment-webhook'
  | 'payment-status'
  | 'pdf-export'
  | 'support-report'
  | 'admin-overview'
  | 'admin-cleanup'
  | 'admin-support';

export type StepCheckResult = 'passed' | 'failed' | 'skipped';

export interface StepCheckMeta {
  traceId?: string;
  resumeId?: number;
  transactionId?: string;
  provider?: string;
  status?: number | string;
  reason?: string;
  count?: number;
}

export function createTraceId(): string {
  return randomUUID().slice(0, 8);
}

/**
 * Emits a structured, privacy-safe stage verification log between logical steps.
 * Never logs session hashes, tokens, API keys, emails, prompts, or resume payloads.
 */
export function logStepCheck(
  flow: VerificationFlow,
  stage: string,
  result: StepCheckResult,
  meta: StepCheckMeta = {},
): void {
  const isClientGuard =
    result === 'failed' &&
    typeof meta.status === 'number' &&
    meta.status >= 400 &&
    meta.status < 500;
  const loggedResult = isClientGuard ? 'guarded' : result;

  const parts: string[] = [
    `[Verify:${flow}]`,
    `stage=${stage}`,
    `result=${loggedResult}`,
  ];

  if (meta.traceId) parts.push(`traceId=${meta.traceId}`);
  if (typeof meta.resumeId === 'number' && Number.isFinite(meta.resumeId)) {
    parts.push(`resumeId=${meta.resumeId}`);
  }
  if (meta.transactionId) parts.push(`txId=${meta.transactionId}`);
  if (meta.provider) parts.push(`provider=${meta.provider}`);
  if (meta.status !== undefined) parts.push(`status=${meta.status}`);
  if (typeof meta.count === 'number' && Number.isFinite(meta.count)) {
    parts.push(`count=${meta.count}`);
  }
  if (meta.reason) parts.push(`reason=${meta.reason}`);

  const line = parts.join(' ');
  const isServerError =
    result === 'failed' &&
    !isClientGuard &&
    typeof meta.status === 'number' &&
    meta.status >= 500;

  if (isServerError) {
    console.error(line);
  } else {
    console.info(line);
  }
}

export function withTraceHeader(headers: Record<string, string>, traceId: string): Record<string, string> {
  return { ...headers, 'X-Trace-Id': traceId };
}
