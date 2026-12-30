const TOKEN_RANGE = 90_000_000;
const TOKEN_MIN = 10_000_000;

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary);
}

function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export function genereerReiscode(): string {
  const max = Math.floor(0x1_0000_0000 / TOKEN_RANGE) * TOKEN_RANGE;
  const buffer = new Uint32Array(1);
  for (let poging = 0; poging < 100; poging += 1) {
    crypto.getRandomValues(buffer);
    if (buffer[0] < max) return String(TOKEN_MIN + (buffer[0] % TOKEN_RANGE));
  }
  throw new Error('Kon geen reiscode genereren.');
}

export function isGeldigeReiscode(token: unknown): token is string {
  return typeof token === 'string' && /^\d{8}$/.test(token);
}

export async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return bytesToHex(new Uint8Array(digest));
}

async function getTokenKey(): Promise<CryptoKey> {
  const rawSecret = (process.env.TOKEN_ENC_KEY || '').trim();
  if (!rawSecret && process.env.NODE_ENV === 'production') {
    throw new Error('TOKEN_ENC_KEY ontbreekt in productie.');
  }
  const secretBytes = new TextEncoder().encode(rawSecret || 'roadxplorer-dev-only-token-key');
  const digest = await crypto.subtle.digest('SHA-256', secretBytes);
  return crypto.subtle.importKey('raw', digest, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

export async function encryptToken(token: string): Promise<string> {
  try {
    const key = await getTokenKey();
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const encrypted = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: iv as unknown as BufferSource },
      key,
      new TextEncoder().encode(token) as unknown as BufferSource
    );
    return `v1:${bytesToBase64(iv)}:${bytesToBase64(new Uint8Array(encrypted))}`;
  } catch {
    return '';
  }
}

export async function decryptToken(tokenEnc: string): Promise<string | null> {
  try {
    if (!tokenEnc || !tokenEnc.startsWith('v1:')) return null;
    const [, ivB64, dataB64] = tokenEnc.split(':');
    if (!ivB64 || !dataB64) return null;
    const key = await getTokenKey();
    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: base64ToBytes(ivB64) as unknown as BufferSource },
      key,
      base64ToBytes(dataB64) as unknown as BufferSource
    );
    return new TextDecoder().decode(decrypted);
  } catch {
    return null;
  }
}

export function normaliseerTokenEncKolom(value: string | null | undefined): string {
  return value || '';
}

export { bytesToHex, hexToBytes };
