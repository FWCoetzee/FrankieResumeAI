// Creator: Franklin Coetzee
// ID number: 8510305083081
// Email: salazar3593@gmail.com
// Built with AI assistance

import type { Pool } from 'pg';
import { withTransaction } from '@/lib/db';

/**
 * Deletes resumes and their associated versions that have passed their expiry date
 * or have been marked as deleted.
 */
export async function cleanupExpiredResumes(): Promise<{ deletedCount: number }> {
  try {
    const deletedCount = await withTransaction(async (client) => {
      const result = await client.query(
        `DELETE FROM public.resumes 
         WHERE expires_at < NOW() OR is_deleted = true`
      );
      return result.rowCount ?? 0;
    });

    return { deletedCount };
  } catch (error) {
    console.error('[Cleanup] Failed to delete expired resumes:', error);
    throw error;
  }
}

/**
 * Purges support tickets older than 12 months per the retention specification.
 */
export async function deleteExpiredSupportTickets(
  db: Pick<Pool, 'query'>
): Promise<number> {
  const cutoff = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000);
  const result = await db.query(
    `DELETE FROM public.support_tickets
     WHERE created_at < $1`,
    [cutoff]
  );
  return result.rowCount ?? 0;
}
