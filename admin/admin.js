// Panel simple: edita data/content.json y sube fotos al repo usando la API de GitHub.
// No hay servidor: el token de GitHub vive cifrado (AES-GCM) en admin/key.json y
// sólo se descifra en el navegador con la contraseña. Dura lo que la pestaña (sessionStorage).
const $ = s => document.querySelector(s);
const API = 'https://api.github.com';
const JSON_PATH = 'data/content.json';
const KEY_PATH = 'admin/key.json';
const LABELS = { hero: 'Portada', about: 'Sobre mí' };
const MAX_SIDE = 2000; // px: las fotos se achican antes de subir para que el sitio cargue rápido
const ITER = 600000;   // PBKDF2: hace lento probar contraseñas por fuerza bruta

let repo = sessionStorage.getItem('pf_repo') || guessRepo();
let token = sessionStorage.getItem('pf_token') || '';
let data, sha;
const pending = {}; // path -> base64 de fotos nuevas aún no subidas
const preview = {}; // path -> dataURL para verlas antes de que GitHub Pages actualice

function guessRepo() {
  // usuario.github.io/repo/admin/ -> usuario/repo
  const m = location.hostname.match(/^(.+)\.github\.io$/);
  return m ? `${m[1]}/${location.pathname.split('/')[1]}` : '';
}

const b64ToText = b => new TextDecoder().decode(Uint8Array.from(atob(b.replace(/\n/g, '')), c => c.charCodeAt(0)));
const textToB64 = t => { let s = ''; new TextEncoder().encode(t).forEach(b => s += String.fromCharCode(b)); return btoa(s); };

async function gh(path, opts = {}) {
  const r = await fetch(`${API}/repos/${repo}/contents/${path}`, {
    ...opts,
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
  });
  if (!r.ok) throw new Error(`${r.status} ${(await r.json().catch(() => ({}))).message || ''}`);
  return r.json();
}

async function load() {
  const f = await gh(`${JSON_PATH}?t=${Date.now()}`);
  sha = f.sha;
  data = JSON.parse(b64ToText(f.content));
  $('#login').hidden = true;
  $('#editor').hidden = false;
  $('#logout').hidden = false;
  render();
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

function msg(el, t, cls = '') { $(el).textContent = t; $(el).className = 'msg ' + cls; }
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

// ---------- Fotos ----------
const src = p => preview[p] || (p ? `../${p}` : '');
const bg = p => p ? `background-image:url("${src(p)}")` : '';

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

async function addFiles(files) {
  const paths = [];
  for (const f of files) {
    const url = await readImage(f);
    const name = f.name.replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'foto';
    const path = `img/uploads/${Date.now()}-${name}.jpg`;
    preview[path] = url;
    pending[path] = url.split(',')[1];
    paths.push(path);
  }
  dirty();
  return paths;
}

// ---------- Render ----------
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function render() {
  $('#main-images').innerHTML = Object.keys(data.images).map(k => `
    <div class="slot">
      <span class="name">${LABELS[k] || k}</span>
      <div class="thumb" style='${bg(data.images[k])}'>${data.images[k] ? '' : 'Sin foto'}</div>
      <label class="pick">Cambiar foto<input type="file" accept="image/*" data-slot="${k}"></label>
    </div>`).join('');

  $('#cols').innerHTML = data.collections.map((c, i) => `
    <div class="col" data-i="${i}">
      <div class="tools">
        <button data-act="up" ${i ? '' : 'disabled'}>↑</button>
        <button data-act="down" ${i < data.collections.length - 1 ? '' : 'disabled'}>↓</button>
        <button data-act="del" class="danger">Eliminar</button>
      </div>
      <div class="grid2">
        <label>Nombre<input data-f="title" value="${esc(c.title)}"></label>
        <label>Año<input data-f="year" value="${esc(c.year)}"></label>
      </div>
      <label>Descripción<textarea data-f="description">${esc(c.description)}</textarea></label>
      <span class="name" style="font-size:.75rem;letter-spacing:.12em;text-transform:uppercase;color:#6d6862">Fotos (la marcada es la portada)</span>
      <div class="gallery">
        ${c.images.map((p, j) => `
          <div class="g ${(c.cover || c.images[0]) === p ? 'cover' : ''}" style='${bg(p)}'>
            <button class="rm" data-act="rm" data-j="${j}" title="Quitar">✕</button>
            <button class="cv" data-act="cover" data-j="${j}">Portada</button>
          </div>`).join('')}
        <label class="add">+ Agregar fotos<input type="file" accept="image/*" multiple data-add="${i}"></label>
      </div>
    </div>`).join('');
}

// Inputs de texto
$('#cols').addEventListener('input', e => {
  const f = e.target.dataset.f;
  if (!f) return;
  data.collections[e.target.closest('.col').dataset.i][f] = e.target.value;
  dirty();
});

// Botones de cada colección
$('#cols').addEventListener('click', e => {
  const act = e.target.dataset.act;
  if (!act) return;
  const i = +e.target.closest('.col').dataset.i;
  const cols = data.collections, c = cols[i], j = +e.target.dataset.j;
  if (act === 'del' && !confirm(`¿Eliminar "${c.title}"?`)) return;
  if (act === 'del') cols.splice(i, 1);
  if (act === 'up') [cols[i - 1], cols[i]] = [cols[i], cols[i - 1]];
  if (act === 'down') [cols[i + 1], cols[i]] = [cols[i], cols[i + 1]];
  if (act === 'cover') c.cover = c.images[j];
  if (act === 'rm') { if (c.cover === c.images[j]) c.cover = ''; c.images.splice(j, 1); }
  dirty(); render();
});

// Subida de fotos (portada/sobre mí y galerías)
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.type !== 'file' || !t.files.length) return;
  const paths = await addFiles(t.files);
  if (t.dataset.slot) data.images[t.dataset.slot] = paths[0];
  if (t.dataset.add) data.collections[t.dataset.add].images.push(...paths);
  render();
});

$('#add-col').onclick = () => {
  data.collections.push({ title: 'Nueva colección', year: String(new Date().getFullYear()), description: '', cover: '', images: [] });
  dirty(); render();
  $('#cols').lastElementChild.scrollIntoView({ behavior: 'smooth' });
};

// ---------- Guardar ----------
let changed = false;
function dirty() { changed = true; status('Hay cambios sin guardar.'); }
function status(t, cls = '') { $('#status').textContent = t; $('#status').className = 'msg ' + cls; }
addEventListener('beforeunload', e => { if (changed) e.preventDefault(); });

$('#save').onclick = async () => {
  const btn = $('#save');
  btn.disabled = true;
  try {
    // ponytail: las fotos quitadas quedan en img/uploads (no se borran del repo); borrarlas a mano si el repo crece mucho
    const used = JSON.stringify(data);
    const files = Object.keys(pending).filter(p => used.includes(p));
    for (const [n, p] of files.entries()) {
      status(`Subiendo foto ${n + 1} de ${files.length}…`);
      await gh(p, { method: 'PUT', body: JSON.stringify({ message: `Foto ${p}`, content: pending[p] }) });
      delete pending[p];
    }
    status('Guardando textos…');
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
