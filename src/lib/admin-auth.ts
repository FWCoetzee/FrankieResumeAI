// Creator: Franklin Coetzee
// ID number: 8510305083081
// Email: salazar3593@gmail.com
// Built with AI assistance

import { getAuthenticatedUser } from '@/lib/auth';

function parseAdminAllowlist(): Set<string> {
  const raw = process.env.ADMIN_IDENTITIES || '';
  return new Set(
    raw
      .split(',')
      .map((entry) => entry.trim().toLowerCase())
      .filter(Boolean)
  );
}

export async function isAuthorizedAdminRequest(request: Request): Promise<boolean> {
  const allowlist = parseAdminAllowlist();
  if (allowlist.size === 0) {
    return false;
  }

  const user = await getAuthenticatedUser(request);
  if (!user) {
    return false;
  }

  const uidMatch = Boolean(user.uid && allowlist.has(user.uid.toLowerCase()));
  const emailMatch = Boolean(
    user.email && user.email_verified !== false && allowlist.has(user.email.toLowerCase())
  );

  return uidMatch || emailMatch;
}
