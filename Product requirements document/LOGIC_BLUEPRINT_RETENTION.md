# Logic Blueprint: Global Data Retention & Cleanup Cron

## 1. Goal
To maintain platform performance and comply with privacy policies by automatically purging expired data.

## 2. Retention Schedules
| Data Type | Retention | Trigger |
| :--- | :--- | :--- |
| **Anonymous Resumes** | 24 Hours | Last Activity |
| **Payment Logs** | 7 Years | Legal requirement (Financial) |
| **Download Tokens** | 15 Minutes | Generation time |
| **Anti-Abuse Keys** | 31 Days | Creation time |
| **Support Tickets** | 12 Months | Submission time |
| **Admin Audit Logs** | 12 Months | Action time |

## 3. Implementation Logic (The "Sweeper")
Use Neon Postgres expiry timestamps plus a scheduled cleanup job. Neon Postgres is the only application database; do not use Firestore TTL or Firebase for retention.

### Scheduled Cleanup (Primary)
- **Logic:** Run a scheduled, authenticated cleanup task that issues bounded SQL deletes against Neon Postgres.
- **Host:** Netlify Scheduled Function or another explicitly approved scheduler calling the existing protected cleanup endpoint.
- **Schedule:** Once per day (via Netlify Scheduled Functions).
- **Tasks:**
    1.  Delete expired anonymous resumes and associated resume versions while preserving payment records.
    2.  Delete usage records older than their 31-day enforcement period.
    3.  Delete support tickets and admin audit records only after their approved 12-month retention period.
    4.  Expire or revoke unused download-token hashes after 15 minutes.
    5.  Record a minimal cleanup summary in Neon Postgres or protected operational logs.

## 4. Engineering Safety
- **Soft Deletes:** (Optional) For the first 3 months post-launch, "Admin Resumes" will be marked `archived` instead of deleted, to allow for manual recovery during the MVP phase.
- **Batching:** Bound SQL cleanup batches to stay within Netlify execution limits and avoid long-running locks. Never delete financial transaction records as a cascade of resume-content cleanup.
