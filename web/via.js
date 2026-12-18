// VIA v3 raw-HID protocol (32-byte reports) + Rainy75 helpers. No DOM here, so it is testable in node.
export const VID = 0x320f, USAGE_PAGE = 0xff60, USAGE = 0x61;
const RGB = 3; // VIA custom channel id_qmk_rgb_matrix
export const PID_MODE = { 0x5055: 'Có dây', 0x5088: '2.4G' };
// USB and 2.4G JSONs from wiki.wobkey.com are identical except productId, so 4 layouts cover all 8 files
export const VARIANTS = [
  { id: 'ansi-rgb', name: 'ANSI có LED (Standard, Pro)' },
  { id: 'ansi-lite', name: 'ANSI Lite (không LED)' },
  { id: 'iso', name: 'ISO DE/UK' },
  { id: 'jis', name: 'JIS' },
];
export const LIGHT = { brightness: 1, effect: 2, speed: 3, color: 4 };
// effect ids 0..18, identical in every Wobkey RGB JSON
export const EFFECTS = ['Tắt', 'Wave', 'Colour cloud', 'Vortex', 'Mix colour', 'Breathe', 'Light', 'Slowly off',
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
const RGBKEYS = ['RGB on/off', 'Hiệu ứng +', 'Hiệu ứng −', 'Hue +', 'Hue −', 'Sat +', 'Sat −', 'Sáng +', 'Sáng −', 'Tốc độ +', 'Tốc độ −'];
RGBKEYS.forEach((n, i) => { BASIC[0x7820 + i] = n; }); // QK_RGB_TOG.. (protocol v12)
const LAYER = [['TO', 0x5200], ['MO', 0x5220], ['DF', 0x5240], ['TG', 0x5260]];
const CUSTOM0 = 0x7e00; // QK_KB_0: JSON customKeycodes[i] = CUSTOM0 + i

export function kcName(kc, custom = []) {
  if (kc in BASIC) return BASIC[kc];
  for (const [n, base] of LAYER) if (kc >= base && kc < base + 32) return `${n}(${kc - base})`;
  if (kc >= CUSTOM0 && kc < CUSTOM0 + custom.length) return custom[kc - CUSTOM0].shortName;
  if (kc >= 0x0100 && kc < 0x2000 && (kc & 0xff) in BASIC) { // mod-wrapped, e.g. C+S(A)
    const m = kc >> 8, side = m & 0x10 ? 'R' : '';
    const mods = ['C', 'S', 'A', 'G'].filter((_, i) => m & (1 << i)).join('+');
    return `${side}${mods}(${BASIC[kc & 0xff]})`;
  }
  return '0x' + kc.toString(16).padStart(4, '0');
}

// picker groups: [title, [[code, name, hint]...]]
export function keycodeGroups(custom = []) {
  const pick = (lo, hi) => Object.entries(BASIC).filter(([k]) => k >= lo && k <= hi).map(([k, n]) => [+k, n]);
  const layers = [];
  for (const [n, base] of LAYER) for (let l = 0; l < 4; l++) layers.push([base + l, `${n}(${l})`]);
  return [
    ['Cơ bản', [[0x00, 'NO', 'Không làm gì'], [0x01, '▽', 'Trong suốt: dùng phím của layer dưới']]],
    ['Chữ và số', pick(0x04, 0x27)],
    ['Ký hiệu và soạn thảo', [...pick(0x28, 0x39), ...pick(0x64, 0x65)]],
    ['Phím F', [...pick(0x3a, 0x45), ...pick(0x68, 0x73)]],
    ['Điều hướng', pick(0x46, 0x53)],
    ['Phím bổ trợ', pick(0xe0, 0xe7)],
    ['Media', pick(0xa8, 0xae)],
    ['Layer', layers.map(([k, n]) => [k, n, { TO: 'Chuyển hẳn sang layer', MO: 'Giữ để dùng layer', DF: 'Đặt layer mặc định', TG: 'Bật/tắt layer' }[n.slice(0, 2)]])],
    ['Đèn', pick(0x7820, 0x782a)],
    ['Rainy75', custom.map((c, i) => [CUSTOM0 + i, c.shortName, c.title])],
  ].filter(([, list]) => list.length);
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
