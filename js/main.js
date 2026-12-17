// Todo el sitio se arma desde data/content.json (lo edita el panel /admin).
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = s => esc(s).replace(/\*(.+?)\*/g, '<em>$1</em>'); // *texto* = cursiva
const paras = s => String(s ?? '').split(/\n\s*\n/).filter(p => p.trim())
  .map(p => `<p class="reveal">${fmt(p.trim()).replace(/\n/g, '<br>')}</p>`).join('');
const link = u => !u ? '' : /^(https?:|mailto:|tel:)/i.test(u) ? u : 'https://' + u;
const slug = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const BGS = ['light', 'alt', 'accent', 'dark'];
const SHAPES = ['vertical', 'horizontal', 'square', 'original'];
const SIZES = ['medium', 'small', 'large', 'full'];
const POS = ['center', 'top', 'bottom'];
const PREVIEW = new URLSearchParams(location.search).has('preview'); // vista previa dentro del panel

// ---------- Plantillas de cada tipo de sección ----------
const img = (src, alt, cls = '') => src ? `<figure class="${cls} img-reveal"><img src="${esc(src)}" alt="${esc(alt)}" class="parallax" loading="lazy"></figure>` : '';
const label = s => s ? `<span class="label reveal">${esc(s)}</span>` : '';

const T = {
  hero: s => `
    <div class="hero__text">
      <h1 class="hero__title"><span class="split">${esc(s.first)}</span><span class="split">${esc(s.last)}</span></h1>
      ${s.script ? `<p class="hero__script reveal" style="--d:.9s">${esc(s.script)}</p>` : ''}
      ${s.subtitle ? `<p class="hero__sub label reveal" style="--d:1.1s">${esc(s.subtitle)}</p>` : ''}
    </div>
    ${img(s.image, `${s.first} ${s.last}`, 'hero__img')}`,

  marquee: s => {
    const words = (s.items || []).map(i => `<span>${esc(i.text)}</span>`).join('');
    return `<div class="marquee__track" aria-hidden="true">${words}${words}</div>`;
  },

  about: s => `
    ${s.quote ? `<p class="quote reveal">${fmt(s.quote)}</p>` : ''}
    <div class="about__grid${s.image ? '' : ' no-img'}">
      ${img(s.image, s.title, 'about__img')}
      <div class="about__text">
        ${label(s.label)}
        ${s.title ? `<h2 class="h2 reveal">${fmt(s.title)}</h2>` : ''}
        ${paras(s.text)}
      </div>
    </div>`,

  skills: s => ['left', 'right'].map(k => `
    <div class="skills__col">
      ${label(s[k + 'Label'])}
      <ol class="${k === 'left' ? 'roman' : 'tools'}">
        ${(s[k] || []).map(i => `<li class="reveal"><span>${esc(i.title)}</span><small>${esc(i.detail)}</small></li>`).join('')}
      </ol>
    </div>`).join(''),

  collections: (s, si) => `
    ${s.bigTitle ? `<h2 class="sr-only">${esc(s.bigTitle)}</h2><div class="big-title" aria-hidden="true"><span>${esc(s.bigTitle)}</span><span>${esc(s.bigTitle)}</span></div>` : ''}
    <div class="collections__grid">
      ${(s.items || []).map((c, i) => {
        const cover = c.cover || (c.images || [])[0];
        const shape = SHAPES.includes(c.shape) ? c.shape : 'vertical';
        const size = SIZES.includes(c.size) ? c.size : 'medium';
        const pos = POS.includes(c.pos) ? c.pos : 'center';
        return `
        <button class="card reveal shape-${shape} size-${size} pos-${pos}" data-s="${si}" data-i="${i}">
          <div class="card__img img-reveal">${cover ? `<img src="${esc(cover)}" alt="${esc(c.title)}" loading="lazy">` : `<span class="ph">${esc(c.title)}</span>`}</div>
          <div class="card__meta"><h3>${esc(c.title)}</h3><span class="label">${esc(c.year)}</span></div>
          ${c.description ? `<p>${esc(c.description)}</p>` : ''}
        </button>`;
      }).join('')}
    </div>`,

  experience: s => `
    <div class="exp__head">${label(s.label)}${s.title ? `<h2 class="h2 reveal">${fmt(s.title)}</h2>` : ''}</div>
    <div class="exp__list">
      ${(s.items || []).map(i => `
        <article class="exp__item reveal">
          <span class="exp__year">${esc(i.year)}</span>
          <div><h3>${esc(i.title)}</h3><p>${fmt(i.text)}</p></div>
        </article>`).join('')}
    </div>`,

  contact: s => `
    ${label(s.label)}
    <h2 class="contact__title reveal">${esc(s.title)}${s.subtitle ? ` <em>${esc(s.subtitle)}</em>` : ''}</h2>
    <div class="contact__links">
      ${(s.items || []).map(i => {
        const u = link(i.url);
        const inner = `<small>${esc(i.label)}</small>${esc(i.text)}`;
        return u
          ? `<a class="reveal" href="${esc(u)}"${/^https?:/i.test(u) ? ' target="_blank" rel="noopener"' : ''}>${inner}</a>`
          : `<p class="reveal">${inner}</p>`;
      }).join('')}
    </div>`,
};

// ---------- Tema (colores y tipografías) ----------
function applyTheme(t = {}) {
  const st = document.documentElement.style;
  for (const [k, v] of Object.entries(t.colors || {})) if (/^#[0-9a-f]{6}$/i.test(v)) st.setProperty('--' + k, v);
  for (const [k, v] of Object.entries(t.fonts || {})) {
    if (!/^[\w ]+$/.test(v)) continue;
    st.setProperty('--f-' + k, `"${v}"`);
    const href = `https://fonts.googleapis.com/css2?family=${v.replace(/ /g, '+')}${k === 'body' ? ':ital@0;1' : ''}&display=swap`;
    if (!$(`link[href="${href}"]`)) document.head.insertAdjacentHTML('beforeend', `<link rel="stylesheet" href="${href}">`);
  }
}

// ---------- Render ----------
const io = new IntersectionObserver(entries => entries.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
}), { threshold: .15, rootMargin: '0px 0px -40px 0px' });

let data = { sections: [] }, bigs = [], parallax = [];

function render(d) {
  data = d;
  const site = d.site || {};
  applyTheme(d.theme);
  document.title = site.title || site.name || '';
  $('meta[name=description]').content = site.description || '';
  $('.nav__logo').textContent = site.name || '';
  $('#footer-name').textContent = site.name || '';
  $('.footer__script').textContent = site.footerScript || '';

  const secs = d.sections
    .map((s, i) => ({ s, i, id: slug(s.nav) || `${s.type}-${i}` }))
    .filter(x => x.s.visible !== false && T[x.s.type]);
  $('.nav__links').innerHTML = secs.filter(x => x.s.nav).map(x => `<a href="#${x.id}">${esc(x.s.nav)}</a>`).join('');
  $('main').innerHTML = secs.map(({ s, i, id }) =>
    `<section id="${id}" class="${s.type} bg-${BGS.includes(s.bg) ? s.bg : 'light'}">${T[s.type](s, i)}</section>`).join('');

  $$('.split').forEach(el => {
    el.innerHTML = '<span class="word">' + [...el.textContent].map((c, i) => `<span class="char" style="--i:${i}">${c === ' ' ? '&nbsp;' : esc(c)}</span>`).join('') + '</span>';
  });
  // En la vista previa del panel todo aparece ya visible (sin animar en cada tecla)
  $$('.reveal, .img-reveal').forEach(el => PREVIEW ? el.classList.add('in') : io.observe(el));
  bigs = $$('.big-title');
  parallax = $$('.parallax');
}

const ready = () => document.body.classList.add('loaded');
if (PREVIEW) {
  document.body.classList.add('preview');
  ready();
  addEventListener('message', e => { if (e.origin === location.origin && e.data?.type === 'preview') render(e.data.data); });
  parent.postMessage({ type: 'ready' }, location.origin);
} else {
  fetch('data/content.json', { cache: 'no-store' })
    .then(r => r.json())
    .then(render)
    .catch(() => {})
    .finally(() => { document.fonts.ready.then(() => setTimeout(ready, 400)); setTimeout(ready, 1500); });
}

// ---------- Lightbox de colecciones ----------
const lb = $('#lightbox');
$('main').addEventListener('click', e => {
  const card = e.target.closest('.card');
  if (!card) return;
  const c = data.sections[card.dataset.s].items[card.dataset.i];
  $('#lb-title').textContent = c.title;
  $('#lb-year').textContent = c.year;
  $('#lb-desc').textContent = c.description;
  $('#lb-gallery').innerHTML = (c.images || []).length
    ? c.images.map(src => `<img src="${esc(src)}" alt="${esc(c.title)}" loading="lazy">`).join('')
    : '<p class="empty">Pronto más imágenes.</p>';
  lb.showModal();
  document.body.style.overflow = 'hidden';
});
$('.lightbox__close').onclick = () => lb.close();
lb.addEventListener('close', () => { document.body.style.overflow = ''; });
lb.addEventListener('click', e => { if (e.target === lb) lb.close(); });

// ---------- Scroll: nav, parallax, título grande ----------
const nav = $('.nav');
const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
let lastY = 0;
addEventListener('scroll', () => {
  const y = scrollY;
  nav.classList.toggle('scrolled', y > 40);
  nav.classList.toggle('hidden', y > lastY && y > 400 && !document.body.classList.contains('menu-open'));
  lastY = y;
  if (!motion) return;
  requestAnimationFrame(() => {
    bigs.forEach(b => { b.style.transform = `translateX(${(b.getBoundingClientRect().top - innerHeight) * 0.35}px)`; });
    parallax.forEach(im => {
      const r = im.parentElement.getBoundingClientRect();
      im.style.translate = `0 ${(r.top + r.height / 2 - innerHeight / 2) * -0.06}px`;
    });
  });
}, { passive: true });

// Menú móvil
$('.nav__toggle').onclick = e => {
  const open = document.body.classList.toggle('menu-open');
  e.currentTarget.setAttribute('aria-expanded', open);
};
$('.nav__links').addEventListener('click', () => document.body.classList.remove('menu-open'));

// Acceso oculto al panel: Ctrl + Shift + E (además del © del pie)
addEventListener('keydown', e => { if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'e') location.href = 'admin/'; });

$('#year').textContent = new Date().getFullYear();
