import test from 'node:test';
import assert from 'node:assert/strict';
import { insideTelegram, themeVariables, wantsBackButton, setUpMiniApp } from './telegram-miniapp.mjs';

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
