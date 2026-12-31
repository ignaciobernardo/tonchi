// Las dos secciones para entrar y tipear altiro, ronda tras ronda y sin tarjetas entre medio: Letras (la principal) y Errores.
import { D, F, P, X, ALFABETO, RONDA, esPalabra, avisar, guardarEstado, registrar, deLetras, progreso, misLetras, historial, recientes, misPrioridades, hoy, pesos, nivelDe, subir, marca } from './datos.js';
import { $, escribir, rodear, aparte, tarjeta } from './mesa.js';
import { erroresDe, despuesDe, letraQueToca, REGLA } from './letras.js';
import { letras, unir } from './analisis.js';
import { temas, valorDe, nuevoAvance, temaActual, enOrden, anotar, elegir, fijaDe } from './temas.js';
import { suman } from './piezas.js';
import { filaTema, lateral, informeBloque, nombreTema, resumenTemas } from './informe.js';
import * as Ficha from './ficha.js';

// ---------- Letras ----------
// foco: la letra que toca; vista: la que muestra la ficha; fija: una cerrada que un clic dejó puesta en la ficha.
// apagadas: las que desactivaste con un clic. No se guardan: al recargar la página vuelven a estar todas.
let usadas = [], foco = null, vista, fija = null, abiertas = 0; const apagadas = new Set();
const POCAS = 20; // palabras reales que tienen que quedar para poder desactivar una letra
const texto = (A, sin) => { const f = letraQueToca(A, D.E.meta, sin), con = ALFABETO.slice(0, A.abiertas).filter((l) => !sin.has(l)), v = X.ronda({ abiertas: con, foco: f, usadas }); return { f, v: v.length ? v : X.ronda({ abiertas: con, usadas }) }; };

export function letrasPantalla() { usadas = []; abiertas = progreso().abiertas; rondaLetras(); }
function rondaLetras() {
  const A = progreso(), meta = D.E.meta, nueva = A.abiertas > abiertas ? ALFABETO[A.abiertas - 1] : null; abiertas = A.abiertas; fija = null; vista = undefined;
  const t = texto(A, apagadas), sin = ALFABETO.filter((l) => apagadas.has(l)).join(''); usadas = t.v; foco = t.f;
  rodear({ fila: { clase: 'letras', nombre: 'Letras, de la más usada a la menos usada', html: Ficha.htmlFilaLetras({ ...A, foco }, meta, nueva, apagadas) } });
  $('ronda').innerHTML = Ficha.htmlRonda(deLetras()) + Ficha.htmlAbrir(A, meta, apagadas); $('meta').value = meta;
  escribir({ txt: usadas, alSaltar: rondaLetras, fin(b) { registrar({ ...b, tipo: 'letras', letra: t.f, regla: REGLA, abiertas: A.abiertas, meta, ...(sin ? { sin } : {}) }); rondaLetras(); } });
  verFicha(foco); // después de mostrar la mesa: el gráfico mide su ancho
}
function verFicha(l) {
  if (l === vista) return; vista = l; const A = progreso(), x = A.letras.find((q) => q.l === l), meta = D.E.meta;
  $('ficha').innerHTML = Ficha.htmlLetra(x, { errores: x ? erroresDe(D.C, l) : [], frenos: x ? despuesDe(D.C, l) : [], meta, foco, apagada: apagadas.has(l) });
  if (x) Ficha.graficos($('ficha'), x.ev, { metas: { wpm: meta }, total: deLetras().length });
  $('fila').querySelectorAll('[data-l]').forEach((b) => { b.classList.toggle('vista', b.dataset.l === l && l !== foco); });
}
// Un clic en una letra abierta la saca del texto, y otro la devuelve. Parte un texto nuevo de inmediato.
function alternar(l) {
  if (apagadas.has(l)) apagadas.delete(l);
  else if (X.reales(ALFABETO.slice(0, progreso().abiertas).filter((c) => c !== l && !apagadas.has(c))) < POCAS) { avisar(`Sin ${l === '´' ? 'las tildes' : `la ${l.toUpperCase()}`} no alcanzan las letras para armar palabras.`); return; }
  else apagadas.add(l);
  rondaLetras();
}
// Pasar el mouse por la fila muestra otra letra. Un clic en una cerrada la deja puesta hasta la próxima ronda.
const cual = (e) => e.target.closest?.('[data-l]')?.dataset.l, volver = () => { if ($('fila').classList.contains('letras')) verFicha(fija ?? foco); };
let raton = ''; // si las letras cambian de lugar bajo un mouse quieto, no cuenta como pasar el mouse
const lugar = (e) => `${e.clientX},${e.clientY}`;
addEventListener('mousemove', (e) => { raton = lugar(e); });
$('fila').addEventListener('mouseover', (e) => { const l = cual(e); if (l && lugar(e) !== raton) verFicha(l); });
$('fila').addEventListener('focusin', (e) => { const l = cual(e); if (l) verFicha(l); });
$('fila').addEventListener('mouseleave', volver); $('fila').addEventListener('focusout', volver);
$('fila').addEventListener('click', (e) => { 
  const l = cual(e); if (!l) return; if (!e.target.closest('.cerrada')) { alternar(l); if (!e.detail) $('fila').querySelector(`[data-l="${l}"]`).focus(); return; } // con el teclado, el foco queda en la misma letra
  fija = fija === l ? null : l; vista = undefined; verFicha(l);
});
// Al tipear, la tecla de esa letra se hunde arriba. Baja al instante y sube al soltar.
const PLANA = { á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u', ü: 'u', Dead: '´' }, arriba = (e) => { const k = PLANA[e.key] ?? (e.key || '').toLowerCase(); return k.length === 1 ? $('fila').querySelector(`.letra[data-l="${CSS.escape(k)}"]`) : null; };
addEventListener('keydown', (e) => { if (e.repeat || e.metaKey || e.ctrlKey || e.target?.tagName === 'INPUT') return; arriba(e)?.classList.add('baja'); });
addEventListener('keyup', (e) => arriba(e)?.classList.remove('baja')); addEventListener('blur', () => $('fila').querySelectorAll('.baja').forEach((x) => x.classList.remove('baja')));
$('meta').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === 'Escape') e.target.blur(); });
$('meta').addEventListener('change', (e) => {
  const m = Math.round(Number(e.target.value)); if (!(m >= 15 && m <= 150)) { e.target.value = D.E.meta; avisar('La meta va de 15 a 150 wpm.'); return; }
  D.E.meta = m; guardarEstado(); rondaLetras();
});

// ---------- Errores ----------
// Un problema a la vez, del que más tiempo te quita al que menos (temas.js), hasta lograr su meta en dos rondas seguidas. Las tarjetas de arriba permiten elegir otro.
// Las demás letras de la ronda son las que ya te salen bien. Si no queda nada pendiente, palabras variadas con todo el abecedario.
// `quiero`: letras elegidas a mano (#errores/rt), o [] para solo palabras variadas (#errores/todas). Sin elegir es null.
let S, quiero = null;
const dia = () => (D.E.practicar?.dia === hoy() ? D.E.practicar : (D.E.practicar = nuevoAvance(hoy())));
const temasHoy = () => temas(misPrioridades(), recientes());
const corta = (l) => (l === '´' ? 'tildes' : l.toUpperCase());

export function erroresPantalla(sub) {
  quiero = !sub ? null : sub === 'todas' ? [] : [...new Set(sub)].filter((c) => ALFABETO.includes(c));
  S = { serie: `${Date.now()}`, rs: [], usadas: [], vistos: new Map(), antes: historial(), logrado: null, nota: null }; rondaErrores();
}
function rondaErrores() {
  const hay = historial().reduce((s, r) => s + r.pos, 0) >= 100, T = quiero ? [] : temasHoy(), t = quiero ? null : temaActual(dia(), T);
  if (!hay && !quiero) { rodear({ fila: { nombre: 'Errores', html: '' }, lado: null }); aparte('<h2>Todavía no hay errores para practicar</h2><p>Escribe un par de rondas en Letras y aquí aparece lo que más te cuesta.</p><a class="accion" href="#letras">Ir a Letras</a>'); return; }
  const foco = quiero || t?.foco || [], libre = foco.length ? 'Las letras que elegiste' : quiero ? 'Todo el abecedario' : 'No te queda ningún error pendiente';
  let txt, datos = foco.length ? { enfoque: foco.join('+') } : {}, suma = '', e = null;
  if (t) {
    const fija = fijaDe(t.p), L = letras(recientes());
    if (t.p.tipo !== 'mano') { const antes = t.nivel; e = P.escalon([...foco, fija], (t.nivel ??= nivelDe(t.k))); t.nivel = e.nivel; suma = suman(e, antes === undefined || t.visto === e.nivel); t.visto = e.nivel; }
    const s = new Set([...misLetras(), ...foco.join(''), ...fija, ...(e?.sumadas || []), ...Object.keys(L).filter((c) => L[c].op >= 15 && L[c].tasa <= 0.08)]);
    txt = P.ronda(RONDA, { foco, fija, set: P.cuantas(s) >= 200 ? s : undefined, sumadas: e?.sumadas, pesos: pesos(), usadas: S.usadas.slice(-RONDA * 6) });
    datos = { tema: t.id, enfoque: t.tiempo ? [...t.p.e].join('+') : t.k, ...(e ? marca(e) : {}) };
  } else txt = P.ronda(RONDA, { foco, pesos: pesos(), usadas: S.usadas.slice(-RONDA * 6) });
  S.usadas.push(...txt);
  const titulo = t ? null : foco.length ? `Practicas ${foco.map(corta).join(', ')}` : 'Palabras variadas', siguen = t ? enOrden(dia(), T).filter((x) => x.id !== t.id).slice(0, 3) : [];
  rodear({ fila: { clase: 'fila-tema', nombre: 'Lo que practicas', html: filaTema(t, { titulo, nota: libre, logrado: S.logrado, suma, siguen, volver: !!quiero }) },
    lado: `${lateral(S.rs, { antes: S.antes, esPalabra, nota: S.nota })}${S.rs.length ? '<footer><button type="button" class="accion suave" data-hacer="informe">Ver cómo te fue</button></footer>' : ''}` });
  S.logrado = null;
  escribir({ txt, alSaltar: rondaErrores, fin(b) {
    const r = registrar({ ...b, tipo: 'practica', ...datos, serie: S.serie, ronda: S.rs.length + 1 }); S.rs.push(r); S.nota = null;
    if (t) {
      const valor = valorDe(t, r), estado = anotar(dia(), valor); if (valor !== null) S.vistos.set(t.id, { t, listo: estado === 'superado' });
      if (estado === 'superado') S.logrado = t; else if (t.nivel !== undefined) t.nivel = subir(t.nivel, r, t.k);
      guardarEstado(); S.nota = { t, valor, estado };
    }
    rondaErrores();
  } });
}
const enumera = (v) => (v.length > 1 ? `${v.slice(0, -1).join(', ')} y ${v.at(-1)}` : v[0]);
async function comoTeFue() {
  const r = unir(S.rs), n = S.rs.length, T = [...S.vistos.values()], ya = T.filter((q) => q.listo).map((q) => nombreTema(q.t));
  const inf = informeBloque({ r, rs: S.rs, titulo: ya.length ? `Superaste ${enumera(ya)}` : `${n} ${n === 1 ? 'ronda lista' : 'rondas listas'}`, antes: historial().filter((x) => x.id !== r.id), esPalabra, extra: T.length ? resumenTemas(T) : '' });
  const v = await tarjeta(inf.html, [{ t: 'Seguir practicando', v: 'sig' }, { t: 'Ir a Letras', v: 'letras' }], { espera: 1500, montar: inf.montar });
  if (v === 'letras') location.hash = '#letras'; else if (v === 'sig') erroresPantalla(location.hash.split('/')[1] && decodeURIComponent(location.hash.split('/')[1]));
}
function elegirLetras() {
  const caja = aparte(`<h2>¿Qué letras quieres practicar?</h2><div class="chips" role="group" aria-label="Letras para practicar">${[...'abcdefghijklmnñopqrstuvwxyz´'].map((c) => `<button type="button" aria-pressed="false" data-c="${c}"${c === '´' ? ' aria-label="tildes"' : ''}>${c.toUpperCase()}</button>`).join('')}</div><div class="botones"><button type="button" class="accion" data-ir="letras">Practicar estas letras</button><button type="button" class="accion suave" data-ir="todas">Palabras variadas</button><button type="button" class="accion suave" data-ir="">Volver</button></div>`), mias = new Set();
  caja.querySelectorAll('[data-c]').forEach((b) => (b.onclick = () => { const c = b.dataset.c; mias.has(c) ? mias.delete(c) : mias.add(c); b.setAttribute('aria-pressed', mias.has(c)); }));
  caja.querySelectorAll('[data-ir]').forEach((b) => (b.onclick = () => {
    const v = b.dataset.ir; if (v === 'letras' && !mias.size) { avisar('Marca al menos una letra.'); return; }
    const h = v ? `#errores/${v === 'todas' ? v : encodeURIComponent([...mias].join(''))}` : '#errores'; if (location.hash === h) erroresPantalla(v && (v === 'todas' ? v : [...mias].join(''))); else location.hash = h;
  }));
}
$('fila').addEventListener('click', (e) => {
  const b = e.target.closest?.('[data-tema], [data-hacer]'); if (!b) return;
  if (b.dataset.hacer === 'elegir') { elegirLetras(); return; }
  elegir(dia(), temasHoy(), b.dataset.tema); guardarEstado(); rondaErrores();
});
$('lado').addEventListener('click', (e) => { if (e.target.closest?.('[data-hacer=informe]')) comoTeFue(); });
