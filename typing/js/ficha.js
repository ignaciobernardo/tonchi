// Lo que Letras dibuja fuera del texto: la fila de letras y la ficha de al lado. Devuelve HTML; no guarda nada.
import { media, HOLGURA } from './letras.js';

const num = Math.round, may = (l) => l.toUpperCase(), VISTAS = 20;
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// De rojo (0) a verde (1) según qué tan cerca está de lograrse.
function color(p) { const q = Math.max(0, Math.min(1, p)); return q < 0.5 ? `color-mix(in oklab, var(--medio) ${num(q * 200)}%, var(--debil))` : `color-mix(in oklab, var(--fuerte) ${num(q * 200 - 100)}%, var(--medio))`; }
const colorLetra = (x, meta) => { const v = x.valor ?? x.ev.at(-1)?.wpm; return !x.abierta || !v ? '' : `--c:${color(x.lograda ? 1 : (v / meta - 0.4) / 0.6)}`; };

const cifra = (v, u) => `<b>${v}</b><small>${u}</small>`;
const celda = (n, v, u = '') => `<div><dt>${n}</dt><dd>${v == null ? '<span class="nota">sin datos</span>' : cifra(v, u)}</dd></div>`;
const bloque = (t, cuerpo, extra = '') => `<div class="bloque"><h3>${t}${extra}</h3>${cuerpo}</div>`;
const cabeza = (tecla, [t, n, c = '']) => `<header>${tecla}<div><h2 class="${c}">${t}</h2><p class="nota">${n}</p></div></header>`;
const cambio = (d, de) => { const x = num(d); return x ? `<span class="${x > 0 ? 'sube' : 'cae'}" title="Contra el promedio de tus 10 rondas anteriores"><svg viewBox="0 0 10 10" aria-hidden="true"><path d="${x > 0 ? 'M5 1 9.5 9h-9z' : 'M5 9 .5 1h9z'}"/></svg><span class="oculto">${x > 0 ? 'sube' : 'baja'} </span>${Math.abs(x)}${de}</span>` : ''; };
const tecla = (c, x = '') => `<kbd class="cap ${x}">${c === ' ' ? 'espacio' : esc(may(c))}</kbd>`, varias = (s, x) => [...s].map((c) => tecla(c, x)).join('');
const flecha = '<svg class="flecha" viewBox="0 0 20 10" aria-hidden="true"><path d="M1 5h16M13 1l4.5 4L13 9"/></svg>';

export function htmlRonda(R) {
  const u = R.at(-1), antes = R.slice(0, -1).filter((r) => r.sin === u.sin).slice(-10), // sin alguna letra es más fácil: se compara solo con rondas iguales
    dif = (k, m) => (antes.length ? m * (u[k] - media(antes.map((r) => r[k]))) : 0);
  return `<h2>Última ronda</h2>${u ? `<div class="cifras"><p>${cifra(num(u.wpm), 'wpm')}${cambio(dif('wpm', 1), '')}</p><p>${cifra(`${num(100 * u.aciertos)}%`, 'aciertos')}${cambio(dif('aciertos', 100), '')}</p></div>` : '<p class="nota">Escribe el texto y aquí aparece cómo te fue.</p>'}`;
}

// Velocidad y aciertos: los números y su gráfico. `ev`: puntos { ronda, wpm, aciertos }. «Promedio» es el de los puntos que se ven.
const ver = (ev) => ev.filter((p) => p.wpm).slice(-VISTAS), todos = (ev) => ev.slice(-VISTAS);
const htmlVelocidad = (ev, e = '') => { const v = ver(ev).map((p) => p.wpm); return v.length ? bloque('Velocidad', `<dl>${celda('Última', num(v.at(-1)), 'wpm')}${celda('Promedio', num(media(v)), 'wpm')}${celda('Mejor', num(Math.max(...ev.map((p) => p.wpm || 0))), 'wpm')}</dl><div class="curva" data-curva="wpm"></div>`, e) : ''; };
const htmlAciertos = (ev, e = '') => { const v = todos(ev).map((p) => 100 * p.aciertos); return v.length ? bloque('Aciertos', `<dl>${celda('Última', `${num(v.at(-1))}%`)}${celda('Promedio', `${num(media(v))}%`)}</dl><div class="curva" data-curva="aciertos"></div>`, e) : ''; };
const CUANDO = ' <span class="nota" data-cuando></span>';

// ---------- Letras ----------
// Un clic en una letra abierta la desactiva o la vuelve a activar. sin: las desactivadas.
export const htmlFilaLetras = (A, meta, nueva, sin = new Set()) => A.letras.map((x) => { const v = x.valor ?? x.ev.at(-1)?.wpm, no = sin.has(x.l); return `<button type="button"${x.abierta ? ` aria-pressed="${!no}" title="${no ? 'Volver a practicarla' : 'Desactivar esta letra'}"` : ''} class="letra${x.abierta ? '' : ' cerrada'}${no ? ' apagada' : ''}${x.l === A.foco ? ' foco' : ''}${x.l === nueva ? ' nueva' : ''}${x.l === '´' ? ' tilde' : ''}" data-l="${esc(x.l)}" aria-label="${x.l === '´' ? 'Tildes' : esc(may(x.l))}: ${!x.abierta ? 'cerrada' : v ? `${num(v)} wpm${x.lograda ? ', aprobada' : ''}` : 'sin medir'}${x.l === A.foco ? ', la que practicas' : ''}" style="${colorLetra(x, meta)}">${esc(may(x.l))}</button>`; }).join('');

// Lo que falta para la letra que viene: las abiertas aprobadas y la ronda completa a tu meta.
export function htmlAbrir(A, meta, sin = new Set()) {
  if (!A.sigue || A.ritmo === null) return '';
  if (sin.size) return `<p class="requisitos">Actívalas todas para abrir la ${may(A.sigue)}.</p>`; // la ronda sin una letra es más fácil
  const v = num(A.ritmo), dato = (a, b, u, t) => `<span${a >= b ? ' class="sube"' : ''} title="${t}"><b>${a}/${b}</b> ${u}</span>`;
  return `<p class="requisitos"><span>Para abrir la ${may(A.sigue)}</span>${dato(A.aprobadas, A.abiertas, 'letras', 'Letras aprobadas')}${dato(v, meta, 'wpm', 'Promedio de tus últimas 2 rondas completas')}</p>`;
}

function estadoLetra(x, meta, foco, apagada) {
  const v = num(x.valor), dos = 'Tus últimas 2 rondas:';
  if (apagada) return ['Desactivada', 'No sale en el texto. Haz clic en ella para volver a practicarla.'];
  if (!x.abierta) return ['Todavía cerrada', `Se abre con las anteriores aprobadas y 2 rondas a ${meta} wpm.`];
  if (x.lograda && x.l === foco) return ['Tu letra más lenta', `${dos} ${v} wpm.`];
  if (x.lograda) return ['Aprobada', x.valor >= meta - 0.5 ? `${dos} ${v} wpm.` : `Vas a ${v}. La pierdes si bajas de ${num(HOLGURA * meta)}.`, 'sube'];
  if (x.caida) return ['Bajó de tu meta', `${dos} ${v} de ${meta} wpm.`, 'cae'];
  if (!x.ev.length) return ['Letra nueva', `La apruebas con 2 rondas a ${meta} wpm.`];
  if (x.valor === null) return ['Falta una ronda', 'Se aprueba con el promedio de 2.'];
  return [`Faltan ${meta - v} wpm`, `${dos} ${v} de ${meta} wpm.`];
}
const COMO = {
  cambio: (q) => [`${tecla(q.e)}${flecha}${tecla(q.p, 'mal')}`, 'la cambias'], omision: (q) => [tecla(q.e, 'nada'), 'te la saltas'], doble: (q) => [`${tecla(q.e)}${tecla(q.e, 'mal')}`, 'la repites'],
  roce: (q) => [`<span class="juntas">${tecla(q.e)}${tecla(q.p, 'mal')}</span>`, 'salen juntas'], inversion: (q) => [`${varias(q.e)}${flecha}${varias(q.p)}`, 'al revés'],
  tilde: (q) => (q.e === '´' ? [tecla('´', 'nada'), 'te la saltas'] : [`${tecla('´', 'mal')}${tecla(q.e)}`, 'tilde de más']),
};
const veces = (n) => `${n} ${n === 1 ? 'vez' : 'veces'}`;
const filaError = (q) => { const [v, t] = (COMO[q.tipo] || COMO.cambio)(q); return `<li><span class="caps">${v}</span><span class="nota">${t}</span><b>${veces(q.n)}</b></li>`; };

// x: letra de avance(); errores: de erroresDe(); frenos: de despuesDe().
export function htmlLetra(x, { errores, frenos, meta, foco, apagada }) {
  if (!x) return cabeza('', ['Todas aprobadas', 'Pasa el mouse por una letra para ver cómo va.', 'sube']);
  const hay = x.ev.length > 0;
  const lentas = frenos.length > 1 ? frenos.filter((f) => f.wpm < HOLGURA * meta).slice(0, 2) : [];
  return cabeza(`<span class="grande${x.l === '´' ? ' tilde' : ''}${x.abierta ? '' : ' cerrada'}" style="${colorLetra(x, meta)}">${esc(may(x.l))}</span>`, estadoLetra(x, meta, foco, apagada)) + (hay ? htmlVelocidad(x.ev, CUANDO) + htmlAciertos(x.ev)
    + bloque('Errores comunes', errores.length ? `<ul class="errores">${errores.slice(0, 2).map(filaError).join('')}</ul>` : '<p class="nota">Ninguno en tus últimas rondas.</p>', errores.length && x.abierta ? ` <a href="#errores/${encodeURIComponent(x.l)}">Practicarlos</a>` : '')
    + (lentas.length ? `<div class="bloque enlinea"><h3>Más lenta después de</h3><p class="caps frenos">${lentas.slice(0, 1).map((f) => `${tecla(f.antes)}<b>${num(f.wpm)}</b><small>wpm</small>`).join('')}</p></div>` : '') : '');
}

// ---------- Gráficos ----------
// A la izquierda la escala; a la derecha, el nombre y número de cada línea punteada. Los 2 últimos puntos van marcados: son los que deciden.
const IZQ = 30, DER = 72;
function grafico(el, { v, lineas, u = '', tope = Infinity, nombre, dos, mover }) {
  const W = el.clientWidth || 280, H = el.clientHeight || 84, fin = v.length - 1, juntos = [...v, ...lineas.map((q) => q.v)];
  const alto = Math.max(...juntos), bajo = Math.min(...juntos), aire = Math.max(1, (12 - (alto - bajo)) / 2), a = Math.max(0, bajo - aire), b = Math.min(tope, alto + aire);
  const redondos = (p) => { const m = []; for (let q = Math.ceil(a / p) * p; q <= b; q += p) m.push(q); return m; }, marcas = [2, 5, 10, 20, 25, 50, 100].map(redondos).find((m) => m.length <= 3) ?? [];
  const x = (i) => (fin ? IZQ + 6 + (i * (W - DER - IZQ - 16)) / fin : W - DER - 10), y = (q) => H - 4 - ((q - a) / (b - a)) * (H - 26);
  // si dos rótulos de la derecha quedan encima, se separan lo justo
  const r = lineas.map((q) => ({ ...q, y: y(q.v), ty: y(q.v) })).sort((p, q) => p.y - q.y);
  if (r.length > 1 && r[1].ty - r[0].ty < 15) { const m = Math.max(8, Math.min(H - 22, (r[0].ty + r[1].ty) / 2 - 7.5)); r[0].ty = m; r[1].ty = m + 15; }
  const L = v.map((q, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(q).toFixed(1)}`).join('');
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${nombre}: de ${num(v[0])}${u} a ${num(v[fin])}${u} en ${v.length} mediciones. ${lineas.map((q) => `${q.largo}: ${num(q.v)}${u}`).join('. ')}.">
  ${marcas.map((q) => `<line class="escala" x1="${IZQ}" x2="${W - DER}" y1="${y(q)}" y2="${y(q)}"/><text x="${IZQ - 6}" y="${y(q) + 4}" text-anchor="end">${q}</text>`).join('')}
  ${fin ? `<path class="area" d="${L}L${x(fin)} ${H - 4}L${x(0)} ${H - 4}Z"/>` : ''}${r.map((q) => `<line class="${q.clase}" x1="${IZQ}" x2="${W - DER}" y1="${q.y}" y2="${q.y}"/><text x="${W - DER + 6}" y="${q.ty + 4}">${q.corto} <tspan>${num(q.v)}${u}</tspan></text>`).join('')}
  <line class="guia" y1="22" y2="${H - 4}" hidden/>${fin ? `<path class="linea" d="${L}"/>` : ''}${dos && fin ? `<circle class="previo" r="4" cx="${x(fin - 1)}" cy="${y(v[fin - 1])}"/>` : ''}<circle r="5"/><text class="valor" text-anchor="middle"></text></svg>`;
  const svg = el.querySelector('svg'), punto = svg.querySelector('circle:not(.previo)'), guia = svg.querySelector('.guia'), valor = svg.querySelector('.valor');
  svg.onpointermove = (e) => { const q = svg.getBoundingClientRect(); mover(Math.max(0, Math.min(fin, Math.round(((e.clientX - q.left - x(0)) / (x(fin) - x(0) || 1)) * fin))), true); };
  svg.onpointerleave = () => mover(fin, false);
  return (i, si) => { const cy = y(v[i]); punto.setAttribute('cx', x(i)); punto.setAttribute('cy', cy); guia.setAttribute('x1', x(i)); guia.setAttribute('x2', x(i)); guia.toggleAttribute('hidden', !si); valor.setAttribute('x', Math.max(IZQ + 16, Math.min(W - DER - 14, x(i)))); valor.setAttribute('y', cy - 9); valor.textContent = `${num(v[i])}${u}`; };
}
// metas: { wpm, aciertos }. total: cuántas rondas hay, para decir hace cuántas fue cada punto.
export function graficos(caja, ev, { metas = {}, total, dos = true }) {
  const G = [...caja.querySelectorAll('[data-curva]')], cuando = caja.querySelector('[data-cuando]'), P = G.some((g) => g.dataset.curva === 'wpm') ? ver(ev) : todos(ev), fin = P.length - 1; if (fin < 0) return;
  const hace = (i) => total - 1 - P[i].ronda, rondas = (n) => (n === 1 ? '1 ronda' : `${n} rondas`), dibuja = [];
  const mover = (i, si) => { dibuja.forEach((f) => f(i, si)); if (cuando) cuando.textContent = si ? (hace(i) ? `hace ${rondas(hace(i))}` : 'última ronda') : fin ? `últimas ${rondas(hace(0) + 1)}` : ''; };
  for (const g of G) {
    const k = g.dataset.curva, v = P.map((p) => (k === 'wpm' ? p.wpm : 100 * p.aciertos)), lineas = [{ v: media(v), clase: 'prom', corto: 'prom.', largo: 'Promedio' }], meta = metas[k];
    if (meta) lineas.unshift({ v: meta, clase: 'meta', corto: 'meta', largo: 'Meta' });
    dibuja.push(grafico(g, { v, lineas, u: k === 'wpm' ? '' : '%', tope: k === 'wpm' ? Infinity : 100, nombre: k === 'wpm' ? 'Velocidad en wpm' : 'Aciertos', dos: dos && !!meta, mover }));
  }
  mover(fin, false);
}
