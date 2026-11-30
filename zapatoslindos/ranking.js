const CLAVE = 'zapatos.ranking', CLAVE_FUERA = 'zapatos.excluidos', lista = $('#rank'), aviso = $('#aviso');
const original = ZAPATOS.map(z => z.id);
let memoria = null, anterior = null;

function leer() {
  let g = memoria;
  try { g = JSON.parse(localStorage.getItem(CLAVE)) || g; } catch {}
  if (!Array.isArray(g)) return [...original];
  const ok = [...new Set(g)].filter(id => porId.has(id));          // ignora zapatos que ya no existen
  return [...ok, ...original.filter(id => !ok.includes(id))];       // y agrega los nuevos al final
}
let orden = leer();

function leerFuera() {
  let g = [];
  try { g = JSON.parse(localStorage.getItem(CLAVE_FUERA)) || []; } catch {}
  return new Set(Array.isArray(g) ? g.filter(id => porId.has(id)) : []);
}
let fuera = leerFuera();
const activos = () => orden.filter(id => !fuera.has(id));
const seVe = id => !fuera.has(id) && pasa(porId.get(id));

function guardar() {
  memoria = [...orden];
  try {
    localStorage.setItem(CLAVE, JSON.stringify(orden));
    localStorage.setItem(CLAVE_FUERA, JSON.stringify([...fuera]));
  }
  catch { aviso.textContent = 'Este navegador no permite guardar el orden; se perderá al cerrar la página.'; $('.foot').textContent = aviso.textContent; }
}

lista.innerHTML = ZAPATOS.map(z => `<li class="item" data-id="${z.id}">
  <span class="pos"></span>
  <button class="thumb" data-ver aria-label="Ver ${z.n}"><img src="${z.s[0]}" width="200" height="200" loading="lazy" alt="" draggable="false"></button>
  <div class="name"><b translate="no">${z.n}</b><small>${ESTADOS[z.estado]}</small><em>${precio(z)}</em>
    ${estrellasHTML(z)}
    <button class="comentar" data-comentar aria-expanded="false" aria-controls="nota-${z.id}">Comentar</button></div>
  <div class="ctl">
    <button data-tope aria-label="Poner ${z.n} en primer lugar">⤒</button>
    <button data-mover="-1" aria-label="Subir ${z.n}">↑</button>
    <button data-mover="1" aria-label="Bajar ${z.n}">↓</button>
    <button class="grip" aria-label="Arrastrar ${z.n}. También puedes usar las flechas arriba y abajo">≡</button>
    <button data-excluir aria-label="Excluir ${z.n} del ranking" title="Excluir del ranking">✕</button>
  </div>
  <textarea class="nota" id="nota-${z.id}" name="nota-${z.id}" maxlength="280" rows="2" autocomplete="off" aria-label="Comentario sobre ${z.n}" placeholder="Qué te parece este par…" hidden></textarea></li>`).join('');
const filas = new Map([...lista.children].map(li => [li.dataset.id, li]));
pintarEstrellas();

// ---------- Comentarios: nombre del ranking, comentario general y uno opcional por zapato.
const CLAVE_TEXTOS = 'zapatos.textos';
let textos = { titulo: '', general: '', autor: '', notas: {} };
try { const g = JSON.parse(localStorage.getItem(CLAVE_TEXTOS)); if (g) textos = { ...textos, ...g, notas: { ...g.notas } }; } catch {}
function guardarTextos() { try { localStorage.setItem(CLAVE_TEXTOS, JSON.stringify(textos)); } catch {} }
for (const campo of ['titulo', 'general']) {
  const el = $('#' + campo); el.value = textos[campo];
  el.addEventListener('input', () => { textos[campo] = el.value; guardarTextos(); });
}
function verNota(li, abierta) {
  const nota = $('.nota', li), b = $('[data-comentar]', li);
  nota.hidden = !abierta; b.setAttribute('aria-expanded', abierta);
  b.textContent = abierta ? (nota.value.trim() ? 'Ocultar comentario' : 'Cerrar') : (nota.value.trim() ? 'Ver comentario' : 'Comentar');
}
filas.forEach((li, id) => {
  const nota = $('.nota', li); nota.value = textos.notas[id] || ''; verNota(li, Boolean(nota.value));
  nota.addEventListener('input', () => { textos.notas[id] = nota.value; guardarTextos(); verNota(li, true); });
});
const visibles = () => orden.filter(seVe);

function numerar() {
  const v = visibles(), a = activos();
  orden.forEach(id => {
    const li = filas.get(id), j = v.indexOf(id);
    $('.pos', li).textContent = a.indexOf(id) + 1 || '';
    li.hidden = j < 0;
    $('[data-tope]', li).disabled = $('[data-mover="-1"]', li).disabled = j === 0;
    $('[data-mover="1"]', li).disabled = j === v.length - 1;
  });
  $('#reset').hidden = orden.join() === original.join() && !fuera.size;
  const excluidas = orden.filter(id => fuera.has(id) && pasa(porId.get(id)));
  $('#fuera').hidden = !excluidas.length;
  $('#excl').innerHTML = excluidas.map(id => { const z = porId.get(id); return `<li data-id="${id}">
    <button class="thumb" data-ver aria-label="Ver ${z.n}"><img src="${z.s[0]}" width="200" height="200" loading="lazy" alt=""></button>
    <b translate="no">${z.n}</b><button class="pill" data-incluir aria-label="Volver a incluir ${z.n}">Volver a incluir</button></li>`; }).join('');
}
function pintar() { orden.forEach(id => lista.append(filas.get(id))); numerar(); }

// Con filtros activos, los visibles se reordenan entre sus propios puestos y los ocultos no se mueven.
function aplicarVisibles(nuevo) {
  let k = 0;
  orden = orden.map(id => seVe(id) ? nuevo[k++] : id);
}

// Mueve filas y anima desde donde estaban.
function flip(cambio, quieta) {
  const antes = new Map([...filas.values()].map(li => [li, li.getBoundingClientRect().top]));
  cambio();
  if (calm.matches) return;
  antes.forEach((y, li) => {
    li.getAnimations().forEach(a => a.cancel());
    const d = y - li.getBoundingClientRect().top;
    if (d && li !== quieta && !li.hidden) li.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 350, easing: 'cubic-bezier(.2,.7,.2,1)' });
  });
}

function mover(id, destino, foco) {
  const v = visibles(), de = v.indexOf(id);
  const a = Math.max(0, Math.min(v.length - 1, destino));
  if (a === de) return;
  v.splice(a, 0, ...v.splice(de, 1));
  olvidarDeshacer();
  flip(() => { aplicarVisibles(v); pintar(); });
  guardar();
  const li = filas.get(id);
  (foco && !foco.disabled ? foco : $('.grip', li)).focus({ preventScroll: true });
  li.scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' });
  aviso.textContent = `${porId.get(id).n}: puesto ${activos().indexOf(id) + 1} de ${activos().length}`;
}

lista.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const id = b.closest('li').dataset.id;
  if (b.hasAttribute('data-ver')) abrir(id);
  else if (b.hasAttribute('data-excluir')) excluir(id);
  else if (b.hasAttribute('data-comentar')) {
    const li = filas.get(id), abrirNota = $('.nota', li).hidden;
    flip(() => verNota(li, abrirNota));
    if (abrirNota) $('.nota', li).focus({ preventScroll: true });
  }
  else if (b.hasAttribute('data-tope')) mover(id, 0, b);
  else if (b.dataset.mover) mover(id, visibles().indexOf(id) + Number(b.dataset.mover), b);
});
lista.addEventListener('keydown', e => {
  const paso = { ArrowUp: -1, ArrowDown: 1 }[e.key];
  if (!paso || !e.target.classList.contains('grip')) return;
  e.preventDefault();
  const id = e.target.closest('li').dataset.id;
  mover(id, visibles().indexOf(id) + paso, e.target);
});

// Arrastre con mouse o dedo desde ≡. Se mueven las filas vecinas; la arrastrada nunca se saca del DOM.
lista.addEventListener('pointerdown', e => {
  const grip = e.target.closest('.grip'); if (!grip || e.button) return;
  e.preventDefault();
  const li = grip.closest('li'), agarre = e.clientY - li.getBoundingClientRect().top;
  let y = e.clientY, cuadro;
  li.classList.add('dragging'); document.body.classList.add('sorting');

  // offsetTop ignora las animaciones en curso; así las filas no rebotan entre dos puestos.
  const seguir = () => {
    const arriba = () => y - agarre - lista.getBoundingClientRect().top;
    const medio = el => el.offsetTop + el.offsetHeight / 2;
    for (;;) {
      const prev = hermano(li, 'previousElementSibling'), next = hermano(li, 'nextElementSibling');
      if (prev && arriba() < medio(prev)) flip(() => li.after(prev), li);
      else if (next && arriba() + li.offsetHeight > medio(next)) flip(() => li.before(next), li);
      else break;
    }
    li.style.transform = `translateY(${arriba() - li.offsetTop}px)`;
  };
  const hermano = (el, lado) => { do el = el[lado]; while (el && el.hidden); return el; };
  const desplazar = () => {                                           // auto-scroll cerca de los bordes
    const v = y < 80 ? -10 : y > innerHeight - 80 ? 10 : 0;
    if (v) { scrollBy(0, v); seguir(); }
    cuadro = requestAnimationFrame(desplazar);
  };
  const onMove = ev => { if (ev.pointerId === e.pointerId) { y = ev.clientY; seguir(); } };
  const soltar = ev => {
    if (ev.pointerId !== e.pointerId) return;
    cancelAnimationFrame(cuadro);
    removeEventListener('pointermove', onMove); removeEventListener('pointerup', soltar); removeEventListener('pointercancel', soltar);
    const nuevo = [...lista.children].filter(x => !x.hidden).map(x => x.dataset.id);
    flip(() => { li.style.transform = ''; li.classList.remove('dragging'); aplicarVisibles(nuevo); pintar(); });
    document.body.classList.remove('sorting');
    olvidarDeshacer();
    guardar();
    aviso.textContent = `${porId.get(li.dataset.id).n}: puesto ${activos().indexOf(li.dataset.id) + 1} de ${activos().length}`;
  };
  addEventListener('pointermove', onMove); addEventListener('pointerup', soltar); addEventListener('pointercancel', soltar);
  cuadro = requestAnimationFrame(desplazar);
});

function excluir(id) {
  const v = visibles(), i = v.indexOf(id);
  olvidarDeshacer();
  fuera.add(id); flip(pintar); guardar();
  const siguiente = visibles()[Math.min(i, visibles().length - 1)];
  (siguiente ? $('[data-excluir]', filas.get(siguiente)) : $('#excl button'))?.focus({ preventScroll: true });
  aviso.textContent = `${porId.get(id).n} quedó fuera del ranking`;
}
$('#excl').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const id = b.closest('li').dataset.id;
  if (b.hasAttribute('data-ver')) return abrir(id);
  olvidarDeshacer();
  fuera.delete(id); flip(pintar); guardar();
  if (!filas.get(id).hidden) $('.grip', filas.get(id)).focus({ preventScroll: true });
  aviso.textContent = `${porId.get(id).n} volvió al puesto ${activos().indexOf(id) + 1}`;
});

function olvidarDeshacer() { anterior = null; $('#undo').hidden = true; }
$('#reset').addEventListener('click', () => {
  anterior = { orden: [...orden], fuera: new Set(fuera) };
  flip(() => { orden = [...original]; fuera = new Set(); pintar(); }); guardar();
  $('#undo').hidden = false; $('#undo').focus(); aviso.textContent = 'Ranking restablecido';
});
$('#undo').addEventListener('click', () => {
  if (!anterior) return;
  flip(() => { ({ orden, fuera } = anterior); pintar(); }); anterior = null; guardar();
  $('#undo').hidden = true; aviso.textContent = 'Ranking recuperado';
});
addEventListener('storage', e => { if (e.key === CLAVE || e.key === CLAVE_FUERA) { orden = leer(); fuera = leerFuera(); pintar(); } });

const ver = params.get('ver');
filtros(pintar);
if (ver) abrir(ver);
