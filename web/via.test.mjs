// node web/via.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Via, kcName, parseLayout, hexToHS, hsToHex, VARIANTS, EFFECTS, keycodeGroups, codeToKc, kbBase } from './via.js';

// fake keyboard: 2 layers x 8 x 16, keycode = layer*1000 + row*16 + col
const sent = [];
const fake = { async send(b) {
  sent.push([...b]);
  const r = new Uint8Array(32); r.set(b);
  if (b[0] === 0x12) {
    const off = (b[1] << 8) | b[2];
    for (let i = 0; i < b[3]; i++) {
      const k = Math.floor((off + i) / 2), l = Math.floor(k / 128), kc = l * 1000 + (k % 128);
      r[4 + i] = (off + i) % 2 ? kc & 0xff : kc >> 8;
    }
  }
  if (b[0] === 0x08) { r[3] = 7; r[4] = 9; }
  if (b[0] === 0x99) r[0] = 0xff;
  return r;
} };

const via = new Via(fake);
const km = await via.keymap(2, 8, 16);
assert.equal(km[0][0][0], 0);
assert.equal(km[1][7][15], 1000 + 127);
assert.equal(km[0][3][5], 53);
assert.deepEqual(await via.getLight(2), [7, 9]);
await via.setKey(1, 2, 3, 0x5221);
assert.deepEqual(sent.at(-1).slice(0, 7), [0x05, 1, 2, 3, 0x52, 0x21, 0]);
await assert.rejects(via.cmd(0x99), /not supported/);
await via.saveLight(); // queue survives a failed command
assert.deepEqual(sent.at(-1).slice(0, 2), [0x09, 3]);

assert.equal(kcName(0x04), 'A');
assert.equal(kcName(0x27), '0');
assert.equal(kcName(0x5221), 'MO(1)');
assert.equal(kcName(0x7e02, [{}, {}, { shortName: 'BT 1' }]), 'BT 1');
assert.equal(kcName(0x0304), 'C+S(A)');
assert.equal(kcName(0x1104), 'RC(A)');
assert.equal(kcName(0x7fff), '0x7fff');

for (const hex of ['#ff0000', '#00ff00', '#0000ff', '#ffffff'])
  assert.equal(hsToHex(...hexToHS(hex)), hex);

const [oh, os] = hexToHS('#ff8000'); // 8-bit hue: round trip is close, not exact
assert.ok(Math.abs(oh - 21) <= 1 && os === 255);

for (const id of VARIANTS) {
  const json = JSON.parse(readFileSync(new URL(`./layouts/${id}-usb.json`, import.meta.url)));
  const keys = parseLayout(json.layouts.keymap);
  const ids = keys.map((k) => `${k.row},${k.col}`);
  assert.equal(new Set(ids).size, ids.length, `${id}: duplicate matrix position`);
  assert.ok(keys.every((k) => k.x + k.w <= 16.3 && k.y < 6), `${id}: key outside board`);
  const esc = keys.find((k) => k.row === 0 && k.col === 0);
  assert.deepEqual([esc.x, esc.y], [0, 0]);
  const opts = json.menus?.[0].content[0].content[1].options;
  if (opts) assert.deepEqual(opts.map(([, i]) => i), EFFECTS.map((_, i) => i), `${id}: effect list changed`);
  const g = JSON.parse(readFileSync(new URL(`./layouts/${id}-24g.json`, import.meta.url)));
  assert.deepEqual([json.productId, g.productId], ['0x5055', '0x5088'], `${id}: PIDs`);
  assert.deepEqual({ ...g, productId: 0 }, { ...json, productId: 0 }, `${id}: USB and 2.4G files differ beyond productId`);
  console.log(`${id}: ${keys.length} keys`);
}
const iso = parseLayout(JSON.parse(readFileSync(new URL('./layouts/iso-usb.json', import.meta.url))).layouts.keymap);
const enter = iso.find((k) => k.row === 2 && k.col === 13);
assert.deepEqual([enter.w, enter.w2, enter.h2, enter.x2], [1.6, 1.4, 2, 0.2]); // L-shaped ISO enter
assert.equal(keycodeGroups([{ shortName: 'BT 1' }]).at(-1)[1][0][0], 0x7e00);
console.log('ok');

// every string exists in both languages
import { LANGS, setLang, t } from './i18n.js';
const keysOf = (l) => { setLang(l); return ['st.idle', 'g.basic', 'rgbKeys', ...VARIANTS.map((id) => `v.${id}`)].map((k) => t(k)); };
const [vi, en] = LANGS.map(keysOf);
assert.notDeepEqual(vi, en);
const { S } = await import('./i18n.js');
assert.deepEqual(Object.keys(S.en).sort(), Object.keys(S.vi).sort(), 'vi/en keys differ');
setLang('en'); assert.equal(kcName(0x7821), 'Effect +'); setLang('vi'); assert.equal(kcName(0x7821), 'Hiệu ứng +');
console.log('i18n ok');

// typing feedback: browser key codes map onto the same basic keycodes the keymap stores
for (const [code, name] of [['KeyA', 'A'], ['KeyZ', 'Z'], ['Digit1', '1'], ['Digit0', '0'], ['F1', 'F1'], ['F12', 'F12'], ['F13', 'F13'],
  ['Space', 'Space'], ['ShiftRight', 'RShift'], ['ArrowUp', '↑'], ['Backquote', '`'], ['Delete', 'Del']]) assert.equal(kcName(codeToKc(code)), name, code);
assert.equal(codeToKc('Fn'), undefined); assert.equal(codeToKc('F25'), undefined); assert.equal(codeToKc(), undefined);
console.log('codeToKc ok');

// custom keys: protocol 11 firmware (what the Rainy75 reports) stores them at 0x7f00, 12+ at 0x7e00
const ck = [{ shortName: '2.4G MODE' }, { shortName: 'THREE MODE' }];
assert.deepEqual([kbBase(11), kbBase(12), kbBase(13), kbBase(0)], [0x7f00, 0x7e00, 0x7e00, 0x7e00]);
assert.equal(kcName(0x7f01, ck, kbBase(11)), 'THREE MODE');
assert.equal(kcName(0x7e01, ck, kbBase(12)), 'THREE MODE');
assert.equal(kcName(0x7e01, ck, kbBase(11)), '0x7e01');
assert.equal(keycodeGroups(ck, kbBase(11)).at(-1)[1][1][0], 0x7f01);
console.log('custom keycodes ok');
setLang('vi'); assert.equal(t('st.live', 'mode.usb', 11), 'Có dây, VIA v11'); setLang('en'); assert.equal(t('st.live', 'mode.usb', 11), 'Wired, VIA v11');
