// Telegram Mini App integration.
// On the first page (index.html, which includes the CDN script), we initialise the
// WebApp and persist context in sessionStorage so inner pages can read it without
// needing the CDN script themselves.

const SESSION_KEY = 'ekab.tg.miniapp.v1';

function applyTelegramTheme(scheme) {
  // Only override if the user hasn't manually set a theme
  if (!localStorage.getItem('ekab.theme.v1')) {
    document.documentElement.dataset.theme = scheme;
  }
}

function persist(twa) {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({
      colorScheme: twa.colorScheme,
      user: twa.initDataUnsafe?.user ?? null,
    }));
  } catch (_) {}
}

function readSession() {
  try { return JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null'); } catch (_) { return null; }
}

export function isTelegramMiniApp() {
  return !!(window.Telegram?.WebApp?.initData || readSession());
}

export function getTelegramUser() {
  if (window.Telegram?.WebApp?.initData) return window.Telegram.WebApp.initDataUnsafe?.user ?? null;
  return readSession()?.user ?? null;
}

// --- Initialisation ---

const twa = window.Telegram?.WebApp;
if (twa?.initData) {
  // We're on a page that loaded the CDN script and we're inside Telegram.
  twa.ready();
  twa.expand();
  persist(twa);
  applyTelegramTheme(twa.colorScheme);
  // Keep theme in sync when Telegram changes it (e.g. user switches Dark Mode).
  twa.onEvent?.('themeChanged', () => applyTelegramTheme(twa.colorScheme));
} else {
  // Check if a previous page in this session already initialised the Mini App.
  const session = readSession();
  if (session) applyTelegramTheme(session.colorScheme);
}
