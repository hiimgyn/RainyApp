import { Via, VID, USAGE_PAGE, USAGE, LIGHT, EFFECTS, VARIANTS, PID_MODE, kcName, keycodeGroups, parseLayout, hexToHS, hsToHex } from './via.js';

const $ = (id) => document.getElementById(id);
const U = 60, PAD = 0.45; // svg units per key, case border in keys
const SWATCHES = ['#ff2a2a', '#ff8a00', '#ffd400', '#3ddc4a', '#00c8ff', '#2b5fd9', '#9b4dff', '#ff3db8', '#ffffff'];
const DUR = [3.2, 2.4, 1.8, 1.2, 0.8]; // preview ripple per speed step

let via = null, def, layout, mode = 'usb', custom = false, km = null, layer = 0, sel = -1, hasLight = true;
let light = { br: 6, fx: 1, sp: 2, h: 0, s: 255 }; // preview before connecting
[light.h, light.s] = hexToHS('#2b5fd9');

const status = (msg, kind = '') => { $('status').textContent = msg; $('status').className = kind; };
const fail = (e) => status(String(e?.message || e), 'err');
const hex4 = (kc) => '0x' + kc.toString(16).padStart(4, '0');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

// ---- transports: send(Uint8Array(32)) -> Uint8Array(32), pid() -> productId ----
function tauriTransport() {
  const { invoke } = window.__TAURI__.core;
  return { send: async (b) => new Uint8Array(await invoke('hid_send', { data: [...b] })), pid: () => invoke('hid_pid') };
}
async function webhidTransport() {
  if (!navigator.hid) throw new Error('Trình duyệt này không có WebHID. Mở bằng Chrome hoặc Edge qua HTTPS.');
  const [dev] = await navigator.hid.requestDevice({ filters: [{ vendorId: VID, usagePage: USAGE_PAGE, usage: USAGE }] });
  if (!dev) throw new Error('Chưa chọn bàn phím nào.');
  if (!dev.opened) await dev.open();
  return {
    pid: async () => dev.productId,
    send: (b) => new Promise((resolve, reject) => {
      const done = () => { clearTimeout(t); dev.removeEventListener('inputreport', on); };
      const t = setTimeout(() => { done(); reject(new Error('Bàn phím không trả lời.')); }, 1000);
      const on = (e) => { done(); resolve(new Uint8Array(e.data.buffer)); };
      dev.addEventListener('inputreport', on);
      dev.sendReport(0, b).catch((e) => { done(); reject(e); });
    }),
  };
}

// ---- variant / definition ----
function fillVariants() {
  $('variant').innerHTML = VARIANTS.map((v) => `<option value="${v.id}">${v.name}</option>`).join('')
    + '<option value="file">Mở file JSON khác…</option>';
}
async function useVariant(id) {
  if (id === 'file') return $('jsonfile').click();
  localStorage.variant = id;
  $('variant').value = id;
  custom = false;
  await useDef(await (await fetch(fileOf())).json());
}
// the exact Wobkey file for the variant + connection mode (USB / 2.4G differ only in productId)
const fileOf = () => `layouts/${localStorage.variant}-${mode}.json`;
async function useDef(json) {
  def = json;
  layout = parseLayout(def.layouts.keymap);
  sel = -1;
  $('download').hidden = custom;
  $('download').href = fileOf();
  $('download').download = `Rainy75-${localStorage.variant}-${mode}.json`;
  if (via) await readKeyboard(); else renderAll();
}

// ---- connect ----
async function connect() {
  try {
    status('Đang kết nối…');
    const t = window.__TAURI__ ? tauriTransport() : await webhidTransport();
    via = new Via(t);
    const [proto, pid] = [await via.protocol(), await t.pid()];
    mode = pid === 0x5088 ? '24g' : 'usb';
    if (custom) await readKeyboard(); else await useDef(await (await fetch(fileOf())).json());
    if (proto < 12) return status(`VIA v${proto}: bấm phím VIA V2 V3 trên bàn phím để chuyển sang V3`, 'err');
    status(`${PID_MODE[pid] || hex4(pid)}, VIA v${proto}`, 'live');
    $('connect').textContent = 'Đọc lại';
  } catch (e) { via = null; km = null; renderAll(); fail(e); }
}
async function readKeyboard() {
  km = await via.keymap(await via.layerCount(), def.matrix.rows, def.matrix.cols);
  layer = Math.min(layer, km.length - 1);
  try {
    const [[br], [fx], [sp], [h, s]] = await Promise.all(Object.values(LIGHT).map((id) => via.getLight(id)));
    light = { br, fx, sp, h, s }; hasLight = true;
  } catch { hasLight = false; } // Lite firmware answers "unhandled"
  renderAll();
}

// ---- board (svg) ----
function renderBoard() {
  const W = Math.max(...layout.map((k) => k.x + k.w)), H = Math.max(...layout.map((k) => k.y + Math.max(k.h, (k.y2 || 0) + (k.h2 || 0))));
  const vw = (W + PAD * 2) * U, vh = (H + PAD * 2) * U;
  const on = hasLight && light.fx !== 0;
  const glow = `hsl(${(light.h / 255) * 360} ${(light.s / 255) * 100}% 62%)`;
  const rects = (k) => [[k.x, k.y, k.w, k.h], ...(k.w2 ? [[k.x + (k.x2 || 0), k.y + (k.y2 || 0), k.w2, k.h2]] : [])];
  const r = (x, y, w, h, inset, rx, extra = '') =>
    `<rect x="${(x + PAD) * U + inset[0]}" y="${(y + PAD) * U + inset[1]}" width="${w * U - inset[0] - inset[2]}" height="${h * U - inset[1] - inset[3]}" rx="${rx}" ${extra}/>`;

  let glows = '', caps = '';
  layout.forEach((k, i) => {
    const mod = k.w > 1.2 || k.x >= 14.9 || i === 0 || (k.y >= 5 && k.x >= 12.9) || (k.y >= 4 && k.x >= 13.9); // Esc, mods, right column, arrows
    const kc = km?.[layer][k.row][k.col];
    const label = !kc ? '' : kcName(kc, def.customKeycodes); // blank for KC_NO, like VIA
    glows += rects(k).map(([x, y, w, h]) => r(x, y, w, h, [-3, -3, -3, -3], 9, `style="--d:${k.x}"`)).join('');
    caps += `<g class="k${mod ? ' mod' : ''}${i === sel ? ' on' : ''}" data-i="${i}" tabindex="0" role="button" aria-label="${esc(label || `Phím ${k.row},${k.col}`)}">`
      + rects(k).map(([x, y, w, h]) => r(x, y, w, h, [2, 2, 2, 2], 7, `fill="${mod ? '#9aa6b1' : '#cfd5da'}"`)).join('')
      + rects(k).map(([x, y, w, h]) => r(x, y, w, h, [7, 4, 7, 13], 5, `class="face" fill="${mod ? '#b9c3cc' : '#f4f4f1'}"`)).join('')
      + `<text x="${(k.x + PAD) * U + 12}" y="${(k.y + PAD) * U + 25}" font-size="${label.length > 4 ? 11 : label.length > 2 ? 13 : 17}">${esc(label)}</text></g>`;
  });
  $('board').setAttribute('viewBox', `0 0 ${vw} ${vh}`);
  $('board').innerHTML = `
    <defs>
      <linearGradient id="alu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#55636f"/><stop offset="1" stop-color="#3b4651"/></linearGradient>
      <filter id="blur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="7"/></filter>
    </defs>
    <rect width="${vw}" height="${vh}" rx="22" fill="url(#alu)"/>
    <rect x="${PAD * U - 8}" y="${PAD * U - 8}" width="${W * U + 16}" height="${H * U + 16}" rx="10" fill="#2a333c"/>
    <g id="glow" class="${on ? 'fx' : ''}" filter="url(#blur)" fill="${glow}" opacity="${on ? 0.35 + (light.br / 9) * 0.65 : 0}" style="--dur:${DUR[light.sp] || 2}s">${glows}</g>
    ${caps}`;
  $('hint').hidden = !!km;
}

function renderLayers() {
  $('layers').innerHTML = (km || []).map((_, i) => `<button aria-pressed="${i === layer}" data-l="${i}">Layer ${i}</button>`).join('');
}

// ---- key tab ----
function renderCurrent() {
  const k = layout[sel], kc = k && km ? km[layer][k.row][k.col] : undefined;
  $('cap').textContent = kc === undefined ? '?' : kcName(kc, def.customKeycodes);
  $('where').textContent = !km ? 'Kết nối bàn phím để đọc keymap.' : k ? `Hàng ${k.row}, cột ${k.col}, layer ${layer}. Chọn mã mới bên phải.` : 'Bấm một phím trên hình để đổi.';
  $('hex').value = kc === undefined ? '' : hex4(kc);
  document.querySelectorAll('#palette .chip').forEach((c) => c.setAttribute('aria-current', String(+c.dataset.kc === kc)));
}
function renderPalette() {
  $('palette').innerHTML = keycodeGroups(def.customKeycodes).map(([title, list]) => `
    <div class="group"><h3>${title}</h3><div class="chips">${list.map(([kc, n, hint]) =>
      `<button class="chip" data-kc="${kc}" title="${esc(hint || hex4(kc))}">${esc(n)}</button>`).join('')}</div></div>`).join('');
}
async function assign(kc) {
  const k = layout[sel];
  if (!via || !km) return fail('Kết nối bàn phím trước khi gán phím.');
  if (!k) return fail('Bấm một phím trên hình trước.');
  try {
    await via.setKey(layer, k.row, k.col, kc);
    km[layer][k.row][k.col] = kc;
    status(`Đã gán ${kcName(kc, def.customKeycodes)}`, 'live');
    sel = (sel + 1) % layout.length; // next key, like VIA
    renderBoard(); renderCurrent();
  } catch (e) { fail(e); }
}

// ---- light tab ----
function renderLight() {
  $('lightui').hidden = !hasLight;
  $('nolight').hidden = hasLight;
  $('nolight').textContent = 'Firmware của bàn phím này không có LED RGB (bản Lite). Nếu bàn phím của bạn có LED, kiểm tra lại phiên bản đã chọn ở trên.';
  $('effects').innerHTML = EFFECTS.map((n, i) => `<button class="chip" data-fx="${i}" aria-current="${i === light.fx}">${n}</button>`).join('');
  $('bright').value = light.br; $('brightv').textContent = light.br;
  $('speed').value = light.sp; $('speedv').textContent = light.sp;
  $('color').value = hsToHex(light.h, light.s);
}
async function setLight(id, vals) {
  renderBoard(); renderLight();
  if (via) try { await via.setLight(id, ...vals); } catch (e) { fail(e); }
}

function renderAll() { renderBoard(); renderLayers(); renderPalette(); renderCurrent(); renderLight(); }

// ---- events ----
$('connect').onclick = connect;
$('variant').onchange = (e) => useVariant(e.target.value).catch(fail);
$('jsonfile').onchange = async (e) => {
  try { custom = true; await useDef(JSON.parse(await e.target.files[0].text())); status(`Đang dùng ${e.target.files[0].name}`); }
  catch (err) { fail(err); }
  $('variant').value = localStorage.variant || VARIANTS[0].id;
};
$('layers').onclick = (e) => { if (e.target.dataset.l) { layer = +e.target.dataset.l; renderBoard(); renderLayers(); renderCurrent(); } };
const pickKey = (e) => { const g = e.target.closest('.k'); if (g) { sel = +g.dataset.i; renderBoard(); renderCurrent(); } };
$('board').onclick = pickKey;
$('board').onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickKey(e); } };
$('palette').onclick = (e) => { if (e.target.dataset.kc) assign(+e.target.dataset.kc); };
$('assign').onclick = () => {
  const kc = parseInt($('hex').value, 16);
  kc >= 0 && kc <= 0xffff ? assign(kc) : fail('Mã keycode phải là số hex, ví dụ 0x0004.');
};
document.querySelector('.tabs').onclick = (e) => {
  const tab = e.target.dataset.tab; if (!tab) return;
  document.querySelectorAll('.tabs button').forEach((b) => b.setAttribute('aria-selected', String(b === e.target)));
  $('tab-keys').hidden = tab !== 'keys'; $('tab-light').hidden = tab !== 'light';
};
$('effects').onclick = (e) => { if (e.target.dataset.fx) { light.fx = +e.target.dataset.fx; setLight(LIGHT.effect, [light.fx]); } };
$('bright').oninput = () => { light.br = +$('bright').value; setLight(LIGHT.brightness, [light.br]); };
$('speed').oninput = () => { light.sp = +$('speed').value; setLight(LIGHT.speed, [light.sp]); };
const setColor = (hex) => { [light.h, light.s] = hexToHS(hex); setLight(LIGHT.color, [light.h, light.s]); };
$('color').oninput = () => setColor($('color').value);
$('swatches').insertAdjacentHTML('afterbegin', SWATCHES.map((c) => `<button style="background:${c}" data-c="${c}" aria-label="Màu ${c}"></button>`).join(''));
$('swatches').onclick = (e) => { if (e.target.dataset.c) setColor(e.target.dataset.c); };
$('save').onclick = async () => {
  if (!via) return fail('Kết nối bàn phím trước khi lưu.');
  try { await via.saveLight(); status('Đã lưu đèn vào bàn phím', 'live'); } catch (e) { fail(e); }
};

fillVariants();
useVariant(VARIANTS.some((v) => v.id === localStorage.variant) ? localStorage.variant : VARIANTS[0].id).catch(fail);
