
// Creator: Franklin Coetzee
// ID number: 8510305083081
// Email: salazar3593@gmail.com
// Built with AI assistance

import { NextResponse } from 'next/server';
import { cleanupExpiredResumes } from '@/lib/db-cleanup';

/**
 * API Route for triggering the database cleanup of expired resumes.
 * Protected by CLEANUP_SECRET fail-closed check.
 */
export async function GET(request: Request) {
  const expectedSecret = process.env.CLEANUP_SECRET;
  const headerSecret = request.headers.get('x-cleanup-secret');
  const authHeader = request.headers.get('authorization');
  const bearerSecret = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  const providedSecret = headerSecret || bearerSecret;

  if (!expectedSecret || providedSecret !== expectedSecret) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { deletedCount } = await cleanupExpiredResumes();
    return NextResponse.json({ 
      success: true, 
      message: `Cleanup completed successfully. ${deletedCount} expired records removed.`,
      deletedCount 
    });
  } catch (error) {
    console.error('[Cleanup Route] Error triggering cleanup:', error);
    return NextResponse.json({ 
      success: false, 
      error: 'Internal Server Error during cleanup.' 
    }, { status: 500 });
  }
}
