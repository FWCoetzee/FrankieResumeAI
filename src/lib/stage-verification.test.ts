// Creator: Franklin Coetzee
// ID number: 8510305083081
// Email: salazar3593@gmail.com
// Built with AI assistance

import assert from 'node:assert/strict';
import test from 'node:test';

import { createTraceId, logStepCheck, withTraceHeader } from './stage-verification';

test('createTraceId generates short non-empty trace identifiers', () => {
  const a = createTraceId();
  const b = createTraceId();
  assert.equal(a.length, 8);
  assert.notEqual(a, b);
});

test('logStepCheck emits stage, result, and allowlisted metadata only', () => {
  const originalInfo = console.info;
  const originalError = console.error;
  const capturedInfo: string[] = [];
  const capturedError: string[] = [];

  console.info = (msg?: unknown) => capturedInfo.push(String(msg));
  console.error = (msg?: unknown) => capturedError.push(String(msg));

  try {
    logStepCheck('payment-create', 'ownership', 'passed', {
      traceId: 'abc12345',
      resumeId: 42,
      provider: 'paypal',
    });
    logStepCheck('admin-overview', 'auth', 'failed', {
      traceId: 'def67890',
      status: 404,
    });
    logStepCheck('resume-save', 'database-commit', 'failed', {
      traceId: 'err50000',
      resumeId: 7,
      status: 500,
    });
  } finally {
    console.info = originalInfo;
    console.error = originalError;
  }

  assert.equal(capturedInfo.length, 2);
  assert.equal(capturedError.length, 1);
  assert.match(capturedInfo[0], /\[Verify:payment-create\] stage=ownership result=passed traceId=abc12345 resumeId=42 provider=paypal/);
  assert.match(capturedInfo[1], /\[Verify:admin-overview\] stage=auth result=guarded traceId=def67890 status=404/);
  assert.match(capturedError[0], /\[Verify:resume-save\] stage=database-commit result=failed traceId=err50000 resumeId=7 status=500/);
});

test('withTraceHeader attaches X-Trace-Id header', () => {
  const headers = withTraceHeader({ 'Content-Type': 'application/pdf' }, 'trace999');
  assert.deepEqual(headers, {
    'Content-Type': 'application/pdf',
    'X-Trace-Id': 'trace999',
  });
});
