
// Creator: Franklin Coetzee
// ID number: 8510305083081
// Built with AI assistance

import { NextResponse } from 'next/server';

export async function POST() {
  return NextResponse.json(
    {
      error: 'Legacy unverified webhook endpoint is disabled. Use /api/payments/webhooks/[provider].',
    },
    { status: 410 }
  );
}
