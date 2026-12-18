// VIA v3 raw-HID protocol (32-byte reports) + Rainy75 helpers. No DOM here, so it is testable in node.
import { t } from './i18n.js';
export const VID = 0x320f, USAGE_PAGE = 0xff60, USAGE = 0x61;
const RGB = 3; // VIA custom channel id_qmk_rgb_matrix
export const PID_MODE = { 0x5055: 'mode.usb', 0x5088: 'mode.24g' }; // i18n keys
// USB and 2.4G JSONs from wiki.wobkey.com are identical except productId, so 4 layouts cover all 8 files
export const VARIANTS = ['ansi-rgb', 'ansi-lite', 'iso', 'jis']; // display names: t(`v.${id}`)
export const LIGHT = { brightness: 1, effect: 2, speed: 3, color: 4 };
// effect ids 0..18, identical in every Wobkey RGB JSON
export const EFFECTS = ['Off', 'Wave', 'Colour cloud', 'Vortex', 'Mix colour', 'Breathe', 'Light', 'Slowly off',
  'Stone', 'Laser', 'Starry', 'Flowers open', 'Traverse', 'Wave bar', 'Meteor', 'Rain', 'Scan', 'Trigger colour', 'Center spread'];

export const pad32 = (bytes) => { const b = new Uint8Array(32); b.set(bytes.slice(0, 32)); return b; };

export class Via {
  constructor(transport) { this.t = transport; this.q = Promise.resolve(); }
  // one request in flight at a time: responses carry no request id
  cmd(...bytes) {
    const p = this.q.then(() => this.t.send(pad32(bytes))).then((r) => {
      if (r[0] === 0xff) throw new Error(`command 0x${bytes[0].toString(16)} not supported by firmware`);
      return r;
    });
    this.q = p.catch(() => {});
    return p;
  }
  async protocol() { const r = await this.cmd(0x01); return (r[1] << 8) | r[2]; }
  async layerCount() { return (await this.cmd(0x11))[1]; }
  // whole keymap as u16[layer][row][col], read via dynamic_keymap_get_buffer
  async keymap(layers, rows, cols) {
    const total = layers * rows * cols * 2, bytes = new Uint8Array(total);
    for (let off = 0; off < total; off += 28) {
      const n = Math.min(28, total - off);
      const r = await this.cmd(0x12, off >> 8, off & 0xff, n);
      bytes.set(r.slice(4, 4 + n), off);
    }
    const km = [];
    for (let l = 0, i = 0; l < layers; l++) {
      km.push([]);
      for (let r = 0; r < rows; r++) {
        km[l].push([]);
        for (let c = 0; c < cols; c++, i += 2) km[l][r].push((bytes[i] << 8) | bytes[i + 1]);
      }
    }
    return km;
  }
  setKey(layer, row, col, kc) { return this.cmd(0x05, layer, row, col, kc >> 8, kc & 0xff); }
  async getLight(id) { const r = await this.cmd(0x08, RGB, id); return [r[3], r[4]]; }
  setLight(id, ...vals) { return this.cmd(0x07, RGB, id, ...vals); }
  saveLight() { return this.cmd(0x09, RGB); } // persist lighting to EEPROM
}

// ---- keycodes (QMK / VIA protocol v12) ----
const BASIC = { 0x00: 'NO', 0x01: '▽', 0x28: 'Enter', 0x29: 'Esc', 0x2a: 'Bksp', 0x2b: 'Tab', 0x2c: 'Space',
  0x2d: '-', 0x2e: '=', 0x2f: '[', 0x30: ']', 0x31: '\\', 0x32: 'ISO #', 0x33: ';', 0x34: "'", 0x35: '`',
  0x36: ',', 0x37: '.', 0x38: '/', 0x39: 'Caps', 0x46: 'PrtSc', 0x47: 'ScrLk', 0x48: 'Pause', 0x49: 'Ins',
  0x4a: 'Home', 0x4b: 'PgUp', 0x4c: 'Del', 0x4d: 'End', 0x4e: 'PgDn', 0x4f: '→', 0x50: '←', 0x51: '↓', 0x52: '↑',
  0x53: 'NumLk', 0x64: 'ISO \\', 0x65: 'Menu', 0xa8: 'Mute', 0xa9: 'Vol+', 0xaa: 'Vol-', 0xab: 'Next',
  0xac: 'Prev', 0xad: 'Stop', 0xae: 'Play', 0xe0: 'LCtrl', 0xe1: 'LShift', 0xe2: 'LAlt', 0xe3: 'LWin',
  0xe4: 'RCtrl', 0xe5: 'RShift', 0xe6: 'RAlt', 0xe7: 'RWin' };
for (let i = 0; i < 26; i++) BASIC[0x04 + i] = String.fromCharCode(65 + i);
for (let i = 0; i < 10; i++) BASIC[0x1e + i] = String((i + 1) % 10);
for (let i = 0; i < 12; i++) { BASIC[0x3a + i] = `F${i + 1}`; BASIC[0x68 + i] = `F${i + 13}`; }
const RGB0 = 0x7820; // QK_RGB_TOG.. (protocol v12), names in i18n rgbKeys
const LAYER = [['TO', 0x5200], ['MO', 0x5220], ['DF', 0x5240], ['TG', 0x5260]];
// QK_KB_0: JSON customKeycodes[i] = base + i. VIA protocol 11 puts them at 0x7f00, 12+ at 0x7e00
// (the-via/app src/utils/key-to-byte/v11.ts vs v12.ts); every other code we use is the same in both.
export const kbBase = (proto) => (proto === 11 ? 0x7f00 : 0x7e00);

export function kcName(kc, custom = [], kb = 0x7e00) {
  if (kc in BASIC) return BASIC[kc];
  if (kc >= RGB0 && kc < RGB0 + 11) return t('rgbKeys')[kc - RGB0];
  for (const [n, base] of LAYER) if (kc >= base && kc < base + 32) return `${n}(${kc - base})`;
  if (kc >= kb && kc < kb + custom.length) return custom[kc - kb].shortName;
  if (kc >= 0x0100 && kc < 0x2000 && (kc & 0xff) in BASIC) { // mod-wrapped, e.g. C+S(A)
    const m = kc >> 8, side = m & 0x10 ? 'R' : '';
    const mods = ['C', 'S', 'A', 'G'].filter((_, i) => m & (1 << i)).join('+');
    return `${side}${mods}(${BASIC[kc & 0xff]})`;
  }
  return '0x' + kc.toString(16).padStart(4, '0');
}

// picker groups: [title, [[code, name, hint]...]]
export function keycodeGroups(custom = [], kb = 0x7e00) {
  const pick = (lo, hi) => Object.entries(BASIC).filter(([k]) => k >= lo && k <= hi).map(([k, n]) => [+k, n]);
  const layers = [];
  for (const [n, base] of LAYER) for (let l = 0; l < 4; l++) layers.push([base + l, `${n}(${l})`]);
  return [
    [t('g.basic'), [[0x00, 'NO', t('h.no')], [0x01, '▽', t('h.trns')]]],
    [t('g.alnum'), pick(0x04, 0x27)],
    [t('g.sym'), [...pick(0x28, 0x39), ...pick(0x64, 0x65)]],
    [t('g.fn'), [...pick(0x3a, 0x45), ...pick(0x68, 0x73)]],
    [t('g.nav'), pick(0x46, 0x53)],
    [t('g.mod'), pick(0xe0, 0xe7)],
    [t('g.media'), pick(0xa8, 0xae)],
    [t('g.layer'), layers.map(([k, n]) => [k, n, t(`h.${n.slice(0, 2)}`)])],
    [t('g.light'), t('rgbKeys').map((n, i) => [RGB0 + i, n])],
    ['Rainy75', custom.map((c, i) => [kb + i, c.shortName, c.title])],
  ].filter(([, list]) => list.length);
}

// KeyboardEvent.code -> HID usage (= basic keycode), so typing on the real board can light up the cap on screen
const CODES = { Enter: 0x28, Escape: 0x29, Backspace: 0x2a, Tab: 0x2b, Space: 0x2c, Minus: 0x2d, Equal: 0x2e, BracketLeft: 0x2f,
  BracketRight: 0x30, Backslash: 0x31, Semicolon: 0x33, Quote: 0x34, Backquote: 0x35, Comma: 0x36, Period: 0x37, Slash: 0x38,
  CapsLock: 0x39, PrintScreen: 0x46, ScrollLock: 0x47, Pause: 0x48, Insert: 0x49, Home: 0x4a, PageUp: 0x4b, Delete: 0x4c,
  End: 0x4d, PageDown: 0x4e, ArrowRight: 0x4f, ArrowLeft: 0x50, ArrowDown: 0x51, ArrowUp: 0x52, IntlBackslash: 0x64,
  ContextMenu: 0x65, ControlLeft: 0xe0, ShiftLeft: 0xe1, AltLeft: 0xe2, MetaLeft: 0xe3, ControlRight: 0xe4,
  ShiftRight: 0xe5, AltRight: 0xe6, MetaRight: 0xe7, AudioVolumeMute: 0xa8, AudioVolumeUp: 0xa9, AudioVolumeDown: 0xaa };
export function codeToKc(code = '') {
  if (code in CODES) return CODES[code];
  let m;
  if ((m = /^Key([A-Z])$/.exec(code))) return 0x04 + m[1].charCodeAt(0) - 65;
  if ((m = /^Digit(\d)$/.exec(code))) return m[1] === '0' ? 0x27 : 0x1e + +m[1] - 1;
  if ((m = /^F(\d+)$/.exec(code)) && +m[1] >= 1 && +m[1] <= 24) return +m[1] <= 12 ? 0x3a + +m[1] - 1 : 0x68 + +m[1] - 13;
  return undefined;
}

// ---- KLE layout from the VIA JSON -> [{row, col, x, y, w, h, x2?, y2?, w2?, h2?}] in key units ----
// Wobkey's JSONs draw alternate keys (ISO enter, split space) outside the 16u x 6u board without
// VIA layout options; drop those so only the real board shows.
export function parseLayout(keymap) {
  const keys = []; let y = 0;
  for (const row of keymap) {
    let x = 0, p = {};
    for (const item of row) {
      if (typeof item === 'string') {
        const [r, c] = item.split('\n')[0].split(',').map(Number);
        if (x < 16 && y < 6) keys.push({ row: r, col: c, x, y, w: 1, h: 1, ...p });
        x += p.w || 1; p = {};
      } else {
        x += item.x || 0; y += item.y || 0;
        for (const k of ['w', 'h', 'x2', 'y2', 'w2', 'h2']) if (item[k] !== undefined) p[k] = item[k];
      }
    }
    y += 1;
  }
  return keys;
}

// ---- color: VIA stores [hue, sat] as 0..255 ----
export function hexToHS(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  let h = 0;
  if (d) h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [Math.round((h / 6) * 255) % 256, max ? Math.round((d / max) * 255) : 0];
}
export function hsToHex(h, s) {
  const H = (h / 255) * 6, S = s / 255, f = (n) => {
    const k = (n + H) % 6;
    return 1 - S * Math.max(0, Math.min(k, 4 - k, 1));
  };
  return '#' + [5, 3, 1].map((n) => Math.round(f(n) * 255).toString(16).padStart(2, '0')).join('');
}
