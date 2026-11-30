// Compartido entre la colección y el ranking: filtros (en la URL) y el detalle de cada zapato.
const $ = (s, el = document) => el.querySelector(s);
const porId = new Map(ZAPATOS.map(z => [z.id, z]));
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const ESTADOS = { chile: 'Disponible en Chile', agotada: 'Agotada', importada: 'Solo importada' };

const CATEGORIAS = { blancos: 'Zapatos blancos', negros: 'Zapatos negros', color: 'Zapatos de color', botas: 'Botas' };

const params = new URLSearchParams(location.search);
const filtro = {
  cat: Object.hasOwn(CATEGORIAS, params.get('cat')) ? params.get('cat') : '',
  estado: Object.hasOwn(ESTADOS, params.get('estado')) ? params.get('estado') : '',
  oferta: params.get('oferta') === '1'
};
const pasa = z => (!filtro.cat || z.cat === filtro.cat) && (!filtro.estado || z.estado === filtro.estado) && (!filtro.oferta || Boolean(z.old));
const precio = z => !z.price ? '' : `${z.price}${z.old ? `<s><span class="sr">antes </span>${z.old}</s>` : ''}`;
const transicion = fn => (!document.startViewTransition || calm.matches) ? fn() : document.startViewTransition(fn);

// ---------- Estrellas: se guardan en este navegador y las comparten la colección y el ranking.
const CLAVE_ESTRELLAS = 'zapatos.estrellas';
let puntajes = {};
function leerPuntajes() { try { puntajes = JSON.parse(localStorage.getItem(CLAVE_ESTRELLAS)) || {}; } catch {} }
leerPuntajes();
const valorEstrellas = id => Math.min(5, Math.max(0, Math.round(Number(puntajes[id]) || 0)));
const estrellasHTML = z => `<div class="estrellas" role="radiogroup" data-estrellas="${z.id}" aria-label="Estrellas para ${z.n}">${[1, 2, 3, 4, 5]
  .map(n => `<button type="button" role="radio" data-n="${n}" aria-label="${n} ${n === 1 ? 'estrella' : 'estrellas'}">★</button>`).join('')}</div>`;
function pintarEstrellas() {
  document.querySelectorAll('[data-estrellas]').forEach(g => {
    const v = valorEstrellas(g.dataset.estrellas);
    [...g.children].forEach((b, i) => {
      b.classList.toggle('on', i < v);
      b.setAttribute('aria-checked', i + 1 === v);
      b.tabIndex = i + 1 === (v || 1) ? 0 : -1;
    });
  });
}
function ponerEstrellas(id, n) {
  if (n) puntajes[id] = n; else delete puntajes[id];
  try { localStorage.setItem(CLAVE_ESTRELLAS, JSON.stringify(puntajes)); } catch {}
  pintarEstrellas();
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-estrellas] button'); if (!b) return;
  const id = b.parentElement.dataset.estrellas, n = Number(b.dataset.n);
  ponerEstrellas(id, valorEstrellas(id) === n ? 0 : n);           // repetir la misma estrella la borra
});
document.addEventListener('keydown', e => {
  const g = e.target.closest?.('[data-estrellas]');
  const paso = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
  if (!g || !paso) return;
  e.preventDefault(); e.stopPropagation();
  const id = g.dataset.estrellas, n = Math.min(5, Math.max(0, valorEstrellas(id) + paso));
  ponerEstrellas(id, n); g.children[Math.max(0, n - 1)].focus();
}, true);
addEventListener('storage', e => { if (e.key === CLAVE_ESTRELLAS) { leerPuntajes(); pintarEstrellas(); } });

function guardarURL(ver = $('#detail').open ? zapato?.id : null) {
  const q = new URLSearchParams();
  if (filtro.cat) q.set('cat', filtro.cat);
  if (filtro.estado) q.set('estado', filtro.estado);
  if (filtro.oferta) q.set('oferta', '1');
  const nav = q.toString();
  document.querySelectorAll('nav a').forEach(a => a.href = a.dataset.href + (nav ? '?' + nav : ''));
  if (ver) q.set('ver', ver);   // permite compartir el enlace a un zapato
  history.replaceState(null, '', location.pathname + (q.size ? '?' + q : ''));
}

// Anima el cambio de filtros sin bloquear la página (una view transition se traga los clicks mientras dura).
function animar(cambio) {
  const items = [...document.querySelectorAll('main li[data-id]')];
  const antes = new Map(items.filter(li => !li.hidden).map(li => [li, li.getBoundingClientRect()]));
  items.forEach(li => li.getAnimations().forEach(a => a.cancel()));
  cambio();
  if (calm.matches) return;
  items.filter(li => !li.hidden).forEach(li => {
    const a = antes.get(li), d = li.getBoundingClientRect();
    li.animate(a
      ? [{ transform: `translate(${a.x - d.x}px, ${a.y - d.y}px)` }, { transform: 'none' }]
      : [{ opacity: 0, transform: 'scale(.96)' }, { opacity: 1, transform: 'none' }],
      { duration: 350, easing: 'cubic-bezier(.2,.7,.2,1)' });
  });
}

function filtros(render) {
  const box = $('.filters');
  const chip = (grupo, valor, texto) =>
    `<button class="chip" data-grupo="${grupo}" data-valor="${valor}">${texto}<span>${ZAPATOS.filter(z => !valor || z[grupo] === valor).length}</span></button>`;
  const fila = (titulo, grupo, todos, opciones, extra = '') =>
    `<div class="fila" role="group" aria-label="${titulo}">${todos ? chip(grupo, '', todos) : ''}${Object.entries(opciones).map(([v, t]) => chip(grupo, v, t)).join('')}${extra}</div>`;
  box.innerHTML =
    fila('Color y tipo', 'cat', 'Todo', CATEGORIAS) +
    fila('Disponibilidad y precio', 'estado', '',
      { chile: 'Disponibles en Chile', agotada: 'Agotadas', importada: 'Solo importadas' },
      `<button class="chip sale" data-oferta>Descuentos<span>${ZAPATOS.filter(z => z.old).length}</span></button>` +
      '<button class="chip limpiar" data-limpiar>Quitar filtros ✕</button>');
  const pintar = () => {
    box.querySelectorAll('.chip:not(.limpiar)').forEach(b =>
      b.setAttribute('aria-pressed', 'oferta' in b.dataset ? filtro.oferta : filtro[b.dataset.grupo] === b.dataset.valor));
    $('.limpiar', box).hidden = !(filtro.cat || filtro.estado || filtro.oferta);
  };
  const aplicar = () => {
    pintar(); guardarURL();
    animar(() => {
      render();
      $('.empty').hidden = ZAPATOS.some(pasa);
    });
  };
  box.addEventListener('click', e => {
    const b = e.target.closest('.chip'); if (!b) return;
    if (b.hasAttribute('data-limpiar')) Object.assign(filtro, { cat: '', estado: '', oferta: false });
    else if ('oferta' in b.dataset) filtro.oferta = !filtro.oferta;
    else filtro[b.dataset.grupo] = filtro[b.dataset.grupo] === b.dataset.valor ? '' : b.dataset.valor;
    aplicar();
  });
  $('.empty button').addEventListener('click', () => { Object.assign(filtro, { cat: '', estado: '', oferta: false }); aplicar(); });
  aplicar();
}

// ---------- Detalle: en pantallas anchas se abre al lado de la grilla; en el teléfono, a pantalla completa.
// Las flechas recorren las fotos del mismo zapato.
const detalle = $('#detail');
const ancho = matchMedia('(min-width: 900px)');
let zapato, foto = 0, origen = null;

const marcar = () => document.querySelectorAll('li[data-id]').forEach(li =>
  li.classList.toggle('sel', detalle.open && li.dataset.id === zapato?.id));

function abrir(id) {
  const z = porId.get(id); if (!z) return;
  if (!detalle.contains(document.activeElement)) origen = document.activeElement;
  const pintar = () => {
    zapato = z;
    const fotos = [...z.s, ...z.w], [principal, ...otros] = z.l;
    const enlace = ([t, u], clase) => `<a class="${clase}" href="${u}" target="_blank" rel="noopener noreferrer">${t} ↗</a>`;
    detalle.setAttribute('aria-label', z.n);
    detalle.innerHTML = `
    <div class="stage">
      <button class="pill close" data-cerrar autofocus>Cerrar</button>
      <div class="th">${fotos.map((src, i) => `<button data-foto="${i}" aria-label="Foto ${i + 1} de ${fotos.length}${i >= z.s.length ? ', puesta' : ''}"><img src="${src}" width="56" height="56" loading="lazy" alt=""></button>`).join('')}</div>
      <div class="ph">
        <button class="arrow prev" data-paso="-1" aria-label="Foto anterior">←</button>
        <button class="arrow next" data-paso="1" aria-label="Foto siguiente">→</button>
      </div>
      <p class="sr" aria-live="polite" id="aviso-foto"></p>
    </div>
    <div class="card">
      <div class="card-head">
        <div><h2 translate="no">${z.n}</h2>${z.price ? `<p class="price">${precio(z)}</p>` : ''}${estrellasHTML(z)}</div>
        ${enlace(principal, 'pill dark')}
      </div>
      <p class="m"><span translate="no">${z.m}</span> · ${ESTADOS[z.estado]}</p>
      ${z.ref ? `<p class="m">${z.ref}</p>` : ''}
      <ul>${(z.note ? [z.note, ...z.f] : z.f).map(f => `<li>${f}</li>`).join('')}</ul>
      ${z.w.length ? '' : '<p class="m">Sin foto puesta: no encontré una de este modelo exacto.</p>'}
      ${otros.length ? `<div class="more">${otros.map(l => enlace(l, 'pill')).join('')}</div>` : ''}
    </div>`;
    foto = 0; mostrar(0, 0); pintarEstrellas();
    if (!detalle.open) {
      if (ancho.matches) { document.body.classList.add('split'); detalle.show(); } else detalle.showModal();
    }
    $('.close', detalle).focus({ preventScroll: true });
    detalle.scrollTop = 0;
    marcar(); guardarURL(id);
    if (ancho.matches) $(`main li[data-id="${id}"]`)?.scrollIntoView({ block: 'nearest' });
  };
  detalle.open ? pintar() : transicion(pintar);
}

function cerrar() {
  transicion(() => {
    detalle.close(); document.body.classList.remove('split'); marcar();
    origen?.focus({ preventScroll: true }); origen?.scrollIntoView({ block: 'nearest' });
  });
}
ancho.addEventListener('change', () => { if (detalle.open) { detalle.close(); document.body.classList.remove('split'); abrir(zapato.id); } });

function mostrar(i, dir) {
  const fotos = [...zapato.s, ...zapato.w], marco = $('.ph', detalle);
  foto = (i + fotos.length) % fotos.length;
  marco.style.setProperty('--dir', dir);
  const nueva = new Image(1000, 1000);
  nueva.src = fotos[foto];
  nueva.alt = `${zapato.n}, foto ${foto + 1}${foto >= zapato.s.length ? ' (puesta)' : ''}`;
  nueva.draggable = false;
  nueva.className = (foto < zapato.s.length ? 'prod' : 'worn') + (dir ? ' in' : '');
  const viejas = marco.querySelectorAll('img');
  marco.prepend(nueva);
  if (dir) { nueva.getBoundingClientRect(); nueva.classList.remove('in'); }
  viejas.forEach(v => {
    if (!dir || calm.matches) return v.remove();
    v.classList.add('out'); setTimeout(() => v.remove(), 360);
  });
  detalle.querySelectorAll('[data-foto]').forEach(b => b.setAttribute('aria-current', Number(b.dataset.foto) === foto));
  const th = $('.th', detalle), actual = th.children[foto];
  const instante = calm.matches ? 'auto' : 'smooth';
  th.scrollTo({ top: actual.offsetTop - th.clientHeight / 2 + 28, left: actual.offsetLeft - th.clientWidth / 2 + 28, behavior: instante });
  $('#aviso-foto', detalle).textContent = `Foto ${foto + 1} de ${fotos.length}`;
}

detalle.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (b?.hasAttribute('data-cerrar')) cerrar();
  else if (b?.dataset.paso) mostrar(foto + Number(b.dataset.paso), Number(b.dataset.paso));
  else if (b?.dataset.foto) { const i = Number(b.dataset.foto); if (i !== foto) mostrar(i, Math.sign(i - foto)); }
});
addEventListener('keydown', e => {
  if (!detalle.open || $('#panel')?.open || $('#envio')?.open || e.target.matches('input, textarea')) return;
  if (e.key === 'Escape') { e.preventDefault(); return cerrar(); }
  const paso = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
  if (paso) { e.preventDefault(); mostrar(foto + paso, paso); }
});
let inicioX = null;
detalle.addEventListener('pointerdown', e => { inicioX = e.target.closest('.ph') && !e.target.closest('button') ? e.clientX : null; });
detalle.addEventListener('pointerup', e => {
  if (inicioX === null) return;
  const dx = e.clientX - inicioX; inicioX = null;
  if (Math.abs(dx) > 40) { const paso = dx < 0 ? 1 : -1; mostrar(foto + paso, paso); }
});
detalle.addEventListener('close', () => { if (!detalle.open) { document.body.classList.remove('split'); marcar(); guardarURL(); } });
