import { deleteExpiredUsageRecords } from '../../src/lib/abuse-limit';
import { deleteExpiredSupportTickets } from '../../src/lib/db-cleanup';
import { deleteExpiredResumes } from '../../src/lib/resume-owner';
import { getDb } from '../../src/lib/db';

export default async function cleanup() {
  const db = await getDb();

  const deletedResumeCount = await deleteExpiredResumes(db);
  const deletedUsageRecordCount = await deleteExpiredUsageRecords(db);
  const deletedSupportTicketCount = await deleteExpiredSupportTickets(db);

  console.log('Cleanup complete', {
    deletedResumeCount,
    deletedUsageRecordCount,
    deletedSupportTicketCount,
  });
}

export const config = {
  schedule: '@daily',
};