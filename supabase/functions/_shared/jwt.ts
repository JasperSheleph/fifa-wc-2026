// Minimal HS256 JWT sign/verify using Web Crypto (no external deps).
// We mint a Supabase-compatible token so PostgREST + RLS accept it:
//   { sub: <player uuid>, role: "authenticated", aud: "authenticated", ... }
// signed with the project's JWT secret. auth.uid() then resolves to `sub`.

function b64url(bytes: Uint8Array): string {
  let str = "";
  for (const b of bytes) str += String.fromCharCode(b);
  return btoa(str).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function b64urlJson(obj: unknown): string {
  return b64url(new TextEncoder().encode(JSON.stringify(obj)));
}

function b64urlDecode(s: string): Uint8Array {
  const pad = s.length % 4 ? "=".repeat(4 - (s.length % 4)) : "";
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/") + pad;
  const bin = atob(b64);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

async function hmacKey(secret: string): Promise<CryptoKey> {
  return await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

export interface PlayerClaims {
  sub: string;
  name: string;
  is_admin: boolean;
}

export async function signToken(
  claims: PlayerClaims,
  secret: string,
  ttlSeconds = 60 * 60 * 24 * 30, // 30 days — tournament-length sessions
): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: "HS256", typ: "JWT" };
  const payload = {
    sub: claims.sub,
    role: "authenticated",
    aud: "authenticated",
    name: claims.name,
    is_admin: claims.is_admin,
    iat: now,
    exp: now + ttlSeconds,
  };
  const head = b64urlJson(header);
  const body = b64urlJson(payload);
  const data = new TextEncoder().encode(`${head}.${body}`);
  const key = await hmacKey(secret);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, data));
  return `${head}.${body}.${b64url(sig)}`;
}

// Verify signature + expiry; returns the decoded payload or null.
export async function verifyToken(
  token: string,
  secret: string,
): Promise<Record<string, unknown> | null> {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [head, body, sig] = parts;
  const key = await hmacKey(secret);
  const ok = await crypto.subtle.verify(
    "HMAC",
    key,
    b64urlDecode(sig),
    new TextEncoder().encode(`${head}.${body}`),
  );
  if (!ok) return null;
  const payload = JSON.parse(new TextDecoder().decode(b64urlDecode(body)));
  if (typeof payload.exp === "number" && payload.exp < Math.floor(Date.now() / 1000)) {
    return null;
  }
  return payload;
}
