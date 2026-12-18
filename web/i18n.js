// UI strings, vi + en. No DOM here so via.js (and its node test) can use it too.
export const S = {
  vi: {
    'variant.label': 'Phiên bản bàn phím', 'variant.file': 'Mở file JSON khác…',
    'v.ansi-rgb': 'ANSI có LED (Standard, Pro)', 'v.ansi-lite': 'ANSI Lite (không LED)', 'v.iso': 'ISO DE/UK', 'v.jis': 'JIS',
    connect: 'Kết nối bàn phím', reconnect: 'Đọc lại', board: 'Bàn phím', layers: 'Layer', layer: (i) => `Layer ${i}`,
    hint: 'Cắm Rainy75 bằng dây USB hoặc dongle 2.4G, rồi bấm <b>Kết nối bàn phím</b>.',
    dl: 'Tải file JSON cho VIA', 'dl.title': 'File JSON gốc của Wobkey cho phiên bản và chế độ đang chọn, dùng cho usevia.app',
    'nav.keys': 'Đổi phím', 'nav.light': 'Đèn', device: 'Thiết bị', 'km.title': 'Đổi phím', 'km.sub': 'Chọn một phím rồi gán chức năng mới',
    search: 'Tìm keycode…', cats: 'Nhóm phím', more: 'Thêm hiệu ứng', less: 'Thu gọn', hue: 'Sắc độ', sat: 'Độ bão hoà',
    presets: 'Màu có sẵn', fxset: 'Cài đặt hiệu ứng', 'dev.sub': 'Bàn phím cơ', 'dev.model': 'Phiên bản', 'dev.conn': 'Kết nối',
    'cur.title': 'Phím đang chọn', 'kc.label': 'Keycode hiện tại', assign: 'Áp dụng',
    fx: 'Hiệu ứng đèn', 'fx.off': 'Tắt', bright: 'Độ sáng', speed: 'Tốc độ', color: 'Màu', 'color.other': 'Chọn màu khác', swatch: (c) => `Màu ${c}`,
    save: 'Lưu vào bàn phím', 'save.note': 'Thay đổi có hiệu lực ngay. Bấm Lưu để giữ lại sau khi rút dây.',
    footer: 'Mã nguồn mở GPL-3.0 · không liên kết với Wobkey',
    'upd.avail': (v) => `Đã có bản mới ${v}`, 'upd.dl': (p) => `Đang tải bản cập nhật… ${p}`, 'upd.go': 'Cập nhật', 'upd.later': 'Để sau',
    'st.idle': 'Chưa kết nối', 'st.connecting': 'Đang kết nối…', 'st.live': (m, p) => `${t(m)}, VIA v${p}`, // m: mode key, so a language switch re-translates it
    'st.oldvia': (p) => `VIA v${p} quá cũ: bấm phím VIA V2 V3 trên bàn phím để chuyển sang V3`,
    'st.assigned': (n) => `Đã gán ${n}`, 'st.saved': 'Đã lưu đèn vào bàn phím', 'st.file': (n) => `Đang dùng ${n}`,
    'mode.usb': 'Có dây', 'mode.24g': '2.4G', 'key.n': (r, c) => `Phím ${r},${c}`,
    'where.connect': 'Kết nối bàn phím để đọc keymap.', 'where.pick': 'Bấm một phím trên hình để đổi.',
    'where.key': (r, c, l) => `Hàng ${r}, cột ${c}, layer ${l}. Chọn mã mới bên phải.`,
    'err.nohid': 'Trình duyệt này không có WebHID. Mở bằng Chrome hoặc Edge qua HTTPS.', 'err.nodev': 'Chưa chọn bàn phím nào.',
    'err.timeout': 'Bàn phím không trả lời.', 'err.connect': 'Kết nối bàn phím trước khi gán phím.', 'err.pick': 'Bấm một phím trên hình trước.',
    'err.save': 'Kết nối bàn phím trước khi lưu.', 'err.hex': 'Mã keycode phải là số hex, ví dụ 0x0004.',
    E_NOT_FOUND: 'Không tìm thấy Rainy75 (cắm dây USB; Linux cần udev rule)',
    nolight: 'Firmware của bàn phím này không có LED RGB (bản Lite). Nếu bàn phím của bạn có LED, kiểm tra lại phiên bản đã chọn ở trên.',
    'g.basic': 'Cơ bản', 'g.alnum': 'Chữ và số', 'g.sym': 'Ký hiệu và soạn thảo', 'g.fn': 'Phím F', 'g.nav': 'Điều hướng',
    'g.mod': 'Phím bổ trợ', 'g.media': 'Media', 'g.layer': 'Layer', 'g.light': 'Đèn',
    'h.no': 'Không làm gì', 'h.trns': 'Trong suốt: dùng phím của layer dưới',
    'h.TO': 'Chuyển hẳn sang layer', 'h.MO': 'Giữ để dùng layer', 'h.DF': 'Đặt layer mặc định', 'h.TG': 'Bật/tắt layer',
    rgbKeys: ['RGB on/off', 'Hiệu ứng +', 'Hiệu ứng −', 'Hue +', 'Hue −', 'Sat +', 'Sat −', 'Sáng +', 'Sáng −', 'Tốc độ +', 'Tốc độ −'],
  },
  en: {
    'variant.label': 'Keyboard model', 'variant.file': 'Open another JSON file…',
    'v.ansi-rgb': 'ANSI RGB (Standard, Pro)', 'v.ansi-lite': 'ANSI Lite (no RGB)', 'v.iso': 'ISO DE/UK', 'v.jis': 'JIS',
    connect: 'Connect keyboard', reconnect: 'Reload', board: 'Keyboard', layers: 'Layer', layer: (i) => `Layer ${i}`,
    hint: 'Plug in your Rainy75 over USB or the 2.4G dongle, then press <b>Connect keyboard</b>.',
    dl: 'Download VIA JSON', 'dl.title': "Wobkey's original JSON for the selected model and connection, for usevia.app",
    'nav.keys': 'Key Mapping', 'nav.light': 'Lighting', device: 'Device', 'km.title': 'Key Mapping', 'km.sub': 'Select a key and assign a new function',
    search: 'Search keycode…', cats: 'Categories', more: 'More effects', less: 'Fewer effects', hue: 'Hue', sat: 'Saturation',
    presets: 'Preset colours', fxset: 'Effect settings', 'dev.sub': 'Mechanical keyboard', 'dev.model': 'Model', 'dev.conn': 'Connection',
    'cur.title': 'Selected key', 'kc.label': 'Current keycode', assign: 'Apply',
    fx: 'Lighting effects', 'fx.off': 'Off', bright: 'Brightness', speed: 'Speed', color: 'Colour', 'color.other': 'Pick another colour', swatch: (c) => `Colour ${c}`,
    save: 'Save to keyboard', 'save.note': 'Changes apply instantly. Press Save to keep them after unplugging.',
    footer: 'Open source, GPL-3.0 · not affiliated with Wobkey',
    'upd.avail': (v) => `Version ${v} is available`, 'upd.dl': (p) => `Downloading update… ${p}`, 'upd.go': 'Update', 'upd.later': 'Later',
    'st.idle': 'Not connected', 'st.connecting': 'Connecting…', 'st.live': (m, p) => `${t(m)}, VIA v${p}`, // m: mode key, so a language switch re-translates it
    'st.oldvia': (p) => `VIA v${p} is too old: press the VIA V2 V3 key on the keyboard to switch to V3`,
    'st.assigned': (n) => `Set to ${n}`, 'st.saved': 'Lighting saved to keyboard', 'st.file': (n) => `Using ${n}`,
    'mode.usb': 'Wired', 'mode.24g': '2.4G', 'key.n': (r, c) => `Key ${r},${c}`,
    'where.connect': 'Connect the keyboard to read its keymap.', 'where.pick': 'Click a key on the board to change it.',
    'where.key': (r, c, l) => `Row ${r}, column ${c}, layer ${l}. Pick a new keycode on the right.`,
    'err.nohid': 'This browser has no WebHID. Open it in Chrome or Edge over HTTPS.', 'err.nodev': 'No keyboard selected.',
    'err.timeout': 'The keyboard did not answer.', 'err.connect': 'Connect the keyboard before remapping.', 'err.pick': 'Click a key on the board first.',
    'err.save': 'Connect the keyboard before saving.', 'err.hex': 'The keycode must be hex, e.g. 0x0004.',
    E_NOT_FOUND: 'Rainy75 not found (plug in the USB cable; Linux needs the udev rule)',
    nolight: "This keyboard's firmware has no RGB lighting (Lite model). If yours has LEDs, check the model selected above.",
    'g.basic': 'Basic', 'g.alnum': 'Letters & numbers', 'g.sym': 'Symbols & editing', 'g.fn': 'Function keys', 'g.nav': 'Navigation',
    'g.mod': 'Modifiers', 'g.media': 'Media', 'g.layer': 'Layers', 'g.light': 'Lighting',
    'h.no': 'Does nothing', 'h.trns': 'Transparent: falls through to the layer below',
    'h.TO': 'Switch to layer', 'h.MO': 'Hold for layer', 'h.DF': 'Set default layer', 'h.TG': 'Toggle layer',
    rgbKeys: ['RGB on/off', 'Effect +', 'Effect −', 'Hue +', 'Hue −', 'Sat +', 'Sat −', 'Bright +', 'Bright −', 'Speed +', 'Speed −'],
  },
};
export const LANGS = Object.keys(S);
export let lang = 'vi';
export const setLang = (l) => { lang = S[l] ? l : 'vi'; };
// unknown keys (e.g. raw error text) come back unchanged
export function t(key, ...args) {
  const s = S[lang][key] ?? S.vi[key] ?? key;
  return typeof s === 'function' ? s(...args) : s;
}
