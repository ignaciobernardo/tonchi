// Motor de la pantalla Letras: qué letras están abiertas, cuál toca y a qué velocidad va cada una. Sin DOM.
// Todo se calcula repasando las rondas guardadas en orden; no hay un progreso aparte que se pueda desajustar.
// Regla de oro: lo que decide es lo mismo que se ve en pantalla y se puede sacar a mano desde el gráfico.
import { base, llevaTilde } from './teclado.js';

export const PARTIDA = 5;     // letras abiertas al empezar. Con 4 (E A O S) casi toda E venía tras S o A, sus pares más lentos: no se podía aprobar
export const ULTIMAS = 2;     // se aprueba con el promedio de las últimas 2 rondas
export const MUESTRA = 10;    // con menos apariciones, la ronda se junta con la siguiente: 3 teclas no miden una letra
export const HOLGURA = 0.9;   // una letra aprobada recién se pierde bajo el 90% de la meta: entre 90 y 100% es variación normal
export const META = 55;       // wpm
// La regla 2 pide también la velocidad de la ronda para abrir una letra. Lo abierto antes se respeta; lo que se haya abierto después con la regla antigua, no.
// Con la regla 3 los errores no detienen el cursor y la velocidad de la ronda cuenta solo las letras correctas. Las rondas anteriores no abren letras al volver a medirlas: vale lo que quedó anotado.
export const REGLA = 3;
const DESDE = 1798486745000; // 28-12-2026, 16:39
const PAUSA = 2500;           // una espera más larga es una pausa, no velocidad
const TOPE = 3000;            // lo máximo que cuenta una espera en el tiempo de la ronda

export const wpm = (ms) => 12000 / ms; // 5 letras por palabra
export const media = (v) => (v.length ? v.reduce((s, x) => s + x, 0) / v.length : null);
const mediana = (v) => v.toSorted((a, b) => a - b)[v.length >> 1];
// La letra que se practica con cada carácter. Las tildes son una sola letra: «´».
export const letraDe = (c) => (/[a-zñ]/.test(base(c)) ? (llevaTilde(c) ? '´' : base(c)) : null);
export const ordenLetras = (F) => Object.keys(F.l).filter((l) => letraDe(l) || l === '´').sort((a, b) => F.l[b] - F.l[a]);

// Resume una ronda. Por letra: cuántas veces salió bien a la primera (`ok` de `n`) y cuánto demoró en esas veces (`ms`, promedio de `medidas`).
// - La primera letra de cada palabra no cuenta para la velocidad, porque mide lo que demoras en leer la palabra. Solo se usa si casi no hay otras.
// - Una duda larga cuenta como máximo 3 veces tu ritmo de la ronda: una sola espera no puede hundir la letra.
// - La tecla que sigue a un error no mide esa letra, sino la sorpresa.
// La velocidad de la ronda cuenta solo las letras correctas y no el tiempo de corregir: equivocarse no te frena, pero apretar rápido y mal tampoco suma.
export function medir(b) {
  const T = b.txt.join(' '), ini = []; let a = 0;
  for (const w of b.txt) { ini.push(a); a += w.length + 1; }
  const L = {}, por = new Map(), ritmo = []; let ms = 0;
  b.tec.forEach(([c, t, wi, ci], n) => {
    const i = ini[wi] + ci, ant = b.tec[n - 1], dt = n ? t - ant[1] : null, limpia = !n || ant[0] === T[ini[ant[2]] + ant[3]];
    if (por.has(i)) return; if (n) ms += Math.min(TOPE, dt);
    por.set(i, { bien: c === T[i], dt, inicial: ci === 0, limpia }); if (dt && c === T[i]) ritmo.push(dt);
  });
  const tope = ritmo.length ? 3 * mediana(ritmo) : Infinity; let ok = 0;
  for (const [i, k] of por) {
    const l = letraDe(T[i]); if (k.bien) ok++;
    if (!l) continue;
    const x = (L[l] ||= { n: 0, ok: 0, dentro: [], inicio: [] }), teclas = l === '´' ? 2 : 1; x.n++; if (k.bien) x.ok++; // una tilde son dos teclas
    if (k.bien && k.limpia && k.dt !== null && k.dt <= PAUSA) x[k.inicial ? 'inicio' : 'dentro'].push(Math.min(tope, k.dt / teclas));
  }
  const letras = {};
  for (const l in L) { const { n, ok: bien, dentro, inicio } = L[l], v = dentro.length >= MUESTRA ? dentro : [...dentro, ...inicio]; letras[l] = { n, ok: bien, medidas: v.length, ms: media(v) }; }
  return { t: b.t, meta: b.meta, abiertas: b.regla >= 2 || b.t < DESDE ? b.abiertas : 0, abre: b.regla >= REGLA && !b.sin, sin: b.sin || '', letras, wpm: ms ? (wpm(ms / (por.size - 1)) * ok) / por.size : 0, aciertos: por.size ? ok / por.size : 0 };
}

// Junta rondas hasta reunir `minimo` en `campo`. Cada punto es lo que se dibuja en el gráfico y lo que decide si pasas.
// q: { ronda, t, n, ok, medidas, ms }
export function sumarPunto(x, q, campo, minimo) {
  const p = (x.junta ||= { n: 0, ok: 0, medidas: 0, suma: 0 }); p.n += q.n; p.ok += q.ok; p.medidas += q.medidas; p.suma += (q.ms || 0) * q.medidas;
  if (p[campo] < minimo) return false;
  x.ev.push({ ronda: q.ronda, t: q.t, n: p.n, wpm: p.medidas ? wpm(p.suma / p.medidas) : null, aciertos: p.ok / p.n }); x.junta = null; return true;
}
export const ultimas = (ev, k) => (ev.length < ULTIMAS ? null : media(ev.slice(-ULTIMAS).map((p) => p[k])));

// rondas: resultados de medir(), de la más antigua a la más nueva.
export function avance(rondas, orden, meta = META) {
  const L = orden.map((l) => ({ l, n: 0, ok: 0, ev: [], junta: null, valor: null, paso: 0, caida: false })), de = new Map(L.map((x) => [x.l, x]));
  let abiertas = PARTIDA, ritmo = null, previa = null; // ritmo: velocidad de la ronda completa, promedio de las últimas 2. Las rondas con letras desactivadas (`sin`) no cuentan aquí ni abren letras: son más fáciles
  // `paso`: con qué meta aprobó. Si subes la meta, hay que aprobar con la nueva.
  const revisar = (m, abre = true) => {
    const A = L.slice(0, abiertas);
    for (const x of A) { if (x.valor === null) continue; if (Math.round(x.valor) >= m) { x.paso = Math.max(x.paso, m); x.caida = false; } else if (x.paso >= m && x.valor < HOLGURA * m) { x.paso = 0; x.caida = true; } }
    if (abre && abiertas < L.length && A.every((x) => x.paso >= m) && Math.round(ritmo ?? 0) >= m) abiertas++; // no basta con las letras: la ronda entera también tiene que ir a la meta
  };
  rondas.forEach((r, ronda) => {
    abiertas = Math.min(L.length, Math.max(abiertas, r.abiertas || 0)); // lo que ya se abrió no se cierra, aunque cambie la meta
    for (const l in r.letras) {
      const x = de.get(l), q = r.letras[l]; if (!x) continue;
      x.n += q.n; x.ok += q.ok; if (sumarPunto(x, { ...q, ronda, t: r.t }, 'medidas', MUESTRA)) x.valor = ultimas(x.ev, 'wpm');
    }
    if (!r.sin) { ritmo = previa === null ? null : media([previa, r.wpm]); previa = r.wpm; }
    revisar(r.meta || meta, r.abre);
  });
  revisar(meta, rondas.at(-1)?.abre); // por si cambiaste la meta después de la última ronda
  const letras = L.map((x, i) => ({ ...x, abierta: i < abiertas, lograda: i < abiertas && x.paso >= meta, caida: i < abiertas && x.caida }));
  return { letras, abiertas, foco: letraQueToca({ letras, ritmo }, meta), aprobadas: letras.filter((x) => x.lograda).length, ritmo, sigue: orden[abiertas] ?? null };
}
// Primero las que ya habías pasado y bajaron; después, la más lenta. Una letra sin medir es la más lenta de todas. Con todas aprobadas y la ronda bajo la meta, toca la más lenta de todas.
// `sin`: letras desactivadas, que no se practican.
export function letraQueToca({ letras, ritmo }, meta, sin = new Set()) {
  const v = (x) => x.valor ?? x.ev.at(-1)?.wpm ?? 0, lentas = (V) => V.toSorted((a, b) => b.caida - a.caida || v(a) - v(b)), A = letras.filter((x) => x.abierta && !sin.has(x.l)), lista = !sin.size && Math.round(ritmo ?? 0) >= meta;
  return (lentas(A.filter((x) => !x.lograda))[0] ?? (lista ? null : lentas(A)[0]))?.l ?? null;
}

// Los errores más repetidos con una letra, en sus últimas ~80 apariciones (3 o 4 rondas): lo que ya dejaste de hacer no se muestra. Usa el `err` que arma clasificar() en analisis.js.
const CAMBIO = new Set(['vecina', 'dedo', 'espejo', 'otra', 'mayus']);
export function erroresDe(rondas, l, max = 3) {
  const G = new Map(); let n = 0;
  for (let i = rondas.length - 1; i >= 0 && n < 80; i--) {
    n += rondas[i].letras?.[l]?.n ?? rondas[i].op?.[l] ?? 0;
    for (const { tipo, e, p } of rondas[i].err || []) {
      if (tipo === 'mano' || !(tipo === 'inversion' ? e.includes(l) : e === l)) continue;
      const t = CAMBIO.has(tipo) ? 'cambio' : tipo, k = `${t}|${e}|${p}`; if (!G.has(k)) G.set(k, { tipo: t, e, p, n: 0 }); G.get(k).n++;
    }
  }
  return [...G.values()].sort((a, b) => b.n - a.n).slice(0, max);
}

// A qué velocidad va `l` después de cada letra, de la más lenta a la más rápida, con sus últimas 2 mediciones de al menos 10 apariciones.
export function despuesDe(rondas, l) {
  const P = {}; rondas.forEach((r, ronda) => { const tope = 3 * (mediana(Object.values(r.lat).flat()) || Infinity); for (const id in r.latb) if (id[1] === l && id[0] !== l) { const v = r.latb[id].map((ms) => Math.min(ms, tope)); sumarPunto((P[id[0]] ||= { ev: [], junta: null }), { ronda, t: r.t, n: v.length, ok: v.length, medidas: v.length, ms: media(v) }, 'medidas', MUESTRA); } });
  return Object.entries(P).filter(([, x]) => x.ev.length).map(([antes, x]) => ({ antes, wpm: media(x.ev.slice(-ULTIMAS).map((p) => p.wpm)) })).sort((a, b) => a.wpm - b.wpm);
}
