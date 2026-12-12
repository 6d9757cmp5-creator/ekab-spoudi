import test from 'node:test';
import assert from 'node:assert/strict';
import { insideTelegram, themeVariables, wantsBackButton, setUpMiniApp, openedByTelegram, loadTelegramSdk } from './telegram-miniapp.mjs';

test('only a real Telegram window counts as inside Telegram', () => {
  assert.equal(insideTelegram({ initData: 'query_id=1' }), true);
  assert.equal(insideTelegram({ initData: '' }), false, 'an empty initData is a plain browser');
  assert.equal(insideTelegram({}), false);
  assert.equal(insideTelegram(undefined), false);
});

test('only real colours become CSS variables, so a bad value cannot reach the stylesheet', () => {
  assert.deepEqual(themeVariables({ bg_color: '#ffffff', text_color: '#111' }),
    { '--tg-bg-color': '#ffffff', '--tg-text-color': '#111' });
  assert.deepEqual(themeVariables({ bg_color: 'red; } body{display:none' }), {}, 'anything not a hex colour is dropped');
  assert.deepEqual(themeVariables({ 'bad key': '#fff' }), {}, 'a strange name is dropped');
  assert.deepEqual(themeVariables(null), {});
});

test("Telegram's back button shows everywhere but the front page", () => {
  assert.equal(wantsBackButton('/ekab-spoudi/'), false);
  assert.equal(wantsBackButton('/ekab-spoudi/index.html'), false);
  assert.equal(wantsBackButton('/ekab-spoudi/practice.html'), true);
});

test('outside Telegram the app is left completely alone', () => {
  let touched = false;
  const doc = { documentElement: { classList: { add: () => { touched = true; } }, style: { setProperty: () => { touched = true; } } } };
  assert.equal(setUpMiniApp({ initData: '' }, doc, { pathname: '/x.html' }), false);
  assert.equal(touched, false);
});

test('inside Telegram the window is made ready and themed', () => {
  const calls = [];
  const classes = [], props = {};
  const tg = {
    initData: 'query_id=1', themeParams: { bg_color: '#0f1b2d' },
    ready: () => calls.push('ready'), expand: () => calls.push('expand'),
    BackButton: { show: () => calls.push('back'), onClick: () => {} },
  };
  const doc = { documentElement: { classList: { add: c => classes.push(c) }, style: { setProperty: (k, v) => { props[k] = v; } } } };
  assert.equal(setUpMiniApp(tg, doc, { pathname: '/ekab-spoudi/practice.html' }), true);
  assert.deepEqual(calls, ['ready', 'expand', 'back']);
  assert.deepEqual(classes, ['in-telegram']);
  assert.deepEqual(props, { '--tg-bg-color': '#0f1b2d' });
});

test('an older Telegram client missing ready or expand does not break the app', () => {
  const doc = { documentElement: { classList: { add: () => {} }, style: { setProperty: () => {} } } };
  assert.equal(setUpMiniApp({ initData: 'x', themeParams: {} }, doc, { pathname: '/index.html' }), true);
});

test('a URL Telegram opened is recognised, an ordinary one is not', () => {
  assert.equal(openedByTelegram('https://x/app.html#tgWebAppData=abc&tgWebAppVersion=7.0'), true);
  assert.equal(openedByTelegram('https://x/app.html#tgWebAppPlatform=weba'), true);
  assert.equal(openedByTelegram('https://x/app.html#lesson-3'), false);
  assert.equal(openedByTelegram('https://x/app.html?tgWebAppData=abc'), false, 'a query string is not the fragment');
  assert.equal(openedByTelegram(''), false);
});

test("Telegram's script is added once and the result is reused", async () => {
  const added = [];
  const doc = {
    querySelector: () => added[0] || null,
    head: { append: el => added.push(el) },
    createElement: () => {
      const handlers = {};
      return {
        setAttribute() {}, set src(v) { this._src = v; }, get src() { return this._src; },
        addEventListener: (name, fn) => { handlers[name] = fn; }, fire: name => handlers[name] && handlers[name](),
      };
    },
  };
  const first = loadTelegramSdk(doc, 'https://telegram.org/js/telegram-web-app.js');
  assert.equal(added.length, 1, 'one script tag');
  assert.equal(added[0].src, 'https://telegram.org/js/telegram-web-app.js');
  assert.strictEqual(loadTelegramSdk(doc), first, 'a second call waits on the same load');
  added[0].fire('error');
  assert.equal(await first, false, 'a script that fails to load resolves false rather than hanging');
  assert.equal(added.length, 1, 'still one script tag');
});

test('the mini app sets itself up when Telegram opened the URL even with no initData', () => {
  const html = { classList: { add() {} }, style: { setProperty() {} } };
  let readied = false;
  const tg = { initData: '', themeParams: {}, ready: () => { readied = true; }, expand() {} };
  const ok = setUpMiniApp(tg, { documentElement: html }, { pathname: '/index.html', href: 'https://x/index.html#tgWebAppPlatform=weba' });
  assert.equal(ok, true);
  assert.equal(readied, true, 'Telegram is told the app is ready, or it shows a blank window');
});
