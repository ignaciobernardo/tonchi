// Lo que se ve: la mesa (texto, manos y resultados al lado) o una hoja (Hoy, Panel, informes y tarjetas). Una cosa a la vez.
import { ronda, sueltas, esc, htmlManos } from './tecleo.js';

export const $ = (id) => document.getElementById(id);
$('manos').innerHTML = htmlManos();
let actual = null, saltar = null, terminar = null, responder = null;

// En una práctica guiada (sesión, Panel, diagnóstico) las secciones se esconden: arriba queda en qué vas y «Terminar».
export const enGuiada = () => document.body.classList.contains('guiada');
export function guiada(donde) { document.body.classList.toggle('guiada', !!donde); $('donde').textContent = donde || ''; }

export function parar() { actual?.cerrar(); actual = saltar = terminar = null; const f = responder; responder = null; f?.(null); }
export const interrumpir = () => (terminar ? terminar() : parar()); // al salir de una práctica guiada con el botón atrás del navegador

function ver(vista) { document.body.dataset.vista = vista; for (const id of ['atras', 'completa']) $(id).hidden = vista === 'hoja'; $('adelante').hidden = !saltar; $('terminar').hidden = !terminar; }
export function hoja(html) { parar(); ver('hoja'); $('hoja').innerHTML = html; scrollTo(0, 0); return $('hoja'); }

// Lo que rodea al texto. fila: lo de arriba, { clase, nombre, html }. lado: resultados al costado, o null si no hay nada que mostrar. Letras dibuja el suyo.
export function rodear({ fila, lado }) {
  const f = $('fila'); f.className = `fila ${fila.clase || ''}`; f.innerHTML = fila.html; f.setAttribute('role', 'group'); f.setAttribute('aria-label', fila.nombre);
  if (lado !== undefined) $('lado').innerHTML = lado || ''; document.body.dataset.lado = lado === undefined ? 'letras' : lado ? 'si' : 'no';
}
// En lugar del texto: cuando no hay nada que tipear o hay que elegir algo.
export function aparte(html) { actual?.cerrar(); actual = saltar = terminar = null; ver('mesa'); $('aparte').innerHTML = html; $('aparte').hidden = false; $('mesa').classList.add('vacia'); $('atras').disabled = true; return $('aparte'); }

// Pone un texto en la mesa. o: opciones de `ronda` (tecleo.js); con `suelta`, letras de a una. alSaltar y alTerminar hacen aparecer sus botones.
export function escribir({ suelta, alSaltar, alTerminar, fin, ...o }) {
  actual?.cerrar(); saltar = alSaltar || null; terminar = alTerminar ? () => { const b = actual.cortar(); actual = terminar = null; alTerminar(b); } : null;
  $('aparte').hidden = true; $('mesa').classList.remove('vacia'); $('atras').disabled = false; ver('mesa'); if (scrollY) scrollTo(0, 0);
  actual = (suelta ? sueltas : ronda)({ caja: $('texto'), manos: $('manos'), pista: $('pista'), barra: $('barra'), ...o, fin(b) { actual = terminar = null; fin(b); } });
}

// Tarjeta entre ejercicios: Espacio o clic para seguir. Con `elegir` no hay respuesta por defecto: se contesta con clic o con 1, 2, 3.
// `espera` evita que un espacio que venías tipeando la cierre. `montar` dibuja los gráficos. Devuelve null si se sale.
export function tarjeta(html, botones = [{ t: 'Partir', v: true }], { elegir = false, espera = 600, montar } = {}) {
  const caja = hoja(`<div class="pila">${html}<div class="botones">${botones.map((b, i) => `<button data-i="${i}" class="${i || elegir ? '' : 'fuerte'}">${esc(b.t)}${elegir ? ` <kbd>${i + 1}</kbd>` : i ? '' : ' <kbd>Espacio</kbd>'}</button>`).join('')}</div></div>`), t = performance.now();
  return new Promise((ok) => {
    const cerrar = (v) => { removeEventListener('keydown', k, true); if (responder === cerrar) responder = null; ok(v); };
    const k = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return; const paso = performance.now() - t, foco = document.activeElement?.dataset?.i;
      if (e.key === 'Escape') cerrar(null);
      else if (elegir) { if (botones[e.key - 1] && paso > 400) { e.preventDefault(); cerrar(botones[e.key - 1].v); } }
      else if (e.key === ' ' || (e.key === 'Enter' && foco === undefined)) { e.preventDefault(); if (!e.repeat && paso > espera) cerrar(botones[foco ?? 0].v); }
    };
    responder = cerrar; if (enGuiada()) { terminar = () => { terminar = null; cerrar(null); }; ver('hoja'); } montar?.(caja); addEventListener('keydown', k, true); caja.querySelectorAll('[data-i]').forEach((b) => (b.onclick = () => cerrar(botones[b.dataset.i].v)));
  });
}

// ---------- botones de la mesa ----------
const completa = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});
const HACE = { atras: () => actual?.reiniciar(), adelante: () => saltar?.(), completa, terminar: () => terminar?.() };
for (const id in HACE) $(id).addEventListener('click', (e) => { HACE[id](); if (e.detail) e.currentTarget.blur(); }); // tras un clic, el teclado vuelve al texto
document.addEventListener('fullscreenchange', () => { const si = !!document.fullscreenElement; $('completa').setAttribute('aria-pressed', si); $('completa').ariaLabel = si ? 'Salir de pantalla completa' : 'Pantalla completa'; $('completa').title = `${$('completa').ariaLabel} (⌥ F)`; });
addEventListener('keydown', (e) => {
  if (!e.altKey || e.metaKey || e.ctrlKey || document.body.dataset.vista === 'hoja' || /^(INPUT|TEXTAREA)$/.test(e.target?.tagName)) return;
  const f = HACE[{ ArrowLeft: 'atras', ArrowRight: 'adelante', KeyF: 'completa' }[e.code]]; if (f) { e.preventDefault(); f(); }
});
