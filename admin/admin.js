// Panel: edita TODO data/content.json (textos, fotos, colores, fuentes, orden de secciones)
// y lo publica en GitHub con la API. No hay servidor: el token de GitHub vive cifrado
// (AES-GCM) en admin/key.json y sólo se descifra en el navegador con la contraseña.
const $ = s => document.querySelector(s);
const API = 'https://api.github.com';
const JSON_PATH = 'data/content.json';
const KEY_PATH = 'admin/key.json';
const MAX_SIDE = 2000; // px: las fotos se achican antes de subir para que el sitio cargue rápido
const ITER = 600000;   // PBKDF2: hace lento probar contraseñas por fuerza bruta

// ---------- Qué se puede editar ----------
// Campo: [clave, etiqueta, tipo, extra]. Tipos: text, textarea, image, gallery, color, select, check, list.
const BG = [['light', 'Claro'], ['alt', 'Alterno'], ['accent', 'Acento'], ['dark', 'Oscuro']];
const FONTS = {
  display: ['Italiana', 'Bodoni Moda', 'Playfair Display', 'Cormorant Garamond', 'Cinzel', 'Marcellus', 'Gilda Display', 'Forum', 'Tenor Sans', 'Josefin Sans', 'Montserrat', 'Syne', 'Poiret One'],
  script: ['Allura', 'Great Vibes', 'Parisienne', 'Pinyon Script', 'Mrs Saint Delafield', 'Italianno', 'Monsieur La Doulaise', 'Dancing Script', 'Sacramento', 'Alex Brush'],
  body: ['Cormorant Garamond', 'EB Garamond', 'Lora', 'Libre Baskerville', 'Crimson Pro', 'Playfair Display', 'Jost', 'Montserrat', 'Inter', 'Lato'],
  label: ['Jost', 'Montserrat', 'Inter', 'Raleway', 'Work Sans', 'Josefin Sans', 'Tenor Sans', 'Lato'],
};
const opts = list => list.map(f => [f, f]);
// Portada de cada colección (el primer valor es el que se usa si no se eligió nada)
const SHAPES = [['vertical', 'Vertical'], ['horizontal', 'Horizontal'], ['square', 'Cuadrada'], ['original', 'Original (sin recortar)']];
const SIZES = [['medium', 'Mediano (2 por fila)'], ['small', 'Chico (3 por fila)'], ['large', 'Grande'], ['full', 'Ancho completo']];
const POS = [['center', 'Centro'], ['top', 'Arriba'], ['bottom', 'Abajo']];
const EM = 'Tip: *palabra* entre asteriscos = cursiva.';

const SITE = [
  ['name', 'Nombre (menú y pie)', 'text'],
  ['title', 'Título de la pestaña / Google', 'text'],
  ['description', 'Descripción para Google', 'textarea'],
  ['footerScript', 'Frase en cursiva del pie', 'text'],
];
const COLORS = [
  ['bg', 'Fondo claro', 'color'], ['alt', 'Fondo alterno', 'color'], ['accent', 'Acento', 'color'],
  ['soft', 'Suave', 'color'], ['dark', 'Fondo oscuro', 'color'], ['text', 'Texto', 'color'], ['muted', 'Texto secundario', 'color'],
];
const FONT_FIELDS = [
  ['display', 'Títulos', 'select', opts(FONTS.display)],
  ['script', 'Cursiva', 'select', opts(FONTS.script)],
  ['body', 'Texto', 'select', opts(FONTS.body)],
  ['label', 'Etiquetas y menú', 'select', opts(FONTS.label)],
];
const COMMON = [
  ['visible', 'Mostrar esta sección', 'check'],
  ['nav', 'Nombre en el menú (vacío = no aparece en el menú)', 'text'],
  ['bg', 'Fondo', 'select', BG],
];
const TYPES = {
  hero: { name: 'Portada', fields: [
    ['first', 'Nombre', 'text'], ['last', 'Apellido', 'text'],
    ['script', 'Frase en cursiva', 'text'], ['subtitle', 'Subtítulo', 'text'], ['image', 'Foto', 'image']] },
  marquee: { name: 'Franja animada', fields: [
    ['items', 'Palabras', 'list', [['text', 'Palabra', 'text']]]] },
  about: { name: 'Texto con foto', fields: [
    ['quote', 'Frase destacada (opcional)', 'text', EM], ['label', 'Etiqueta', 'text'], ['title', 'Título', 'text', EM],
    ['text', 'Texto (dejá una línea en blanco entre párrafos)', 'textarea'], ['image', 'Foto (opcional)', 'image']] },
  skills: { name: 'Dos listas (formación / herramientas)', fields: [
    ['leftLabel', 'Título lista izquierda', 'text'],
    ['left', 'Lista izquierda', 'list', [['title', 'Título', 'text'], ['detail', 'Detalle', 'text']]],
    ['rightLabel', 'Título lista derecha', 'text'],
    ['right', 'Lista derecha', 'list', [['title', 'Título', 'text'], ['detail', 'Detalle', 'text']]]] },
  collections: { name: 'Colecciones', fields: [
    ['bigTitle', 'Título grande', 'text'],
    ['items', 'Colecciones', 'list', [['title', 'Nombre', 'text'], ['year', 'Año', 'text'],
      ['description', 'Descripción', 'textarea'],
      ['shape', 'Formato de la portada', 'select', SHAPES], ['size', 'Tamaño', 'select', SIZES], ['pos', 'Encuadre', 'select', POS],
      ['images', 'Fotos (la marcada es la portada)', 'gallery']]]] },
  experience: { name: 'Experiencia', fields: [
    ['label', 'Etiqueta', 'text'], ['title', 'Título', 'text'],
    ['items', 'Trabajos', 'list', [['year', 'Fecha', 'text'], ['title', 'Lugar / puesto', 'text'], ['text', 'Descripción', 'textarea']]]] },
  contact: { name: 'Contacto', fields: [
    ['label', 'Etiqueta', 'text'], ['title', 'Título', 'text'], ['subtitle', 'Frase en cursiva', 'text'],
    ['items', 'Datos', 'list', [['label', 'Tipo (Email, WhatsApp…)', 'text'], ['text', 'Texto visible', 'text'],
      ['url', 'Link (mailto:…, https://wa.me/…, vacío = sin link)', 'text']]]] },
};

// ---------- Estado ----------
let repo = sessionStorage.getItem('pf_repo') || guessRepo();
let token = sessionStorage.getItem('pf_token') || '';
let data, sha;
const pending = new Map(); // path -> base64 de fotos nuevas aún no subidas
const preview = new Map(); // path -> dataURL para verlas antes de publicar
const openSet = new WeakSet(); // bloques abiertos (sobrevive al re-render)
let listSchemas = {};

function guessRepo() {
  const m = location.hostname.match(/^(.+)\.github\.io$/);
  return m ? `${m[1]}/${location.pathname.split('/')[1]}` : '';
}

// ---------- Utilidades ----------
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const b64ToText = b => new TextDecoder().decode(Uint8Array.from(atob(b.replace(/\n/g, '')), c => c.charCodeAt(0)));
const textToB64 = t => { let s = ''; new TextEncoder().encode(t).forEach(b => s += String.fromCharCode(b)); return btoa(s); };
const keys = p => p.split('.');
const get = p => keys(p).reduce((o, k) => o?.[k], data);
const parentOf = p => keys(p).slice(0, -1).join('.');
function set(p, v) { const k = keys(p); get(k.slice(0, -1).join('.'))[k.at(-1)] = v; }
const src = p => preview.get(p) || (p ? `../${p}` : '');
const bg = p => p ? `background-image:url('${src(p)}')` : '';
function msg(el, t, cls = '') { $(el).textContent = t; $(el).className = 'msg ' + cls; }

async function gh(path, opts = {}) {
  const r = await fetch(`${API}/repos/${repo}/contents/${path}`, {
    ...opts,
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
  });
  if (!r.ok) throw new Error(`${r.status} ${(await r.json().catch(() => ({}))).message || ''}`);
  return r.json();
}

// ---------- Cifrado del token ----------
const toB64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const fromB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function deriveKey(pass, salt) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ITER, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function encryptToken(tok, pass, repoName) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await deriveKey(pass, salt), new TextEncoder().encode(tok));
  return { repo: repoName, iter: ITER, salt: toB64(salt), iv: toB64(iv), data: toB64(ct) };
}
async function decryptToken(k, pass) {
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(k.iv) }, await deriveKey(pass, fromB64(k.salt)), fromB64(k.data));
  return new TextDecoder().decode(pt);
}

// ---------- Ingreso ----------
async function load() {
  const f = await gh(`${JSON_PATH}?t=${Date.now()}`);
  sha = f.sha;
  data = JSON.parse(b64ToText(f.content));
  $('#login').hidden = true;
  $('#editor').hidden = false;
  $('#logout').hidden = false;
  render();
  $('#frame').src = '../?preview=1';
}
function remember() { sessionStorage.setItem('pf_repo', repo); sessionStorage.setItem('pf_token', token); }

$('#repo').value = repo;

$('#login-form').onsubmit = async e => {
  e.preventDefault();
  msg('#login-msg', 'Verificando…');
  const k = await fetch(`key.json?t=${Date.now()}`).then(r => r.ok ? r.json() : null).catch(() => null);
  if (!k) return msg('#login-msg', 'Todavía no hay contraseña configurada (o GitHub aún está publicándola: esperá 1–2 min).', 'err');
  try {
    token = await decryptToken(k, $('#pass').value);
  } catch {
    return msg('#login-msg', 'Contraseña incorrecta.', 'err');
  }
  repo = k.repo;
  try { await load(); remember(); }
  catch (err) { msg('#login-msg', 'La contraseña es correcta pero GitHub rechazó el token (' + err.message + '). ¿Venció? Configurá uno nuevo abajo.', 'err'); }
};

$('#setup-form').onsubmit = async e => {
  e.preventDefault();
  const pass = $('#newpass').value;
  if (pass !== $('#newpass2').value) return msg('#setup-msg', 'Las contraseñas no coinciden.', 'err');
  repo = $('#repo').value.trim();
  token = $('#token').value.trim();
  msg('#setup-msg', 'Guardando…');
  try {
    await load(); // valida repo y token antes de guardar nada
    const key = await encryptToken(token, pass, repo);
    const old = await gh(`${KEY_PATH}?t=${Date.now()}`).catch(() => null);
    await gh(KEY_PATH, { method: 'PUT', body: JSON.stringify({ message: 'Actualizar contraseña del panel', content: textToB64(JSON.stringify(key, null, 2) + '\n'), sha: old?.sha }) });
    remember();
  } catch (err) {
    $('#login').hidden = false; $('#editor').hidden = true;
    msg('#setup-msg', 'No se pudo: ' + err.message + '. Revisá el repositorio y el token.', 'err');
  }
};

$('#logout').onclick = () => { sessionStorage.clear(); location.reload(); };
if (repo && token) load().catch(() => {});

// ---------- Formulario (se arma solo a partir de los esquemas de arriba) ----------
function field([key, label, type, extra], obj, path) {
  const p = `${path}.${key}`, v = obj[key];
  const hint = typeof extra === 'string' ? `<p class="hint">${extra}</p>` : '';
  switch (type) {
    case 'text': return `<label>${label}<input data-path="${p}" value="${esc(v)}"></label>${hint}`;
    case 'textarea': return `<label>${label}<textarea data-path="${p}">${esc(v)}</textarea></label>${hint}`;
    case 'color': return `<label>${label}<input type="color" data-path="${p}" value="${esc(v)}"></label>`;
    case 'check': return `<label class="check"><input type="checkbox" data-path="${p}" ${v !== false ? 'checked' : ''}>${label}</label>`;
    case 'select': return `<label>${label}<select data-path="${p}">${extra.map(([val, name]) =>
      `<option value="${esc(val)}" ${val === v ? 'selected' : ''}>${esc(name)}</option>`).join('')}</select></label>`;
    case 'image': return `
      <label>${label}</label>
      <div class="slot">
        <div class="thumb" style="${bg(v)}">${v ? '' : 'Sin foto'}</div>
        <div class="btns">
          <label class="pick">Cambiar foto<input type="file" accept="image/*" data-file="image" data-path="${p}"></label>
          ${v ? `<button class="mini" data-act="clear" data-path="${p}">Quitar</button>` : ''}
        </div>
      </div>`;
    case 'gallery': {
      const cover = obj.cover || (v || [])[0];
      return `<label>${label}</label><div class="gallery">
        ${(v || []).map((img, i) => `
          <div class="g ${img === cover ? 'cover' : ''}" style="${bg(img)}">
            <button class="rm" data-act="rmg" data-path="${p}" data-i="${i}" title="Quitar">✕</button>
            <button class="cv" data-act="cover" data-path="${p}" data-i="${i}">Portada</button>
          </div>`).join('')}
        <label class="add">+ Fotos<input type="file" accept="image/*" multiple data-file="gallery" data-path="${p}"></label>
      </div>`;
    }
    case 'list': {
      listSchemas[p] = extra;
      const arr = v || [];
      return `<h3>${label}</h3><div class="list">
        ${arr.map((it, i) => `
          <div class="item">
            ${extra.map(f => field(f, it, `${p}.${i}`)).join('')}
            <div class="item__tools">${tools(p, i, arr.length)}</div>
          </div>`).join('')}
        <button class="mini" data-act="add" data-path="${p}">+ Agregar</button>
      </div>`;
    }
  }
}
const tools = (p, i, n) => `
  <button class="mini" data-act="up" data-path="${p}" data-i="${i}" ${i ? '' : 'disabled'} title="Subir">↑</button>
  <button class="mini" data-act="down" data-path="${p}" data-i="${i}" ${i < n - 1 ? '' : 'disabled'} title="Bajar">↓</button>
  <button class="mini danger" data-act="del" data-path="${p}" data-i="${i}" title="Eliminar">✕</button>`;

const block = (obj, title, sub, body, extraCls = '', head = '') => `
  <details class="sec ${extraCls}" ${openSet.has(obj) ? 'open' : ''}>
    <summary><span class="t">${title}${sub ? `<small>${esc(sub)}</small>` : ''}</span>${head}</summary>
    <div class="body">${body}</div>
  </details>`;

function render() {
  listSchemas = {};
  data.theme ??= { colors: {}, fonts: {} };
  data.site ??= {};
  const n = data.sections.length;
  $('#form').innerHTML = `
    ${block(data.site, 'Datos generales', '', SITE.map(f => field(f, data.site, 'site')).join(''))}
    ${block(data.theme, 'Colores y tipografías', '', `
      <h3>Colores</h3><div class="colors">${COLORS.map(f => field(f, data.theme.colors, 'theme.colors')).join('')}</div>
      <h3>Tipografías</h3><div class="grid2">${FONT_FIELDS.map(f => field(f, data.theme.fonts, 'theme.fonts')).join('')}</div>`)}
    <h2 style="margin:1.4rem 0 .6rem">Secciones <small class="hint">(en el orden de la página)</small></h2>
    ${data.sections.map((s, i) => {
      const t = TYPES[s.type];
      if (!t) return '';
      const p = `sections.${i}`;
      return block(s, t.name, s.nav, `
        <div class="grid2">${COMMON.slice(1).map(f => field(f, s, p)).join('')}</div>
        ${field(COMMON[0], s, p)}
        ${t.fields.map(f => field(f, s, p)).join('')}`,
        s.visible === false ? 'off' : '', tools('sections', i, n));
    }).join('')}
    <div class="addsec">
      <select id="newtype">${Object.entries(TYPES).map(([k, t]) => `<option value="${k}">${t.name}</option>`).join('')}</select>
      <button data-act="addsec">+ Agregar sección</button>
    </div>`;
  // vincular cada <details> con su objeto para recordar si estaba abierto
  const objs = [data.site, data.theme, ...data.sections.filter(s => TYPES[s.type])];
  document.querySelectorAll('#form > details').forEach((d, i) => { d._obj = objs[i]; });
}

function blank(schema) {
  const o = {};
  for (const [k, , type] of schema) o[k] = type === 'list' || type === 'gallery' ? [] : type === 'check' ? true : '';
  return o;
}

// ---------- Eventos del formulario ----------
const form = $('#form');
form.addEventListener('toggle', e => {
  const o = e.target._obj;
  if (o) e.target.open ? openSet.add(o) : openSet.delete(o);
}, true);

form.addEventListener('input', e => {
  const p = e.target.dataset.path;
  if (!p || e.target.type === 'file') return;
  set(p, e.target.type === 'checkbox' ? e.target.checked : e.target.value);
  dirty();
});
form.addEventListener('change', e => {
  if (e.target.matches('select[data-path], input[type=checkbox]')) render(); // actualiza títulos/estado
});

form.addEventListener('click', e => {
  const b = e.target.closest('button[data-act]');
  if (!b) return;
  e.preventDefault(); // que los botones del título no abran/cierren el bloque
  const { act, path: p } = b.dataset, i = +b.dataset.i;
  const arr = p && get(p);
  if (act === 'del' && !confirm(p === 'sections' ? '¿Eliminar esta sección completa?' : '¿Eliminar este elemento?')) return;
  if (act === 'del') arr.splice(i, 1);
  if (act === 'up') [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]];
  if (act === 'down') [arr[i + 1], arr[i]] = [arr[i], arr[i + 1]];
  if (act === 'add') arr.push(blank(listSchemas[p]));
  if (act === 'clear') set(p, '');
  if (act === 'cover') get(parentOf(p)).cover = arr[i];
  if (act === 'rmg') { const it = get(parentOf(p)); if (it.cover === arr[i]) it.cover = ''; arr.splice(i, 1); }
  if (act === 'addsec') {
    const type = $('#newtype').value;
    const s = { type, visible: true, nav: '', bg: 'light', ...blank(TYPES[type].fields) };
    data.sections.push(s);
    openSet.add(s);
  }
  dirty(); render();
});

// ---------- Fotos ----------
function readImage(file) {
  return new Promise((ok, fail) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, MAX_SIDE / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      ok(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = fail;
    img.src = URL.createObjectURL(file);
  });
}

form.addEventListener('change', async e => {
  const t = e.target;
  if (t.type !== 'file' || !t.files.length) return;
  status('Procesando fotos…');
  const paths = [];
  for (const f of t.files) {
    const url = await readImage(f);
    const name = f.name.replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'foto';
    const p = `img/uploads/${Date.now()}-${paths.length}-${name}.jpg`;
    preview.set(p, url);
    pending.set(p, url.split(',')[1]);
    paths.push(p);
  }
  if (t.dataset.file === 'image') set(t.dataset.path, paths[0]);
  else get(t.dataset.path).push(...paths);
  dirty(); render();
});

// ---------- Vista previa en vivo ----------
const frame = $('#frame');
let previewTimer;
function sendPreview() {
  clearTimeout(previewTimer);
  previewTimer = setTimeout(() => {
    const d = JSON.parse(JSON.stringify(data, (k, v) => typeof v === 'string' && preview.has(v) ? preview.get(v) : v));
    frame.contentWindow?.postMessage({ type: 'preview', data: d }, location.origin);
  }, 250);
}
addEventListener('message', e => { if (e.origin === location.origin && e.data?.type === 'ready') sendPreview(); });
// La vista previa se dibuja al ancho real (1280 compu / 390 celular) y se achica para entrar
let frameW = 1280;
function fit() {
  const box = $('.stage'), s = Math.min(1, box.clientWidth / frameW);
  frame.style.width = frameW + 'px';
  frame.style.height = box.clientHeight / s + 'px';
  frame.style.transform = `translateX(-50%) scale(${s})`;
}
new ResizeObserver(fit).observe($('.stage'));
document.querySelector('.sizes').onclick = e => {
  const b = e.target.closest('button');
  if (!b) return;
  document.querySelectorAll('.sizes button').forEach(x => x.classList.toggle('on', x === b));
  frameW = +b.dataset.w;
  fit();
};

// ---------- Guardar ----------
let changed = false;
function dirty() { changed = true; status('Hay cambios sin guardar.'); sendPreview(); }
function status(t, cls = '') { msg('#status', t, cls); }
addEventListener('beforeunload', e => { if (changed) e.preventDefault(); });

$('#save').onclick = async () => {
  const btn = $('#save');
  btn.disabled = true;
  try {
    // ponytail: las fotos quitadas quedan en img/uploads (no se borran del repo); borrarlas a mano si el repo crece mucho
    const used = JSON.stringify(data);
    const files = [...pending.keys()].filter(p => used.includes(p));
    for (const [n, p] of files.entries()) {
      status(`Subiendo foto ${n + 1} de ${files.length}…`);
      await gh(p, { method: 'PUT', body: JSON.stringify({ message: `Foto ${p}`, content: pending.get(p) }) });
      pending.delete(p);
    }
    status('Guardando…');
    const r = await gh(JSON_PATH, {
      method: 'PUT',
      body: JSON.stringify({ message: 'Actualizar contenido desde el panel', content: textToB64(JSON.stringify(data, null, 2) + '\n'), sha }),
    });
    sha = r.content.sha;
    changed = false;
    status('¡Publicado! El sitio se actualiza en 1–2 minutos.', 'ok');
  } catch (e) {
    status('Error al guardar: ' + e.message + (e.message.startsWith('409') ? ' (otro cambio se guardó antes: recargá la página)' : ''), 'err');
  } finally {
    btn.disabled = false;
  }
};
