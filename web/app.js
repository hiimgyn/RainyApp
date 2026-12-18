import { Via, VID, USAGE_PAGE, USAGE, LIGHT, EFFECTS, VARIANTS, PID_MODE, kcName, keycodeGroups, parseLayout, hexToHS, hsToHex, codeToKc, kbBase } from './via.js';
import { LANGS, lang, setLang, t } from './i18n.js';

const $ = (id) => document.getElementById(id);
const U = 60, PAD = 0.45; // svg units per key, case border in keys
const SWATCHES = ['#ff2a2a', '#ff8a00', '#ffd400', '#3ddc4a', '#00c8ff', '#2b5fd9', '#9b4dff', '#ff3db8', '#ffffff'];
const DUR = [3.2, 2.4, 1.8, 1.2, 0.8]; // preview pulse per speed step

let via = null, def, layout, mode = 'usb', custom = false, km = null, layer = 0, sel = -1, hasLight = true, allFx = false;
let info = { pid: 0, proto: 0 };
let light = { br: 6, fx: 1, sp: 2, h: 0, s: 255 }; // preview before connecting
[light.h, light.s] = hexToHS('#3d6ef5');

// status keeps its i18n key so a language switch re-renders it
let last = ['st.idle', ''];
const status = (key, kind = '', ...args) => { last = [key, kind, ...args]; $('status').textContent = $('status').title = t(key, ...args); $('status').className = kind; };
const fail = (e) => status(String(e?.message || e), 'err');
const hex4 = (kc) => '0x' + kc.toString(16).padStart(4, '0');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const pct = (v, max) => `${Math.round((v / max) * 100)}%`;
const name = (kc) => kcName(kc, def.customKeycodes, kbBase(info.proto)); // custom keys sit where this firmware's protocol puts them
const fill = (el) => el.style.setProperty('--p', pct(el.value - el.min, el.max - el.min)); // filled part of a slider track

// ---- transports: send(Uint8Array(32)) -> Uint8Array(32), pid() -> productId ----
function tauriTransport() {
  const { invoke } = window.__TAURI__.core;
  return { send: async (b) => new Uint8Array(await invoke('hid_send', { data: [...b] })), pid: () => invoke('hid_pid') };
}
async function webhidTransport() {
  if (!navigator.hid) throw new Error('err.nohid');
  const [dev] = await navigator.hid.requestDevice({ filters: [{ vendorId: VID, usagePage: USAGE_PAGE, usage: USAGE }] });
  if (!dev) throw new Error('err.nodev');
  if (!dev.opened) await dev.open();
  return {
    pid: async () => dev.productId,
    send: (b) => new Promise((resolve, reject) => {
      const done = () => { clearTimeout(timer); dev.removeEventListener('inputreport', on); };
      const timer = setTimeout(() => { done(); reject(new Error('err.timeout')); }, 1000);
      const on = (e) => { done(); resolve(new Uint8Array(e.data.buffer)); };
      dev.addEventListener('inputreport', on);
      dev.sendReport(0, b).catch((e) => { done(); reject(e); });
    }),
  };
}

// ---- variant / definition ----
function fillVariants() {
  $('variant').innerHTML = VARIANTS.map((id) => `<option value="${id}">${t(`v.${id}`)}</option>`).join('')
    + `<option value="file">${t('variant.file')}</option>`;
  $('variant').value = custom ? 'file' : localStorage.variant;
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
    status('st.connecting');
    const tr = window.__TAURI__ ? tauriTransport() : await webhidTransport();
    via = new Via(tr);
    const [proto, pid] = [await via.protocol(), await tr.pid()];
    info = { pid, proto };
    mode = pid === 0x5088 ? '24g' : 'usb';
    if (custom) await readKeyboard(); else await useDef(await (await fetch(fileOf())).json());
    $('connect-t').dataset.i18n = 'reconnect'; $('connect-t').textContent = t('reconnect');
    if (proto < 11) return status('st.oldvia', 'err', proto); // VIA's own v11 and v12 keycode tables both work here
    status('st.live', 'live', PID_MODE[pid] || hex4(pid), proto);
  } catch (e) { via = null; km = null; info = { pid: 0, proto: 0 }; renderAll(); fail(e); }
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
const rectsOf = (k) => [[k.x, k.y, k.w, k.h], ...(k.w2 ? [[k.x + (k.x2 || 0), k.y + (k.y2 || 0), k.w2, k.h2]] : [])];
function renderBoard() {
  const W = Math.max(...layout.map((k) => k.x + k.w)), H = Math.max(...layout.map((k) => k.y + Math.max(k.h, (k.y2 || 0) + (k.h2 || 0))));
  const vw = (W + PAD * 2) * U, vh = (H + PAD * 2) * U;
  const on = hasLight && light.fx !== 0;
  const glow = `hsl(${(light.h / 255) * 360} ${(light.s / 255) * 100}% 60%)`;
  document.documentElement.style.setProperty('--glow', on ? glow : '#3d6ef5'); // ripples and effect icons follow the LEDs
  const r = (x, y, w, h, inset, rx, extra = '') =>
    `<rect x="${(x + PAD) * U + inset[0]}" y="${(y + PAD) * U + inset[1]}" width="${w * U - inset[0] - inset[2]}" height="${h * U - inset[1] - inset[3]}" rx="${rx}" ${extra}/>`;

  let glows = '', caps = '';
  layout.forEach((k, i) => {
    const mod = k.w > 1.2 || k.x >= 14.9 || i === 0 || (k.y >= 5 && k.x >= 12.9) || (k.y >= 4 && k.x >= 13.9); // Esc, mods, right column, arrows
    const kc = km?.[layer][k.row][k.col];
    const label = !kc ? '' : name(kc); // blank for KC_NO, like VIA
    glows += rectsOf(k).map(([x, y, w, h]) => r(x, y, w, h, [-3, -3, -3, -3], 9, `style="--d:${k.x}"`)).join('');
    caps += `<g class="k${mod ? ' mod' : ''}${i === sel ? ' on' : ''}" data-i="${i}" tabindex="0" role="button" aria-label="${esc(label || t('key.n', k.row, k.col))}">`
      + rectsOf(k).map(([x, y, w, h]) => r(x, y, w, h, [2, 2, 2, 2], 8, `fill="${mod ? '#bcc3d0' : '#d5dbe5'}"`)).join('')
      + rectsOf(k).map(([x, y, w, h]) => r(x, y, w, h, [6, 4, 6, 11], 6, `class="face" fill="${mod ? '#e4e8ef' : '#ffffff'}"`)).join('')
      + `<text x="${(k.x + PAD) * U + 12}" y="${(k.y + PAD) * U + 24}" font-size="${label.length > 6 && k.w < 1.5 ? 8.5 : label.length > 4 ? 11 : label.length > 2 ? 13 : 15}">${esc(label)}</text></g>`;
  });
  $('board').setAttribute('viewBox', `0 0 ${vw} ${vh}`);
  $('board').innerHTML = `
    <defs>
      <linearGradient id="alu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#525d73"/><stop offset="1" stop-color="#3a4357"/></linearGradient>
      <filter id="blur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="7"/></filter>
    </defs>
    <rect width="${vw}" height="${vh}" rx="24" fill="url(#alu)"/>
    <rect x="${PAD * U - 8}" y="${PAD * U - 8}" width="${W * U + 16}" height="${H * U + 16}" rx="12" fill="#2a3142"/>
    <g id="glow" class="${on ? 'fx' : ''}" filter="url(#blur)" fill="${glow}" opacity="${on ? 0.3 + (light.br / 9) * 0.6 : 0}" style="--dur:${DUR[light.sp] || 2}s">${glows}</g>
    ${caps}<g id="ripples"></g>`;
  $('hint').hidden = !!km;
}

// ---- typing feedback: the cap you press sinks, and a ripple in the LED colour spreads from it ----
const keysFor = (kc) => {
  if (!km) return [];
  for (const l of new Set([layer, 0])) { // what you see first, then the base layer you type on
    const hit = layout.flatMap((k, i) => (km[l][k.row][k.col] === kc ? [i] : []));
    if (hit.length) return hit;
  }
  return [];
};
function press(e, down) {
  if (e.target.closest?.('input, select, textarea')) return;
  const kc = codeToKc(e.code);
  if (kc === undefined) return;
  if (e.target === document.body && (e.code === 'Space' || e.code.startsWith('Arrow'))) e.preventDefault(); // don't scroll while testing
  for (const i of keysFor(kc)) {
    const g = $('board').querySelector(`.k[data-i="${i}"]`);
    g?.classList.toggle('down', down);
    if (!down || e.repeat) continue;
    const k = layout[i], cx = (k.x + PAD + k.w / 2) * U, cy = (k.y + PAD + k.h / 2) * U, rad = Math.min(k.w, k.h) * U * 0.42;
    const ring = `<circle cx="${cx}" cy="${cy}" r="${rad}"/>`;
    const fx = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    fx.innerHTML = ring + ring;
    $('ripples')?.append(fx);
    setTimeout(() => fx.remove(), 1000);
  }
}
addEventListener('keydown', (e) => press(e, true));
addEventListener('keyup', (e) => press(e, false));
addEventListener('blur', () => document.querySelectorAll('#board .k.down').forEach((g) => g.classList.remove('down')));

function renderLayers() {
  $('layers').innerHTML = (km || []).map((_, i) => `<button aria-pressed="${i === layer}" data-l="${i}">${t('layer', i)}</button>`).join('');
}
function renderDevice() {
  $('dev-model').textContent = custom ? 'JSON' : t(`v.${localStorage.variant}`).replace(/ \(.*\)/, '');
  $('dev-conn').textContent = info.pid ? t(PID_MODE[info.pid] || hex4(info.pid)) : '—';
  $('dev-via').textContent = info.proto ? `v${info.proto}` : '—';
}

// ---- key mapping ----
function renderCurrent() {
  const k = layout[sel], kc = k && km ? km[layer][k.row][k.col] : undefined;
  $('cap').textContent = kc === undefined ? '?' : name(kc);
  $('where').textContent = !km ? t('where.connect') : k ? t('where.key', k.row, k.col, layer) : t('where.pick');
  $('hex').value = kc === undefined ? '' : hex4(kc);
  document.querySelectorAll('#palette .chip').forEach((c) => c.setAttribute('aria-current', String(+c.dataset.kc === kc)));
}
function renderPalette() {
  const groups = keycodeGroups(def.customKeycodes, kbBase(info.proto));
  $('palette').innerHTML = groups.map(([title, list], g) => `
    <div class="group" data-g="${g}"><h3>${title}</h3><div class="chips">${list.map(([kc, n, hint]) =>
      `<button class="chip" data-kc="${kc}" title="${esc(hint || hex4(kc))}">${esc(n)}</button>`).join('')}</div></div>`).join('');
  $('cats').innerHTML = groups.map(([title, list], g) =>
    `<button data-g="${g}" aria-current="${g === 0}">${title}<span>${list.length}</span></button>`).join('');
  filterPalette();
}
function filterPalette() {
  const q = $('search').value.trim().toLowerCase();
  document.querySelectorAll('#palette .group').forEach((grp) => {
    let any = false;
    grp.querySelectorAll('.chip').forEach((c) => {
      const hit = !q || c.textContent.toLowerCase().includes(q) || c.title.toLowerCase().includes(q) || hex4(+c.dataset.kc).includes(q);
      c.hidden = !hit; any ||= hit;
    });
    grp.hidden = !any;
  });
}
async function assign(kc) {
  const k = layout[sel];
  if (!via || !km) return fail('err.connect');
  if (!k) return fail('err.pick');
  try {
    await via.setKey(layer, k.row, k.col, kc);
    km[layer][k.row][k.col] = kc;
    status('st.assigned', 'live', name(kc));
    sel = (sel + 1) % layout.length; // next key, like VIA
    renderBoard(); renderCurrent();
  } catch (e) { fail(e); }
}

// ---- lighting ----
function renderLight() {
  $('lightui').hidden = !hasLight;
  $('nolight').hidden = hasLight;
  $('nolight').textContent = t('nolight');
  $('effects').classList.toggle('all', allFx);
  $('effects').innerHTML = EFFECTS.map((n, i) =>
    `<button class="fx${i ? '' : ' off'}" data-fx="${i}" aria-current="${i === light.fx}"><i style="--a:${i * 47}deg"></i>${i ? n : t('fx.off')}</button>`).join('');
  $('more').textContent = t(allFx ? 'less' : 'more');
  const hex = hsToHex(light.h, light.s);
  $('color').value = hex;
  if (document.activeElement !== $('hexcolor')) $('hexcolor').value = hex.toUpperCase();
  document.documentElement.style.setProperty('--hue', hsToHex(light.h, 255));
  $('hue').value = light.h; $('huev').textContent = `${Math.round((light.h / 255) * 360)}°`;
  $('sat').value = light.s; $('satv').textContent = pct(light.s, 255);
  $('bright').value = light.br; $('brightv').textContent = pct(light.br, 9); fill($('bright'));
  $('speed').value = light.sp; $('speedv').textContent = pct(light.sp, 4); fill($('speed'));
}
async function setLight(id, vals) {
  renderBoard(); renderLight();
  if (via) try { await via.setLight(id, ...vals); } catch (e) { fail(e); }
}

function renderAll() { renderBoard(); renderLayers(); renderPalette(); renderCurrent(); renderLight(); renderDevice(); }

// ---- events ----
// a mouse click must not leave focus on a button, or typing Space/Enter to test keys would press it again
const unfocus = (e) => { if (e.detail) e.target.closest('button')?.blur(); };
$('connect').onclick = connect;
$('variant').onchange = (e) => useVariant(e.target.value).catch(fail);
$('jsonfile').onchange = async (e) => {
  try { custom = true; await useDef(JSON.parse(await e.target.files[0].text())); status('st.file', '', e.target.files[0].name); }
  catch (err) { fail(err); }
  $('variant').value = custom ? 'file' : localStorage.variant || VARIANTS[0];
};
$('layers').onclick = (e) => { if (e.target.dataset.l) { unfocus(e); layer = +e.target.dataset.l; renderBoard(); renderLayers(); renderCurrent(); } };
const pickKey = (e) => { const g = e.target.closest('.k'); if (g) { sel = +g.dataset.i; renderBoard(); renderCurrent(); } };
$('board').onclick = pickKey;
$('board').onkeydown = (e) => { if (e.target.closest('.k') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pickKey(e); } };
$('palette').onclick = (e) => { if (e.target.dataset.kc) { unfocus(e); assign(+e.target.dataset.kc); } };
$('search').oninput = filterPalette;
$('cats').onclick = (e) => {
  const b = e.target.closest('button'); if (!b) return;
  unfocus(e);
  document.querySelectorAll('#cats button').forEach((x) => x.setAttribute('aria-current', String(x === b)));
  $('palette').scrollTo({ top: $('palette').querySelector(`.group[data-g="${b.dataset.g}"]`).offsetTop - 18 });
};
$('assign').onclick = (e) => {
  unfocus(e);
  const kc = parseInt($('hex').value, 16);
  kc >= 0 && kc <= 0xffff ? assign(kc) : fail('err.hex');
};
$('nav').onclick = (e) => {
  const b = e.target.closest('button'); if (!b) return;
  unfocus(e);
  document.querySelectorAll('#nav button').forEach((x) => x.setAttribute('aria-current', String(x === b)));
  $(b.dataset.go).scrollIntoView({ behavior: 'smooth', block: 'start' });
};
$('effects').onclick = (e) => {
  const b = e.target.closest('[data-fx]'); if (!b) return;
  unfocus(e); light.fx = +b.dataset.fx; setLight(LIGHT.effect, [light.fx]);
};
$('more').onclick = (e) => { unfocus(e); allFx = !allFx; renderLight(); };
$('bright').oninput = () => { light.br = +$('bright').value; setLight(LIGHT.brightness, [light.br]); };
$('speed').oninput = () => { light.sp = +$('speed').value; setLight(LIGHT.speed, [light.sp]); };
const setHS = (h, s) => { [light.h, light.s] = [h, s]; setLight(LIGHT.color, [h, s]); };
const setColor = (hex) => setHS(...hexToHS(hex));
$('hue').oninput = () => setHS(+$('hue').value, light.s);
$('sat').oninput = () => setHS(light.h, +$('sat').value);
$('color').oninput = () => setColor($('color').value);
$('hexcolor').onchange = () => {
  const v = $('hexcolor').value.trim().replace(/^#?/, '#');
  /^#[0-9a-f]{6}$/i.test(v) ? setColor(v.toLowerCase()) : renderLight();
};
$('swatches').innerHTML = SWATCHES.map((c) => `<button style="background:${c}" data-c="${c}"></button>`).join('');
$('swatches').onclick = (e) => { if (e.target.dataset.c) { unfocus(e); setColor(e.target.dataset.c); } };
$('save').onclick = async (e) => {
  unfocus(e);
  if (!via) return fail('err.save');
  try { await via.saveLight(); status('st.saved', 'live'); } catch (err) { fail(err); }
};

// ---- language: static text carries data-i18n / data-i18n-title / data-i18n-label / data-i18n-ph ----
function applyLang(l) {
  setLang(l); localStorage.lang = lang; document.documentElement.lang = lang;
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.innerHTML = t(el.dataset.i18n); });
  document.querySelectorAll('[data-i18n-title]').forEach((el) => { el.title = t(el.dataset.i18nTitle); });
  document.querySelectorAll('[data-i18n-label]').forEach((el) => el.setAttribute('aria-label', t(el.dataset.i18nLabel)));
  document.querySelectorAll('[data-i18n-ph]').forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
  document.querySelectorAll('#swatches button').forEach((b) => b.setAttribute('aria-label', t('swatch', b.dataset.c)));
  $('lang').innerHTML = LANGS.map((x) => `<button aria-pressed="${x === lang}" data-lang="${x}">${x.toUpperCase()}</button>`).join('');
  status(...last);
  fillVariants();
  if (def) renderAll();
}
$('lang').onclick = (e) => { if (e.target.dataset.lang) { unfocus(e); applyLang(e.target.dataset.lang); } };

// ---- desktop auto-update: GitHub Releases' latest.json, signed with the release key ----
async function checkUpdate() {
  const up = await window.__TAURI__.updater.check().catch(() => null); // offline or no release yet: stay quiet
  if (!up) return;
  const said = () => { $('upd-t').textContent = t('upd.avail', up.version); };
  said(); $('update').hidden = false;
  $('upd-later').onclick = () => { $('update').hidden = true; };
  $('upd-go').onclick = async () => {
    $('upd-go').disabled = $('upd-later').disabled = true;
    let total = 0, got = 0;
    try {
      await up.downloadAndInstall((ev) => {
        if (ev.event === 'Started') total = ev.data.contentLength || 0;
        if (ev.event === 'Progress') { got += ev.data.chunkLength; $('upd-t').textContent = t('upd.dl', total ? pct(got, total) : ''); }
      });
      await window.__TAURI__.process.relaunch();
    } catch (e) { said(); $('upd-go').disabled = $('upd-later').disabled = false; fail(e); }
  };
}

applyLang(localStorage.lang || (navigator.language.startsWith('vi') ? 'vi' : 'en'));
if (window.__TAURI__?.updater) checkUpdate();
localStorage.variant = VARIANTS.includes(localStorage.variant) ? localStorage.variant : VARIANTS[0];
useVariant(localStorage.variant).then(() => window.__TAURI__ && connect()).catch(fail); // desktop needs no permission prompt
