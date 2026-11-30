const ANONYMOUS_SESSION_STORAGE_KEY = '__gr_anon_session_id';
const ANONYMOUS_SESSION_HEADER_NAME = 'x-anonymous-session-id';
const UUID_V4_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

let inMemorySessionId: string | null = null;

function generateUuidV4(): string {
  if (typeof globalThis.crypto !== 'undefined' && 'randomUUID' in globalThis.crypto) {
    return globalThis.crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const rand = (Math.random() * 16) | 0;
    const val = ch === 'x' ? rand : (rand & 0x3) | 0x8;
    return val.toString(16);
  });
}

function getOrCreateClientSessionId(): string | null {
  if (typeof window === 'undefined') {
    return null;
  }

  if (inMemorySessionId && UUID_V4_PATTERN.test(inMemorySessionId)) {
    return inMemorySessionId;
  }

  try {
    const stored = window.localStorage.getItem(ANONYMOUS_SESSION_STORAGE_KEY);
    if (stored && UUID_V4_PATTERN.test(stored)) {
      inMemorySessionId = stored;
      return stored;
    }
  } catch {
    // Ignore storage access errors in restricted iframe environments
  }

  const created = generateUuidV4();
  inMemorySessionId = created;
  try {
    window.localStorage.setItem(ANONYMOUS_SESSION_STORAGE_KEY, created);
  } catch {
    // Ignore storage access errors
  }
  return created;
}

function persistClientSessionId(sessionId: string): void {
  if (!UUID_V4_PATTERN.test(sessionId)) {
    return;
  }
  inMemorySessionId = sessionId;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(ANONYMOUS_SESSION_STORAGE_KEY, sessionId);
    } catch {
      // Ignore storage access errors
    }
  }
}

export async function authFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers ?? {});

  if (!(headers.has('Content-Type')) && init.body && typeof init.body === 'string') {
    headers.set('Content-Type', 'application/json');
  }

  if (!headers.has(ANONYMOUS_SESSION_HEADER_NAME)) {
    const sessionId = getOrCreateClientSessionId();
    if (sessionId) {
      headers.set(ANONYMOUS_SESSION_HEADER_NAME, sessionId);
    }
  }

  const response = await fetch(input, {
    ...init,
    headers,
    credentials: 'include',
  });

  const serverSessionId = response.headers.get(ANONYMOUS_SESSION_HEADER_NAME);
  if (serverSessionId && UUID_V4_PATTERN.test(serverSessionId)) {
    persistClientSessionId(serverSessionId);
  }

  return response;
}
