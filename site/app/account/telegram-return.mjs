// Telegram sends the signed login back in the address fragment as #tgAuthResult=<base64url JSON>.
// Only the shape is checked here; the signature itself is checked by the Worker, which holds the bot token.

/** Reads and decodes #tgAuthResult. Returns null when the fragment is missing or not usable. */
export function readTelegramResult(href) {
  let fragment;
  try { fragment = new URL(href).hash.replace(/^#/, ''); } catch { return null; }
  const found = new URLSearchParams(fragment).get('tgAuthResult');
  if (!found || found.length > 8192) return null;
  let json;
  try {
    const padded = found.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(found.length / 4) * 4, '=');
    json = decodeURIComponent(escape(atob(padded)));
  } catch { return null; }
  let data;
  try { data = JSON.parse(json); } catch { return null; }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  if (!Number.isFinite(Number(data.id)) || typeof data.hash !== 'string') return null;
  return data;
}

/** Scrubs the fragment, asks the Worker to check the signature, then opens the session.
 *  Someone may already be signed in here with Google or an older Telegram session. Asking to continue with
 *  Telegram means this account from now on, so the old session is closed and the new one opened in its place. */
export async function finishTelegramReturn({ href, clearAddress, exchange, createSession, closeSession, getUser }) {
  const data = readTelegramResult(href);
  const url = new URL(href);
  url.hash = '';
  url.search = '';
  clearAddress(url.href); // Scrub before any network request or redirect.
  if (!data) throw new Error('invalid-telegram-return');
  const { userId, secret } = await exchange(data);
  if (!userId || !secret) throw new Error('invalid-telegram-return');
  try {
    await createSession({ userId, secret });
  } catch (error) {
    if (error?.type !== 'user_session_already_exists') throw error;
    await closeSession();
    await createSession({ userId, secret });
  }
  const user = await getUser();
  if (!user || user.$id !== userId) throw new Error('session-not-confirmed');
  return user;
}
