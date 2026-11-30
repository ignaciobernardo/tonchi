const grid = $('#grid'), panel = $('#panel');

// Los nodos se crean una vez; filtrar solo los muestra u oculta, así la transición los puede mover.
grid.innerHTML = ZAPATOS.map((z, i) => `<li data-id="${z.id}" style="view-transition-name:z-${z.id}">
  <div class="media" style="--n:${Math.min(i, 12)}">
    <button class="tile box" aria-label="${[z.n, z.price, ESTADOS[z.estado]].filter(Boolean).join(', ')}">
      <img src="${z.s[0]}" width="1000" height="1000" ${i < 6 ? 'fetchpriority="high"' : 'loading="lazy"'} alt="">
    </button>
    <button class="nav prev" data-paso="-1" tabindex="-1" aria-label="Foto anterior de ${z.n}">←</button>
    <button class="nav next" data-paso="1" tabindex="-1" aria-label="Foto siguiente de ${z.n}">→</button>
  </div>
  <button class="cap" tabindex="-1"><b translate="no">${z.n}</b><span>${precio(z)}</span></button>
  ${estrellasHTML(z)}</li>`).join('');
pintarEstrellas();

// ---------- Vista previa: al pasar el mouse se ve la segunda foto; flechas (en pantalla o teclado) recorren el resto.
let encima = null;
const fotosDe = li => { const z = porId.get(li.dataset.id); return { z, todas: [...z.s, ...z.w] }; };
function ver_foto(li, i) {
  const { z, todas } = fotosDe(li), marco = $('.tile', li);
  i = (i + todas.length) % todas.length;
  if (Number(li.dataset.foto || 0) === i) return;
  li.dataset.foto = i;
  const nueva = new Image(1000, 1000);
  nueva.alt = ''; nueva.src = todas[i]; nueva.className = i >= z.s.length ? 'worn entra' : 'entra';
  const poner = () => {
    if (Number(li.dataset.foto) !== i) return;               // ya se pidió otra foto
    [...marco.children].forEach(v => v.classList.add('sale'));
    // primero se va la anterior y recién entra la nueva: nunca se ven superpuestas
    setTimeout(() => {
      if (Number(li.dataset.foto) !== i) return;
      marco.replaceChildren(nueva); nueva.getBoundingClientRect(); nueva.classList.remove('entra');
    }, calm.matches ? 0 : 130);
  };
  nueva.decode().then(poner, poner);
  new Image().src = todas[(i + 1) % todas.length];           // precarga la siguiente
}
grid.querySelectorAll('li').forEach(li => {
  const media = $('.media', li);
  media.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { encima = li; ver_foto(li, 1); } });
  media.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { encima = null; ver_foto(li, 0); } });
  media.addEventListener('focusout', e => { if (!media.contains(e.relatedTarget) && encima !== li) ver_foto(li, 0); });
});
addEventListener('keydown', e => {
  const paso = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
  if (!paso || e.metaKey || e.altKey || e.ctrlKey || document.querySelector('dialog:modal') || e.target.closest?.('.estrellas')) return;
  const enfocada = document.activeElement.closest?.('#grid li');
  const li = encima && !encima.hidden ? encima : enfocada;
  if (!li) return;                                           // sin foto activa, las flechas son del detalle
  e.preventDefault(); e.stopPropagation();
  ver_foto(li, Number(li.dataset.foto || 0) + paso);
}, true);

$('#list').innerHTML = ZAPATOS.map(z => `<li data-id="${z.id}"><button class="row">
  <b translate="no">${z.n}</b><small>${z.m} · ${ESTADOS[z.estado]}</small><em>${precio(z)}</em></button></li>`).join('');

for (const lista of [grid, $('#list')]) lista.addEventListener('click', e => {
  const li = e.target.closest('li[data-id]'); if (!li || e.target.closest('.estrellas')) return;
  const flecha = e.target.closest('.nav');
  if (flecha) return ver_foto(li, Number(li.dataset.foto || 0) + Number(flecha.dataset.paso));
  if (panel.open) panel.close();
  abrir(li.dataset.id);
});
$('.open').addEventListener('click', () => panel.showModal());
panel.addEventListener('click', e => { if (e.target === panel || e.target.closest('[data-cerrar]')) panel.close(); });

const ver = params.get('ver');
filtros(() => document.querySelectorAll('li[data-id]').forEach(li => li.hidden = !pasa(porId.get(li.dataset.id))));
if (ver) abrir(ver);
