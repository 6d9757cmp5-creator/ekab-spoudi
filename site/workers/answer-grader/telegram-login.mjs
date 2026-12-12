// Telegram Login: checks the signature that the Telegram widget sends, so the browser can never claim
// to be somebody else. The signature is an HMAC over the sorted fields, keyed with SHA-256 of the bot token.
// https://core.telegram.org/widgets/login#checking-authorization

/** The widget's fields, sorted and joined, as Telegram signs them. */
export function checkString(data) {
  return Object.keys(data)
    .filter(key => key !== 'hash')
    .sort()
    .map(key => `${key}=${data[key]}`)
    .join('\n');
}

const hex = buffer => [...new Uint8Array(buffer)].map(b => b.toString(16).padStart(2, '0')).join('');

/** True when the payload really comes from Telegram and is recent. maxAgeSeconds guards against replay. */
export async function verifyTelegramLogin(data, botToken, { now = Date.now(), maxAgeSeconds = 300 } = {}) {
  if (!data || typeof data !== 'object' || !botToken) return false;
  if (typeof data.hash !== 'string' || !/^[0-9a-f]{64}$/.test(data.hash)) return false;
  const authDate = Number(data.auth_date);
  if (!Number.isFinite(authDate)) return false;
  const age = now / 1000 - authDate;
  if (age < -60 || age > maxAgeSeconds) return false;
  if (!Number.isFinite(Number(data.id))) return false;

  const secret = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(botToken));
  const key = await crypto.subtle.importKey('raw', secret, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(checkString(data)));

  // Constant-time compare, so a wrong hash tells an attacker nothing about how far it got.
  const expected = hex(signature);
  if (expected.length !== data.hash.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i += 1) diff |= expected.charCodeAt(i) ^ data.hash.charCodeAt(i);
  return diff === 0;
}

/** One stable Appwrite user id per Telegram account. */
export function appwriteUserId(telegramId) {
  return `tg${String(telegramId).replace(/\D/g, '')}`;
}

/** The name shown in the account panel. Telegram gives no email, so we never invent one. */
export function displayName(data) {
  const parts = [data.first_name, data.last_name].filter(part => typeof part === 'string' && part.trim());
  if (parts.length) return parts.join(' ').slice(0, 128);
  if (typeof data.username === 'string' && data.username.trim()) return data.username.trim().slice(0, 128);
  return 'Χρήστης Telegram';
}
