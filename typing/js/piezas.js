// Piezas visuales compartidas: teclas, errores, comparaciones y palabras.
import { describir, wpm } from './analisis.js';
import { esc } from './tecleo.js';

export const num = (x) => Math.round(x), may = (l) => l.toUpperCase();
export const pct = (x) => `${100 * x < 10 && x > 0 ? (100 * x).toFixed(1).replace('.', ',') : num(100 * x)}%`;
export const tecla = (l, c = '') => `<i class="cap ${c}">${esc(may(l))}</i>`;
const flecha = '<svg class="flecha" viewBox="0 0 18 12" aria-hidden="true"><path d="M1 6h14M11 1.5 15.5 6 11 10.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

// Lo que querías apretar y lo que salió.
export function teclas(p) {
  const [a, b] = p.e;
  switch (p.tipo) {
    case 'roce': return `<span class="juntas">${tecla(a)}${tecla(p.p, 'mal')}</span>`;
    case 'inversion': return `<span class="juntas">${tecla(a)}${tecla(b)}</span>${flecha}<span class="juntas">${tecla(b, 'mal')}${tecla(a, 'mal')}</span>`;
    case 'omision': return `${tecla(a)}${flecha}<i class="cap nada"></i>`;
    case 'doble': return `${tecla(a)}${flecha}<span class="juntas">${tecla(a, 'mal')}${tecla(a, 'mal')}</span>`;
    case 'dispersa': return `${tecla(a)}${flecha}<span class="juntas">${p.con.slice(0, 2).map((c) => tecla(c, 'mal')).join('')}</span>`;
    case 'arrastre': return `${tecla(p.e)}<span class="mas">+</span><span class="juntas">${p.con.slice(0, 2).map((c) => tecla(c, 'mal')).join('')}</span>`;
    case 'combo': return `<span class="juntas">${tecla(a, 'lenta')}${tecla(b, 'lenta')}</span>`;
    case 'lenta': case 'irregular': return tecla(a, 'lenta');
    case 'tilde': return tecla(p.e === '´' ? '´' : a, 'mal');
    case 'mano': return '';
    default: return `${tecla(a)}${flecha}${tecla(p.p, 'mal')}`;
  }
}
// La palabra con el error a la vista: letra que iba, tachada, y la que salió.
export function ejemplo(x) {
  if (!x) return '';
  const largo = x.tipo === 'inversion' ? 2 : 1, a = x.w.slice(0, x.i), va = x.w.slice(x.i, x.i + largo), b = x.w.slice(x.i + largo);
  const sale = x.tipo === 'omision' ? '' : x.tipo === 'inversion' ? x.p : x.p, queda = x.tipo === 'roce' || x.tipo === 'doble';
  return `<span class="ejemplo">${esc(a)}${queda ? esc(va) : `<del>${esc(va)}</del>`}${sale ? `<ins>${esc(sale)}</ins>` : ''}${esc(b)}</span>`;
}
const demora = (p) => (p.tipo === 'lenta' ? p.ms - p.ms / p.veces : p.ms - p.normal);
// Una fila por problema: teclas, qué pasa, palabra de ejemplo y qué tan seguido.
export function fallas(items) {
  const max = Math.max(0.2, ...items.map((p) => p.tasa || 0));
  return `<ul class="fallas">${items.map((p) => {
    const d = describir(p), t = p.tipo === 'lenta' || p.tipo === 'combo', k = t ? Math.min(1, demora(p) / 300) : p.tasa / max;
    const valor = t ? `<b>${num(wpm(p.ms))} wpm</b><small>tu ritmo: ${num(wpm(p.ms - demora(p)))}</small>` : p.tipo === 'mano' ? `<b>${p.n}</b><small>veces</small>` : p.tipo === 'irregular' ? '' : p.tipo === 'arrastre' ? `<b>${pct(p.tasa)}</b><small>sin ${p.e === '´' ? 'tilde' : may(p.e)}: ${pct(p.sin)}</small>` : `<b>${pct(p.tasa)}</b><small>${p.n} de ${p.op}</small>`;
    return `<li><span class="teclas" aria-hidden="true">${teclas(p)}</span><span class="que">${esc(d.titulo)}${p.ej ? `<small>${ejemplo(p.ej)}</small>` : ''}</span><span class="barra ${t ? 'lenta' : ''}" aria-hidden="true">${valor && p.tipo !== 'mano' ? `<i style="width:${num(Math.max(0.03, k) * 100)}%"></i>` : ''}</span><span class="valor">${valor}</span></li>`;
  }).join('')}</ul>`;
}

// Letras que entran a una ronda para hacerla más difícil.
export const suman = ({ nuevas, todas }, siguen) => (!nuevas.length ? '' : `<span class="suman">${todas ? 'Con todo el abecedario' : `${siguen ? 'Con' : nuevas.length > 1 ? 'Se suman' : 'Se suma'} <span class="juntas">${nuevas.map((l) => tecla(l)).join('')}</span>`}</span>`);

const TXT = { mejor: 'Mejor', peor: 'Peor', igual: 'Parecido', pocos: 'Faltan datos', dificil: 'Más difícil' };
export const sello = (e) => `<span class="sello ${e}">${TXT[e]}</span>`;
// Antes y ahora de cada problema, con dos barras. filas: [{ p, a, b, u: '%'|'wpm', estado }]
export function antesAhora(filas) {
  const max = { '%': Math.max(0.05, ...filas.filter((f) => f.u === '%').flatMap((f) => [f.a, f.b])), wpm: Math.max(1, ...filas.filter((f) => f.u === 'wpm').flatMap((f) => [f.a, f.b])) };
  const v = (f, x) => (f.u === '%' ? pct(x) : `${num(x)} wpm`), barra = (f, x, n, c) => `<span class="par"><span>${n}</span><span class="barra ${c}" aria-hidden="true"><i style="width:${num(Math.max(0.01, x / max[f.u]) * 100)}%"></i></span><b>${v(f, x)}</b></span>`;
  return `<ul class="cambios">${filas.map((f) => `<li><span class="teclas" aria-hidden="true">${teclas(f.p)}</span><div><p>${esc(describir(f.p).titulo)} ${sello(f.estado)}</p>${barra(f, f.a, 'Antes', 'antes')}${barra(f, f.b, 'Ahora', f.estado)}</div></li>`).join('')}</ul>`;
}

const quePaso = (e) => (e.tipo === 'perdida' ? 'te saltaste varias letras' : e.tipo === 'omision' ? `te saltaste la ${may(e.e)}` : e.tipo === 'inversion' ? `salió «${e.p}»` : e.tipo === 'doble' ? `se repitió la ${may(e.e)}` : e.tipo === 'roce' ? `se coló la ${may(e.p)}` : e.tipo === 'tilde' ? 'fue la tilde' : e.p?.trim() ? `apretaste ${may(e.p)}` : 'apretaste espacio');
const detalle = (g) => {
  const v = [...new Set(Object.values(g.mal))], sal = [...new Set(v.filter((e) => ['vecina', 'dedo', 'espejo', 'otra'].includes(e.tipo) && e.p?.trim()).map((e) => may(e.p)))], resto = [...new Set(v.filter((e) => !['vecina', 'dedo', 'espejo', 'otra'].includes(e.tipo)).map(quePaso))];
  return [...(sal.length ? [`apretaste ${sal.slice(0, 2).join(' y ')}`] : []), ...resto].slice(0, 2).join(', ') || 'se te enredó';
};
export const marcada = (g) => `<span class="mono">${[...g.w].map((c, i) => (g.mal[i] ? `<mark>${esc(c)}</mark>` : esc(c))).join('')}</span>`;
// Lo mismo que `fallas`, en una línea por problema.
export const fallasChicas = (items) => `<ul class="chicas">${items.map((p) => `<li><span class="teclas" aria-hidden="true">${teclas(p)}</span><span><span class="oculto">${esc(describir(p).titulo)}, </span>${p.n} veces</span></li>`).join('')}</ul>`;
export function palabras({ peores, mejores }) {
  if (!peores.length && !mejores.length) return '';
  const col = (t, v, f) => (v.length ? `<section><h2>${t}</h2><ul class="palabras">${v.map(f).join('')}</ul></section>` : '');
  return `<div class="dos">${col('Palabras que más te costaron', peores, (g) => `<li>${marcada(g)}<span class="suave">${esc(detalle(g))}${g.con > 1 ? `, ${g.con} veces` : ''}</span></li>`)}${col('Las que mejor te salieron', mejores, (g) => `<li><span class="mono">${esc(g.w)}</span><span class="suave">${num(wpm(g.ms))} wpm, sin errores</span></li>`)}</div>`;
}
