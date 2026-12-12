/* Telegram Mini App. When the app is opened from inside Telegram, it runs in Telegram's own window:
   there is no browser chrome, the colours come from the user's Telegram theme, and the back button is
   Telegram's. Outside Telegram none of this runs, so the website is untouched. */

/** True only inside Telegram's webview. Telegram sets initData; a plain browser never does. */
export function insideTelegram(tg) {
  return Boolean(tg && typeof tg.initData === 'string' && tg.initData.length > 0);
}

/* Telegram opens the app in its own window and adds tgWebApp* to the URL fragment, but the page only
   becomes a Mini App once Telegram's own script is on it: that script creates window.Telegram.WebApp and
   tells Telegram the app is ready. Without it Telegram shows its loading placeholder for ever. */
export const TELEGRAM_SDK = 'https://telegram.org/js/telegram-web-app.js';

/** True when Telegram itself opened this URL. Telegram always puts tgWebApp* in the fragment. */
export function openedByTelegram(href) {
  const hash = String(href || '').split('#')[1] || '';
  return /(^|[&?])tgWebApp(Data|Platform|Version|ThemeParams)=/.test(hash);
}

/** Adds Telegram's script once and resolves when it has run. Resolves false if it cannot be loaded,
    so a blocked or offline script leaves the plain website working instead of a blank window. */
export function loadTelegramSdk(doc = globalThis.document, src = TELEGRAM_SDK) {
  if (globalThis.Telegram && globalThis.Telegram.WebApp) return Promise.resolve(true);
  const already = doc.querySelector('script[data-telegram-sdk]');
  if (already && already.__ekabLoaded) return already.__ekabLoaded;
  const tag = already || doc.createElement('script');
  const done = new Promise(resolve => {
    tag.addEventListener('load', () => resolve(Boolean(globalThis.Telegram && globalThis.Telegram.WebApp)));
    tag.addEventListener('error', () => resolve(false));
  });
  tag.__ekabLoaded = done;
  if (!already) {
    tag.src = src; tag.async = true; tag.setAttribute('data-telegram-sdk', '');
    (doc.head || doc.documentElement).append(tag);
  }
  return done;
}

/** Telegram's theme colours, as CSS variables the app can use. Unknown or malformed colours are dropped,
    so a bad value from the client can never write arbitrary text into our stylesheet. */
export function themeVariables(theme) {
  const out = {};
  for (const [key, value] of Object.entries(theme || {})) {
    if (!/^[a-z0-9_]+$/.test(key)) continue;
    if (typeof value !== 'string' || !/^#[0-9a-f]{3,8}$/i.test(value)) continue;
    out['--tg-' + key.replace(/_/g, '-')] = value;
  }
  return out;
}

/** Whether Telegram's own back button should show: everywhere except the app's front page. */
export function wantsBackButton(pathname) {
  return !/(^|\/)(index\.html)?$/.test(String(pathname || ''));
}

export function setUpMiniApp(tg = globalThis.Telegram?.WebApp, doc = globalThis.document, loc = globalThis.location) {
  if (!insideTelegram(tg) && !(tg && openedByTelegram(loc && loc.href))) return false;
  try { tg.ready(); } catch { /* an older Telegram client without ready() still works */ }
  try { tg.expand(); } catch { /* not fatal */ }
  doc.documentElement.classList.add('in-telegram');
  for (const [name, value] of Object.entries(themeVariables(tg.themeParams))) {
    doc.documentElement.style.setProperty(name, value);
  }
  if (wantsBackButton(loc.pathname) && tg.BackButton) {
    try { tg.BackButton.show(); tg.BackButton.onClick(() => history.back()); } catch { /* not fatal */ }
  }
  return true;
}
