const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Letras del hero: cada carácter animado por separado
document.querySelectorAll('.split').forEach(el => {
  el.innerHTML = '<span class="word">' + [...el.textContent].map((c, i) => `<span class="char" style="--i:${i}">${c}</span>`).join('') + '</span>';
});

// Reveal al hacer scroll
const io = new IntersectionObserver(entries => entries.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
}), { threshold: .15, rootMargin: '0px 0px -40px 0px' });
const observe = root => root.querySelectorAll('.reveal, .img-reveal').forEach(el => io.observe(el));

// Contenido editable (fotos + colecciones) desde data/content.json
let data = { images: {}, collections: [] };
fetch('data/content.json', { cache: 'no-store' })
  .then(r => r.json())
  .then(d => { data = d; render(); })
  .catch(() => render());

function render() {
  document.querySelectorAll('[data-img]').forEach(img => {
    const src = data.images[img.dataset.img];
    if (src) img.src = src;
  });
  $('#collections').innerHTML = data.collections.map((c, i) => `
    <button class="card reveal" data-i="${i}">
      <div class="card__img img-reveal">
        ${c.cover || c.images[0] ? `<img src="${esc(c.cover || c.images[0])}" alt="${esc(c.title)}" loading="lazy">` : `<span class="ph">${esc(c.title)}</span>`}
      </div>
      <div class="card__meta"><h3>${esc(c.title)}</h3><span class="label">${esc(c.year)}</span></div>
      <p>${esc(c.description)}</p>
    </button>`).join('');
  observe(document);
}

// Lightbox
const lb = $('#lightbox');
$('#collections').addEventListener('click', e => {
  const card = e.target.closest('.card');
  if (!card) return;
  const c = data.collections[card.dataset.i];
  $('#lb-title').textContent = c.title;
  $('#lb-year').textContent = c.year;
  $('#lb-desc').textContent = c.description;
  $('#lb-gallery').innerHTML = c.images.length
    ? c.images.map(src => `<img src="${esc(src)}" alt="${esc(c.title)}" loading="lazy">`).join('')
    : '<p class="empty">Pronto más imágenes.</p>';
  lb.showModal();
  document.body.style.overflow = 'hidden';
});
$('.lightbox__close').onclick = () => lb.close();
lb.addEventListener('close', () => { document.body.style.overflow = ''; });
lb.addEventListener('click', e => { if (e.target === lb) lb.close(); });

// Nav: fondo al scrollear, se oculta bajando y aparece subiendo
const nav = $('.nav');
let lastY = 0;
const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
const big = $('.big-title');
const parallax = document.querySelectorAll('.parallax');
addEventListener('scroll', () => {
  const y = scrollY;
  nav.classList.toggle('scrolled', y > 40);
  nav.classList.toggle('hidden', y > lastY && y > 400 && !document.body.classList.contains('menu-open'));
  lastY = y;
  if (!motion) return;
  requestAnimationFrame(() => {
    const r = big.getBoundingClientRect();
    big.style.transform = `translateX(${(r.top - innerHeight) * 0.35}px)`;
    parallax.forEach(img => {
      const b = img.parentElement.getBoundingClientRect();
      img.style.translate = `0 ${(b.top + b.height / 2 - innerHeight / 2) * -0.06}px`;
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
const ready = () => document.body.classList.add('loaded');
document.fonts.ready.then(() => setTimeout(ready, 400));
setTimeout(ready, 1500); // por si alguna fuente tarda
