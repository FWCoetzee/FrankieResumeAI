# Deferred Design: X.com Admin Authentication

## 1. Status

X.com sign-in is not part of the initial Neon-only admin authentication path. Neon Managed Auth with Google and GitHub is the initial target. Revisit X.com only after documenting and reviewing a Neon-compatible server-side identity/session design.

## 2. Deferred Requirements

If X.com is reconsidered, any proposed PKCE OAuth 2.0 flow must:

1. Use server-side PKCE, state verification, secure temporary cookies, and immutable X account ID allowlisting.
2. Never create Firebase users, Firebase custom tokens, or Firebase sessions.
3. Establish a server-verified session with an explicitly reviewed Neon-compatible auth design; an X callback alone must not grant admin access.
4. Keep X credentials server-side and exclude provider tokens from logs.
5. Apply the same deny-by-default authorization and audit model as the initial Neon Managed Auth providers.

This design remains unresolved and is not launch-enabled. Do not retain Firebase as a fallback.
