// Clasifica errores a partir de las teclas crudas y saca patrones. Sin DOM: se prueba con node --test.
import { TECLA, DEDOS, base, llevaTilde, vecinas, mismoDedo, espejo, corrida } from './teclado.js';
import { ORDEN } from './practica.js';

export const MS_ROCE = 120; // corregir a conciencia toma más de ~200 ms: bajo esto las teclas salieron juntas
const MAX_LAT = 2500;
const esLetra = (c) => !!c && /[a-zñ]/.test(base(c));
const suma = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; };
export function mediana(v) {
  if (!v.length) return 0;
  const s = [...v].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
// Velocidad de una letra: a cuántas palabras por minuto irías si todas te tomaran lo mismo (5 letras por palabra).
export const wpm = (ms) => 12000 / ms;
const cuantil = (s, q) => s[Math.min(s.length - 1, Math.floor(q * s.length))];

function sustitucion(e, p) {
  if (llevaTilde(e) !== llevaTilde(p) && base(e) === base(p)) return { tipo: 'tilde', e: llevaTilde(e) ? '´' : base(e), p: base(p) };
  if (e.toLowerCase() === p.toLowerCase()) return { tipo: 'mayus', e: base(e), p: base(p) };
  const a = base(e), b = base(p);
  if (!esLetra(a) || !esLetra(b)) return { tipo: 'otra', e: a, p: b };
  if (mismoDedo(a, b)) return { tipo: 'dedo', e: a, p: b };
  if (vecinas(a, b)) return { tipo: 'vecina', e: a, p: b };
  if (espejo(a, b)) return { tipo: 'espejo', e: a, p: b };
  return { tipo: 'otra', e: a, p: b };
}

// ¿Lo tipeado coincide con lo esperado, pero con una mano movida una tecla al lado?
function manoCorrida(esperado, tipeado) {
  const m = TECLA[base(esperado[0] || '')]?.mano;
  if (!m) return null;
  for (const dir of [-1, 1]) {
    let n = 0, hasta = 0;
    for (let j = 0; j < Math.min(5, esperado.length, tipeado.length); j++) {
      const t = TECLA[base(esperado[j])];
      if (!t || t.mano !== m) continue;
      if (corrida(esperado[j], dir) !== base(tipeado[j])) break;
      n++; hasta = j;
    }
    if (n >= 2) return { tipo: 'mano', e: m, p: dir > 0 ? 'der' : 'izq', largo: n, hasta };
  }
  return null;
}

function nuevo() { return { op: {}, opb: {}, lat: {}, latb: {}, err: [], pal: [], pos: 0, ok: 0, ms: 0, total: 0, racha: 0 }; }

function contarOportunidad(r, prev, c) {
  r.pos++;
  if (llevaTilde(c)) suma(r.op, '´'); else suma(r.op, base(c));
  if (prev && esLetra(prev) && esLetra(c)) suma(r.opb, base(prev) + base(c));
}
function guardarLatencia(r, prev, c, dt) {
  if (dt > MAX_LAT || !esLetra(c) || llevaTilde(c) || c !== c.toLowerCase()) return;
  (r.lat[base(c)] ||= []).push(dt);
  if (prev && esLetra(prev)) (r.latb[base(prev) + base(c)] ||= []).push(dt);
}

// Cuenta solo el primer intento por posición. Desde la versión 3 el cursor sigue aunque te equivoques (seguir.js) y la posición de cada tecla ya dice qué pasó.
// En las rondas anteriores esperaba la tecla correcta. El tiempo que tomaba corregir no entra en `ms`, así las dos se pueden comparar.
function clasificarFirme(b) {
  const r = nuevo(), T = b.txt.join(' ');
  const ini = []; let a = 0;
  for (const w of b.txt) { ini.push(a); a += w.length + 1; }
  const P = b.tec.map(([c, t, wi, ci]) => ({ c, t, i: ini[wi] + ci }));
  let visto = -1, van = 0, corrige = 0, misma = -1; const sigue = b.v >= 3; // `misma`: hasta qué letra llega un error que ya se contó
  P.forEach((k, n) => {
    if (k.i <= visto) { corrige += Math.min(3000, k.t - P[n - 1].t); return; }
    visto = k.i;
    const x = T[k.i], ant = P[n - 1], sig = P[n + 1], prev = T[k.i - 1];
    contarOportunidad(r, prev, x);
    const dt = ant ? k.t - ant.t : 0;
    if (k.c === x) {
      r.ok++; r.racha = Math.max(r.racha, ++van);
      if (ant && ant.c === T[ant.i]) guardarLatencia(r, prev, x, dt);
      return;
    }
    van = 0; if (k.i <= misma) return;
    const g2 = sig ? sig.t - k.t : Infinity, sigX = sig && sig.i === k.i && sig.c === x;
    let e;
    // si el cursor avanzó sin la letra correcta, ya se sabe qué pasó: saltó una, saltó varias, cruzó dos, corrió la mano o cambió una por otra
    if (sig?.i > k.i + 2) e = { tipo: 'perdida', e: '', p: '' };
    else if (sig?.i === k.i + 2) e = { tipo: 'omision', e: base(x), p: '' };
    else if (sigue && sig?.i === k.i + 1 && k.c === T[k.i + 1] && sig.c === x) { e = { tipo: 'inversion', e: base(x) + base(k.c), p: base(k.c) + base(x) }; misma = k.i + 1; }
    else if (sig?.i === k.i + 1) { e = (sigue && manoCorrida(T.slice(k.i, k.i + 5), P.slice(n, n + 5).filter((q, j) => q.i === k.i + j).map((q) => q.c))) || sustitucion(x, k.c); if (e.tipo === 'mano') misma = k.i + e.hasta; }
    else if (sigX && g2 < MS_ROCE && vecinas(k.c, x) && k.c !== T[k.i + 1]) e = { tipo: 'roce', e: base(x), p: base(k.c) };
    else if (prev && base(k.c) === base(prev) && esLetra(prev)) e = { tipo: 'doble', e: base(prev), p: base(prev) };
    else if (prev && vecinas(k.c, prev) && dt < MS_ROCE && (sigX || !vecinas(k.c, x))) e = { tipo: 'roce', e: base(prev), p: base(k.c) };
    // si la segunda tecla llega a ritmo normal, los dedos se adelantaron; si tarda, fue un error corregido
    else if (k.c === T[k.i + 1] && esLetra(k.c) && sigX && g2 <= 1.3 * dt + 50) e = { tipo: 'inversion', e: base(x) + base(k.c), p: base(k.c) + base(x) };
    else if (sigue) e = sustitucion(x, k.c);
    else e = (!sigX && manoCorrida(T.slice(k.i, k.i + 5), P.slice(n, n + 5).map((q) => q.c)))
      || (k.c === T[k.i + 1] && esLetra(x) && (!vecinas(k.c, x) || sig?.c === T[k.i + 2]) ? { tipo: 'omision', e: base(x), p: '' } : sustitucion(x, k.c));
    let j = n + 1; while (P[j] && P[j].i === k.i && P[j].c !== x) j++;
    const rec = !sigue && P[j]?.i === k.i ? P[j].t - k.t : 0;
    const wi = b.tec[n][2], ci = b.tec[n][3], atras = ['roce', 'doble'].includes(e.tipo) && e.e !== base(x) ? 1 : 0;
    r.err.push({ ...e, prev: prev ? base(prev) : ' ', dt, rec, w: b.txt[wi], wi, i: ci - atras });
  });
  const por = {}; b.tec.forEach((k) => (por[k[2]] ||= []).push(k));
  for (const wi in por) {
    const W = b.txt[wi], K = por[wi], fin = K.find((k) => k[3] === W.length - 1 && k[0] === W[k[3]]) ?? (sigue ? K.find((k) => k[3] >= W.length - 1) : null);
    if (fin && W.length > 1) r.pal.push({ w: W, ms: (fin[1] - K[0][1]) / (W.length - 1), mal: r.err.filter((e) => e.wi === +wi && e.i >= 0 && e.i < W.length) });
  }
  r.total = tiempoActivo(P); r.ms = r.total - corrige;
  return r;
}

function alinear(a, b) { // a: esperado, b: tipeado. Distancia con transposición de letras contiguas.
  const n = a.length, m = b.length, D = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => (i ? (j ? 0 : i) : j)));
  const tr = (i, j) => i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1] && a[i - 1] !== a[i - 2];
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) {
    D[i][j] = Math.min(D[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1), D[i - 1][j] + 1, D[i][j - 1] + 1, tr(i, j) ? D[i - 2][j - 2] + 1 : Infinity);
  }
  const ops = []; let i = n, j = m;
  while (i || j) {
    if (i && j && a[i - 1] === b[j - 1] && D[i][j] === D[i - 1][j - 1]) { ops.push(['ok', --i, --j]); continue; }
    if (tr(i, j) && D[i][j] === D[i - 2][j - 2] + 1) { i -= 2; j -= 2; ops.push(['inv', i, j]); continue; }
    if (i && j && D[i][j] === D[i - 1][j - 1] + 1) { ops.push(['sus', --i, --j]); continue; }
    if (j && D[i][j] === D[i][j - 1] + 1) { ops.push(['ext', i, --j]); continue; }
    ops.push(['omi', --i, j]);
  }
  return { ops: ops.reverse(), d: D[n][m] };
}

// Modo libre, hasta la versión 2: no se corrige, el espacio cierra la palabra. Se alinea cada palabra completa.
function clasificarLibre(b) {
  const r = nuevo(), por = {}, P = b.tec.map(([c, t, wi]) => ({ c, t, wi })); let van = 0;
  P.forEach((k, n) => { k.dt = n ? k.t - P[n - 1].t : 0; k.g2 = P[n + 1] ? P[n + 1].t - k.t : Infinity; (por[k.wi] ||= []).push(k); });
  for (const wi of Object.keys(por)) {
    const W = b.txt[wi], espacio = por[wi].some((k) => k.c === ' '), K = por[wi].filter((k) => k.c !== ' ');
    if (!K.length || (!espacio && K.length < W.length)) continue; // la última palabra puede quedar cortada por el tiempo
    [...W].forEach((c, i) => contarOportunidad(r, W[i - 1], c));
    if (espacio) { r.pos++; r.ok++; }
    const { ops, d } = alinear([...W], K.map((k) => k.c));
    r.ok += ops.filter((o) => o[0] === 'ok').length;
    ops.forEach((o) => { van = o[0] === 'ok' ? van + 1 : 0; r.racha = Math.max(r.racha, van); }); if (van) van++; // el espacio también cuenta
    const pal = { w: W, ms: K.length > 1 ? (K.at(-1).t - K[0].t) / (K.length - 1) : 0, mal: [] }; if (W.length > 1) r.pal.push(pal);
    ops.forEach(([o, i, j], n) => {
      if (o === 'ok' && j > 0 && ops[n - 1]?.[0] === 'ok') guardarLatencia(r, W[i - 1], W[i], K[j].dt);
    });
    const reg = (e, i, k) => { const x = { ...e, prev: i > 0 ? base(W[i - 1]) : ' ', dt: k ? k.dt : 0, w: W, wi: +wi, i: ['roce', 'doble'].includes(e.tipo) && W[i - 1] && e.e === base(W[i - 1]) ? i - 1 : Math.min(i, W.length - 1) }; r.err.push(x); pal.mal.push(x); };
    const pri = ops.find((o) => o[0] === 'sus');
    const mano = pri && manoCorrida(W.slice(pri[1]), K.slice(pri[2]).map((k) => k.c));
    if (mano) { reg(mano, pri[1], K[pri[2]]); continue; }
    if (W.length > 3 && d > W.length * 0.6) { reg({ tipo: 'perdida', e: '', p: '' }, 0, K[0]); continue; }
    for (const [o, i, j] of ops) {
      if (o === 'ok') continue;
      if (o === 'sus') reg(sustitucion(W[i], K[j].c), i, K[j]);
      else if (o === 'inv') reg({ tipo: 'inversion', e: base(W[i]) + base(W[i + 1]), p: base(W[i + 1]) + base(W[i]) }, i, K[j]);
      else if (o === 'omi') reg({ tipo: 'omision', e: base(W[i]), p: '' }, i, null);
      else {
        const k = K[j], a = W[i - 1], s = W[i], va = a && vecinas(k.c, a), vs = s && vecinas(k.c, s);
        if ((a && base(a) === base(k.c)) || (s && base(s) === base(k.c))) reg({ tipo: 'doble', e: base(k.c), p: base(k.c) }, i, k);
        else if (va || vs) reg({ tipo: 'roce', e: base(va && (!vs || k.dt <= k.g2) ? a : s), p: base(k.c) }, i, k);
        else reg({ tipo: 'extra', e: '', p: base(k.c) }, i, k);
      }
    }
  }
  r.ms = tiempoActivo(P);
  return r;
}

// Letras sueltas del diagnóstico: un intento por letra.
function clasificarSueltas(b) {
  const r = nuevo(); r.sueltas = {};
  b.tec.forEach(([c, t, wi], n) => {
    const x = b.txt[wi], dt = n ? t - b.tec[n - 1][1] : 0, s = (r.sueltas[x] ||= { n: 0, ok: 0, ms: [] });
    r.pos++; s.n++; suma(r.op, base(x));
    if (c === x) { r.ok++; s.ok++; if (n && dt < 6000) s.ms.push(dt); } else r.err.push({ ...sustitucion(x, c), prev: ' ', dt: 0, w: x, i: 0 }); // el tiempo incluye leer la letra: no sirve para el ritmo
  });
  return r;
}

function tiempoActivo(P) { // descuenta pausas largas
  let ms = 0;
  for (let i = 1; i < P.length; i++) ms += Math.min(3000, P[i].t - P[i - 1].t);
  return ms;
}

export function clasificar(b) {
  const r = b.modo === 'libre' && !(b.v >= 3) ? clasificarLibre(b) : b.modo === 'suelta' ? clasificarSueltas(b) : clasificarFirme(b);
  r.t = b.t; r.tipo = b.tipo; r.id = b.id; r.modo = b.modo; r.diag = b.diag; r.serie = b.serie; r.foco = b.foco; r.enfoque = b.enfoque; r.nivel = b.nivel; r.nuevas = b.nuevas;
  if (b.grupo || b.patron) { const [tipo, e, p] = (b.patron || '').split('|'); r.grupo = b.grupo || claveGrupo({ tipo, e, p }); }
  r.pal.forEach((x) => (x.ronda = b.id)); // al juntar rondas se sigue sabiendo de cuál es cada palabra
  r.total ||= r.ms; r.precision = r.pos ? r.ok / r.pos : 0;
  r.wpm = r.ms > 3000 ? (r.ok / 5) / (r.ms / 60000) : 0;
  return r;
}

// Une las rondas de una práctica en un solo resultado. Cada ronda se guarda por separado.
export function unir(rs) {
  if (rs.length === 1) return rs[0];
  const u = { ...rs.at(-1), ...nuevo(), id: rs[0].serie, rondas: rs.length };
  for (const r of rs) {
    for (const k of ['op', 'opb']) for (const l in r[k]) suma(u[k], l, r[k][l]);
    for (const k of ['lat', 'latb']) for (const l in r[k]) (u[k][l] ||= []).push(...r[k][l]);
    u.err.push(...r.err); u.pal.push(...r.pal); u.pos += r.pos; u.ok += r.ok; u.ms += r.ms; u.total += r.total; u.racha = Math.max(u.racha, r.racha);
  }
  if (rs[0].foco) u.foco = { n: rs.reduce((s, r) => s + r.foco.n, 0), ok: rs.reduce((s, r) => s + r.foco.ok, 0) };
  u.precision = u.pos ? u.ok / u.pos : 0; u.wpm = u.ms > 3000 ? (u.ok / 5) / (u.ms / 60000) : 0;
  return u;
}
export function porPractica(lista) {
  const G = new Map(); lista.forEach((r) => { const k = r.serie || `${r.id}/${G.size}`; G.set(k, [...(G.get(k) || []), r]); });
  return [...G.values()].map(unir);
}

// Precisión de una letra dentro de un bloque ya clasificado.
export function precisionDe(r, letra) {
  const n = r.op[letra] || 0;
  const mal = r.err.filter((e) => (e.tipo === 'inversion' ? e.e.includes(letra) : e.e === letra)).length;
  return { n, p: n ? Math.max(0, 1 - mal / n) : 0 };
}

const TIPOS_PATRON = new Set(['vecina', 'dedo', 'espejo', 'otra', 'roce', 'inversion', 'omision', 'doble', 'tilde', 'mano']);
export const clave = (p) => `${p.tipo}|${p.e}|${p.p}`;
const letrasDe = (p) => [...new Set([...p.e, ...p.p])].sort((a, b) => a.localeCompare(b, 'es'));
export const claveGrupo = (p) => (p.tipo === 'arrastre' ? `con-${p.e}` : p.tipo === 'mano' ? `mano-${p.e}` : p.tipo === 'tilde' ? 'tildes' : letrasDe(p).join('+'));
// Una palabra real donde pasó el error (no un ejercicio como "rrt"), con la posición de la letra.
function ejemploDe(E) {
  for (let k = E.length - 1; k >= 0; k--) { const e = E[k]; if (e.w.length > 3 && new Set(e.w).size > 2 && e.i >= 0 && e.i < e.w.length) return { w: e.w, i: e.i, tipo: e.tipo, e: e.e, p: e.p }; }
  return null;
}

export function resumir(lista) {
  const R = { op: {}, opb: {}, lat: {}, latb: {}, err: [], pos: 0, ok: 0, bloques: lista.length };
  lista.forEach((r, bi) => {
    for (const k in r.op) suma(R.op, k, r.op[k]);
    for (const k in r.opb) suma(R.opb, k, r.opb[k]);
    for (const k in r.lat) (R.lat[k] ||= []).push(...r.lat[k]);
    for (const k in r.latb) (R.latb[k] ||= []).push(...r.latb[k]);
    r.err.forEach((e) => R.err.push({ ...e, bi }));
    R.pos += r.pos; R.ok += r.ok;
  });
  R.medianaGlobal = mediana(Object.values(R.lat).flat());
  return R;
}

const oportunidades = (R, p) => (p.tipo === 'inversion' ? R.opb[p.e] : p.tipo === 'mano'
  ? Object.keys(R.op).reduce((s, k) => s + (TECLA[k]?.mano === p.e ? R.op[k] : 0), 0) : R.op[p.e]) || 0;

// lista: bloques clasificados en orden de fecha. Devuelve patrones ordenados por cuánto pesan.
export function patrones(lista, { minimo = 3, tasaMin = 0.015 } = {}) {
  const R = resumir(lista), G = {};
  for (const e of R.err) if (TIPOS_PATRON.has(e.tipo) && e.e.trim()) (G[clave(e)] ||= []).push(e);
  const corte = Math.floor(lista.length / 2), A = resumir(lista.slice(0, corte)), B = resumir(lista.slice(corte));
  const out = [];
  for (const k in G) {
    const E = G[k], { tipo, e, p } = E[0], op = oportunidades(R, E[0]), n = E.length, tasa = op ? n / op : 0;
    if (n < minimo || (tipo !== 'mano' && tasa < tasaMin)) continue;
    const x = { tipo, e, p, n, op, tasa, bloques: new Set(E.map((q) => q.bi)).size };
    x.claro = n >= 8 && x.bloques >= 3;
    // contexto: ¿pasa sobre todo después de cierta letra?
    if (tipo !== 'mano' && tipo !== 'inversion' && n >= 4) {
      const c = {}; E.forEach((q) => suma(c, q.prev));
      const [l, v] = Object.entries(c).sort((a, b) => b[1] - a[1])[0];
      const esperado = (R.opb[l + e] || 0) / (op || 1);
      if (l !== ' ' && v / n >= 0.5 && v / n > 1.5 * esperado) x.despuesDe = l;
    }
    const med = R.medianaGlobal;
    if (med && tipo !== 'roce' && tipo !== 'omision') {
      const d = E.filter((q) => q.dt > 1.6 * med).length / n, a = E.filter((q) => q.dt && q.dt < 0.85 * med).length / n;
      if (d >= 0.55) x.ritmo = 'duda'; else if (a >= 0.55) x.ritmo = 'apuro';
    }
    const na = A.err.filter((q) => clave(q) === k).length, nb = B.err.filter((q) => clave(q) === k).length;
    const oa = oportunidades(A, E[0]), ob = oportunidades(B, E[0]);
    if (oa >= 40 && ob >= 40) { const ta = na / oa, tb = nb / ob; x.tendencia = tb < 0.6 * ta ? 'baja' : tb > 1.6 * ta ? 'sube' : 'igual'; }
    x.ej = ejemploDe(E);
    x.peso = n * (x.claro ? 1.3 : 1) * (x.tendencia === 'baja' ? 0.6 : 1) * (tipo === 'mano' ? 2 : 1) * (tipo === 'otra' ? 0.6 : 1);
    out.push(x);
  }
  // tiempos: letras lentas o irregulares
  const disp = {};
  for (const l in R.lat) if (R.lat[l].length >= 25) { const s = [...R.lat[l]].sort((a, b) => a - b); disp[l] = (cuantil(s, 0.75) - cuantil(s, 0.25)) / mediana(s); }
  const dispMed = mediana(Object.values(disp));
  for (const l in R.lat) {
    const v = R.lat[l]; if (v.length < 15 || !esLetra(l)) continue;
    const m = mediana(v), veces = m / R.medianaGlobal;
    if (veces >= 1.4) out.push({ tipo: 'lenta', e: l, p: '', n: v.length, op: v.length, tasa: 0, veces, ms: m, claro: v.length >= 40, peso: 3 * veces });
    else if (disp[l] && Object.keys(disp).length >= 5 && disp[l] > 1.6 * dispMed) out.push({ tipo: 'irregular', e: l, p: '', n: v.length, op: v.length, tasa: 0, claro: v.length >= 60, peso: 3 });
  }
  return out.sort((a, b) => b.peso - a.peso);
}

// Pesos por letra (1 = normal) para elegir palabras que entrenen lo débil.
export function pesosLetras(lista) {
  const R = resumir(lista), mal = {}, w = {};
  R.err.forEach((e) => [...(e.tipo === 'mano' ? '' : e.e)].forEach((l) => suma(mal, l)));
  for (const l in R.op) {
    if (R.op[l] < 8) continue;
    const t = (mal[l] || 0) / R.op[l], v = R.lat[l]?.length >= 8 ? mediana(R.lat[l]) / (R.medianaGlobal || 1) : 1;
    w[l] = 1 + 4 * Math.min(1, t / 0.12) + Math.max(0, Math.min(2, (v - 1) * 2));
  }
  return w;
}

export function porDedo(lista) {
  const R = resumir(lista), o = {};
  for (const l in R.op) { const d = TECLA[l]?.dedo; if (d) (o[d] ||= { op: 0, mal: 0 }).op += R.op[l]; }
  R.err.forEach((e) => { if (['mano', 'inversion', 'perdida', 'extra'].includes(e.tipo)) return; const d = TECLA[e.e]?.dedo; if (d && o[d]) o[d].mal++; });
  return o;
}

const M = (l) => (l === '´' ? 'la tilde' : `la ${l.toUpperCase()}`);
const pct = (x) => `${(100 * x).toFixed(x < 0.1 ? 1 : 0).replace('.', ',')}%`;
export function describir(p) {
  const E = p.e.toUpperCase(), P = p.p.toUpperCase(), mano = { izq: 'izquierda', der: 'derecha' };
  const de = (l) => DEDOS[TECLA[l]?.dedo]?.nombre || '';
  const veces = `${p.n} de ${p.op} veces (${pct(p.tasa)})`;
  let titulo, porque, practica;
  switch (p.tipo) {
    case 'dedo': titulo = `Aprietas ${P} en vez de ${E}`; porque = `Las dos van con el ${de(p.e)}: el dedo es el correcto, pero no llega a la tecla que toca.`; practica = `Alternar ${E} y ${P} volviendo siempre a la posición base.`; break;
    case 'vecina': titulo = `Aprietas ${P} en vez de ${E}`; porque = `Están al lado, pero ${E} va con el ${de(p.e)} y ${P} con el ${de(p.p)}. Suele ser un cambio de dedo.`; practica = `Palabras que solo cambian en esa letra, para separar los dos dedos.`; break;
    case 'espejo': titulo = `Aprietas ${P} en vez de ${E}`; porque = `Es el mismo dedo, pero de la otra mano: ${de(p.e)} contra ${de(p.p)}.`; practica = `Alternar las dos manos con esas letras.`; break;
    case 'otra': titulo = `Aprietas ${P} en vez de ${E}`; porque = `No son vecinas, así que probablemente todavía no tienes ubicada ${M(p.e)}.`; practica = `Ubicar ${M(p.e)} sola y después en palabras.`; break;
    case 'roce': titulo = `Al apretar ${E} también se te aprieta ${P}`; porque = `Las dos salen casi al mismo tiempo: no es confusión, es un dedo que se apoya de más o que pasa a llevar la tecla de al lado.`; practica = `Palabras con ${E}, lento, levantando el dedo vecino.`; break;
    case 'inversion': titulo = `Escribes «${p.p}» en vez de «${p.e}»`; porque = `Aprietas las teclas correctas, pero un dedo se adelanta al otro.`; practica = `Alternar «${p.e}» y «${p.p}» a ritmo parejo.`; break;
    case 'omision': titulo = `Te saltas ${M(p.e)}`; porque = `La tecla no se alcanza a marcar o pasas directo a la letra siguiente.`; practica = `Palabras con ${E} en distintas posiciones.`; break;
    case 'doble': titulo = `Se te repite ${M(p.e)}`; porque = `Aprietas dos veces cuando va una sola.`; practica = `Palabras con ${E}, con toques cortos.`; break;
    case 'tilde': titulo = p.e === '´' ? 'Te saltas la tilde' : `Pones tilde donde no va, en ${M(p.e)}`; porque = 'La tilde va antes de la vocal, con el meñique derecho, en la tecla a la derecha de la P.'; practica = 'Palabras con tilde.'; break;
    case 'mano': titulo = `Se te corre la mano ${mano[p.e]} una tecla a la ${mano[p.p]}`; porque = 'Fallan varias letras seguidas en la misma dirección: los dedos aciertan, pero la mano está mal apoyada.'; practica = 'Volver a F y J antes de cada palabra.'; break;
    case 'lenta': titulo = `Te demoras en encontrar ${M(p.e)}`; porque = `Aunque la aciertes, te toma ${p.veces.toFixed(1).replace('.', ',')} veces tu tiempo normal.`; practica = `Ubicar ${E} y usarla en palabras.`; break;
    case 'dispersa': titulo = `Fallas ${M(p.e)} con teclas distintas`; porque = `Se te va a ${p.con.map((c) => c.toUpperCase()).join(', ')}: todavía no la tienes ubicada.`; practica = `Ubicar ${E} sola, con el ${de(p.e)}, y después en palabras.`; break;
    case 'combo': titulo = `Te frena pasar de ${E[0]} a ${E[1]}`; porque = `«${p.e}» te sale a ${Math.round(wpm(p.ms))} wpm, y tu ritmo normal ahí es ${Math.round(wpm(p.normal))}.`; practica = `Repetir «${p.e}» hasta que salga de un solo movimiento, y después en palabras.`; break;
    case 'arrastre': titulo = `Con ${M(p.e)} fallas más ${p.con.length > 1 ? 'otras letras' : `la ${p.con[0].toUpperCase()}`}`; porque = `En palabras con ${p.e === '´' ? 'tilde' : E} fallas ${pct(p.tasa)} de las demás letras, y en las otras palabras de esas mismas rondas, ${pct(p.sin)}. Probablemente la mano se mueve para alcanzarla y no vuelve a su lugar.`; practica = `Palabras donde ${p.con.map((c) => c.toUpperCase()).join(', ')} van junto a ${M(p.e)}, volviendo a la posición base después de apretarla. Aquí cuentan las demás letras, no ${M(p.e)}.`; break;
    case 'irregular': titulo = `Tu ritmo con ${M(p.e)} cambia mucho`; porque = `A veces sale rápido y a veces muy lento. Puede ser que cambies de dedo: revisa que uses siempre el ${de(p.e)}.`; practica = `Repetir ${E} siempre con el mismo dedo.`; break;
  }
  const extra = [];
  if (p.despuesDe) extra.push(`Pasa sobre todo después de ${M(p.despuesDe)}.`);
  if (p.ritmo === 'duda') extra.push('Dudas antes de apretarla, así que el problema es ubicarla.');
  if (p.ritmo === 'apuro') extra.push('Sale rápido, así que el problema es el movimiento y no la memoria.');
  if (p.tipo === 'arrastre' && !p.claro) extra.push(`Por ahora es una sospecha: estas rondas mezclan palabras con y sin ${p.e === '´' ? 'tilde' : E} para confirmarlo o descartarlo.`);
  if (p.tendencia === 'baja') extra.push('Viene bajando.');
  if (p.tendencia === 'sube') extra.push('Viene subiendo.');
  const dato = p.tipo === 'mano' ? `${p.n} veces` : p.tipo === 'lenta' ? `${Math.round(wpm(p.ms))} wpm, y tu ritmo normal es ${Math.round(wpm(p.ms / p.veces))}` : p.tipo === 'combo' ? `${Math.round(wpm(p.ms))} wpm en vez de ${Math.round(wpm(p.normal))}` : p.tipo === 'irregular' ? `${p.n} mediciones` : veces;
  return { titulo, porque, practica, extra, dato };
}

// ---------- Prioridades ----------
// Todo se mide en lo mismo: segundos que cada problema te cuesta por cada 100 palabras de español.
//   error:    qué tan seguido pasa × qué tan frecuente es la letra × cuánto demoras en recuperarte
//   lentitud: milisegundos de más × qué tan frecuente es la letra o combinación
// Las tasas con pocos datos se acercan a un valor bajo, para que 1 error de 2 no quede primero.
const LETRAS_100 = 500, VENTANA = 200;

// Cuenta solo las últimas ~200 oportunidades: si mejoras, la prioridad baja pronto.
function reciente(lista, p) {
  let n = 0, op = 0;
  for (let i = lista.length - 1; i >= 0 && op < VENTANA; i--) {
    op += oportunidades(lista[i], p);
    for (const e of lista[i].err) if (clave(e) === clave(p)) n++;
  }
  return { n, op, tasa: op ? n / op : 0 };
}

export function prioridades(lista, F) {
  if (!lista.length) return [];
  const R = resumir(lista), med = R.medianaGlobal || 250, P = [];
  const recs = R.err.filter((e) => e.rec && e.tipo !== 'roce').map((e) => e.rec);
  const costoError = recs.length >= 5 ? Math.min(2500, Math.max(500, mediana(recs))) : 900;
  const frec = (p) => (p.tipo === 'inversion' ? F.b[p.e] : p.tipo === 'mano' ? Object.keys(F.l).reduce((s, l) => s + (TECLA[l]?.mano === p.e ? F.l[l] : 0), 0) : F.l[p.e]) || 0;
  const costo = (tasaN, tasaOp, f, ms) => ((tasaN + 0.4) / (tasaOp + 20)) * f * LETRAS_100 * ms / 1000;
  const vistos = {};
  for (const p of patrones(lista)) {
    if (p.tipo === 'lenta') continue;
    if (p.tipo === 'irregular') { P.push({ ...p, costo: 0.3 }); continue; }
    vistos[clave(p)] = 1;
    const v = reciente(lista, p); if (p.tipo === 'mano' ? v.n < 3 : !v.n || v.tasa < 0.015) continue; // la mano corrida cuesta mucho: una sola vez no alcanza para priorizarla
    P.push({ ...p, ...v, costo: costo(v.n, v.op, frec(p), costoError * (p.tipo === 'mano' ? 3 : 1)) });
  }
  // letras que fallan sin que una tecla equivocada se repita
  const sueltos = {};
  for (const l in R.op) {
    if (!esLetra(l)) continue;
    let op = 0; const E = [];
    for (let i = lista.length - 1; i >= 0 && op < VENTANA; i--) { op += lista[i].op[l] || 0; E.push(...lista[i].err.filter((e) => e.e === l && !vistos[clave(e)])); }
    sueltos[l] = { E, op };
  }
  for (const l in sueltos) {
    const { E, op } = sueltos[l], n = E.length; if (n < 3 || n / op < 0.05) continue;
    const con = [...new Set(E.map((e) => e.p).filter((c) => c && c !== l && c.trim()))].slice(0, 4);
    if (con.length >= 2) P.push({ tipo: 'dispersa', e: l, p: '', con, n, op, tasa: n / op, claro: n >= 8, ej: ejemploDe(E.toReversed()), costo: costo(n, op, F.l[l] || 0, costoError) });
  }
  const rec = (v) => v.slice(-60), confianza = (n) => n / (n + 10);
  for (const l in R.lat) {
    const v = rec(R.lat[l]), m = mediana(v); if (v.length < 6 || m < 1.25 * med) continue;
    P.push({ tipo: 'lenta', e: l, p: '', n: v.length, op: v.length, tasa: 0, ms: m, veces: m / med, claro: v.length >= 25, costo: confianza(v.length) * (m - med) * (F.l[l] || 0) * LETRAS_100 / 1000 });
  }
  for (const b in R.latb) {
    const v = rec(R.latb[b]); if (v.length < 6 || b[0] === b[1]) continue;
    const m = mediana(v), normal = Math.max(med, mediana(R.lat[b[1]] || [])); if (m < 1.25 * normal) continue;
    P.push({ tipo: 'combo', e: b, p: '', n: v.length, op: v.length, tasa: 0, ms: m, normal, claro: v.length >= 25, costo: confianza(v.length) * (m - normal) * (F.b[b] || 0) * LETRAS_100 / 1000 });
  }
  for (const p of arrastres(lista)) P.push({ ...p, costo: Math.max(0, p.n - p.sin * p.op) / (p.op + 20) * (F.w?.[p.e] || 0) * LETRAS_100 * costoError / 1000 });
  return agrupar(P.sort((a, b) => b.costo - a.costo));
}

// ---------- Arrastre ----------
// Letras que hacen fallar a las demás: al apretarlas la mano se mueve y las otras letras de la palabra salen peor.
// Se comparan palabras con y sin la letra dentro de cada ronda, para que una ronda difícil no parezca culpa de ella (Mantel-Haenszel).
// Solo se buscan entre las letras que se incorporan (ORDEN): las siete de la base salen en casi todas las palabras y dan falsas alarmas.
// Con 600 oportunidades y z ≥ 2,8, en simulaciones encuentra el 96% de los casos en que se falla el doble y da entre 4 y 6% de falsas alarmas.
const VENTANA_ARRASTRE = 600, SOSPECHA = 2.2, CONFIRMADO = 2.8, LEIDAS = new WeakMap();
const esDe = (c, l) => (l === '´' ? llevaTilde(c) : base(c) === l);
// Letras de una palabra ya tipeada: [carácter, ¿falló?].
function leida(x) {
  if (!LEIDAS.has(x)) { const mal = new Set(x.mal.map((e) => e.i)); LEIDAS.set(x, [...x.w].map((c, i) => [c, mal.has(i)]).filter(([c]) => esLetra(c))); }
  return LEIDAS.get(x);
}
// Oportunidades y fallas de las demás letras en una palabra.
function demas(x, l) { let n = 0, mal = 0; for (const [c, f] of leida(x)) if (!esDe(c, l)) { n++; if (f) mal++; } return { n, mal, con: leida(x).length > n }; }
export function arrastres(lista) {
  const G = new Map(); for (const r of lista) if (r.tipo !== 'sueltas') for (const x of r.pal) if (new Set(x.w).size > 2) { const k = x.ronda ?? r.id; G.has(k) ? G.get(k).push(x) : G.set(k, [x]); }
  const R = [...G.values()].reverse(), out = [];
  for (const l of ORDEN) {
    let n1 = 0, m1 = 0, n0 = 0, num = 0, den = 0, esp = 0, vari = 0; const con = [], sin = {};
    for (const g of R) {
      let a = 0, na = 0, b = 0, nb = 0; const suyas = [], otras = [];
      for (const x of g) { const d = demas(x, l); if (d.con) { a += d.mal; na += d.n; suyas.push(x); } else { b += d.mal; nb += d.n; otras.push(x); } }
      if (!na) continue; con.push(...suyas); for (const x of otras) for (const [c, f] of leida(x)) { const s = (sin[base(c)] ||= [0, 0]); s[0]++; if (f) s[1]++; }
      if (!nb) continue; const t = na + nb, m = a + b; n1 += na; m1 += a; n0 += nb; num += (a * nb) / t; den += (b * na) / t; esp += (m * na) / t; vari += t > 1 ? (m * (t - m) * na * nb) / (t * t * (t - 1)) : 0;
      if (n1 >= VENTANA_ARRASTRE) break;
    }
    if (m1 < 5 || n1 < 60 || n0 < 60) continue;
    const z = (m1 - esp) / Math.sqrt(vari || 1), veces = num / (den + 0.5), tasa = m1 / n1, base0 = tasa / veces; if (z < SOSPECHA || veces < 1.5) continue; // `veces`: cuánto más se falla con ella, ronda por ronda
    // las que más empeoran, contra cómo salen en las palabras sin ella
    const S = {}; for (const x of con) for (const [c, f] of leida(x)) if (!esDe(c, l)) { const s = (S[base(c)] ||= [0, 0]); s[0]++; if (f) s[1]++; }
    const sube = Object.entries(S).map(([c, [n, m]]) => { const [k, q] = sin[c] || [0, 0]; return { c, m, de: m - (n * (q + 10 * base0)) / (k + 10) }; }).filter((x) => x.m >= 2 && x.de > 0).sort((a, b) => b.de - a.de).slice(0, 3).map((x) => x.c);
    if (!sube.length) continue;
    const E = con.toReversed().flatMap((x) => x.mal.filter((e) => sube.includes(e.e))); // la más reciente al final
    out.push({ tipo: 'arrastre', e: l, p: '', con: sube, n: m1, op: n1, tasa, sin: base0, z, claro: z >= CONFIRMADO, ej: ejemploDe(E) });
  }
  out.sort((a, b) => b.z - a.z); return [...out.filter((p) => p.claro), ...out.filter((p) => !p.claro).slice(0, 1)]; // de las sospechas, solo la más fuerte
}

// Junta en una sola práctica lo que involucra las mismas letras: R por T, T por R y «rt» lento son "Práctica R, T".
function agrupar(P) {
  const G = new Map(), pon = (k, letras, p) => { if (!G.has(k)) G.set(k, { clave: k, letras, items: [], costo: 0 }); const g = G.get(k); g.items.push(p); g.costo += p.costo; };
  const solos = [];
  for (const p of P) {
    if (p.tipo === 'mano') pon(`mano-${p.e}`, [], p);
    else if (p.tipo === 'arrastre') pon(claveGrupo(p), [], p);
    else if (p.tipo === 'tilde') pon('tildes', ['´'], p);
    else { const L = letrasDe(p); if (L.length === 2) pon(L.join('+'), L, p); else solos.push([L, p]); }
  }
  for (const [L, p] of solos) {
    const g = [...G.values()].filter((x) => x.letras.includes(L[0])).sort((a, b) => b.costo - a.costo)[0];
    if (g) { g.items.push(p); g.costo += p.costo; } else pon(L[0], L, p);
  }
  return [...G.values()].map((g) => ({ ...g, items: g.items.sort((a, b) => b.costo - a.costo), titulo: tituloGrupo(g) })).sort((a, b) => b.costo - a.costo);
}
// Práctica para un solo problema, cuando no está entre las prioridades.
export const grupoDe = (p) => agrupar([{ costo: 0, ...p }])[0];
export const tituloGrupo = (g) => (g.clave.startsWith('con-') ? `Práctica con ${g.clave === 'con-´' ? 'tilde' : g.clave.slice(4).toUpperCase()}` : g.clave === 'mano-izq' ? 'Práctica mano izquierda' : g.clave === 'mano-der' ? 'Práctica mano derecha' : g.clave === 'tildes' ? 'Práctica tildes' : `Práctica ${g.letras.map((l) => l.toUpperCase()).join(', ')}`);

// Un punto por práctica (o por día, si ya hay muchas), con el tiempo y los errores de una letra.
export function evolucion(lista, letra, max = 40) {
  const punto = (rs) => { const v = rs.flatMap((r) => r.lat[letra] || []), op = rs.reduce((s, r) => s + (r.op[letra] || 0), 0); return { t: rs.at(-1).t, n: v.length, ms: mediana(v), op, mal: rs.reduce((s, r) => s + r.err.filter((e) => e.e === letra).length, 0) }; };
  const con = lista.filter((r) => (r.lat[letra] || []).length >= 3);
  if (con.length <= max) return con.map((r) => punto([r]));
  const dias = new Map(); con.forEach((r) => { const k = new Date(r.t).toDateString(); dias.set(k, [...(dias.get(k) || []), r]); });
  return [...dias.values()].map(punto);
}

// Estado actual de cada letra: tiempo, errores y cambio respecto de sus primeras prácticas.
export function letras(lista, mirando = []) {
  const R = resumir(lista), M = resumir(mirando), out = {};
  for (const l of 'abcdefghijklmnñopqrstuvwxyz') {
    const u = tasaLetra(lista, l), v = R.lat[l] || [], ev = evolucion(lista, l), prom = (a) => a.reduce((s, x) => s + x.ms, 0) / a.length;
    out[l] = { n: v.length, ms: v.length >= 3 ? mediana(v.slice(-60)) : null, op: u.op, mal: u.n, tasa: u.op ? u.n / u.op : null,
      mejor: ev.length ? Math.min(...ev.map((x) => x.ms), v.length >= 3 ? mediana(v.slice(-60)) : Infinity) : null, mirando: (M.lat[l] || []).length >= 3 ? mediana(M.lat[l]) : null,
      cambio: ev.length >= 4 ? wpm(prom(ev.slice(-2))) - wpm(prom(ev.slice(0, 2))) : null, ev }; // wpm ganadas desde las primeras prácticas
  }
  return out;
}

export function combinaciones(lista, F, n = 6, letra = '') {
  // cuánto se pasa del ritmo normal × qué tan seguido aparece en español
  const R = resumir(lista), med = R.medianaGlobal;
  return Object.entries(R.latb).filter(([b, v]) => v.length >= 5 && b[0] !== b[1] && b.includes(letra)).map(([b, v]) => { const ms = mediana(v.slice(-60)); return { b, n: v.length, ms, demas: ms - med, costo: (ms - med) * (F.b[b] || 0) }; }).filter((x) => x.demas > 0.15 * med).sort((a, b) => b.costo - a.costo).slice(0, n);
}

// ---------- Reemplazos, progreso y comparaciones ----------
// Últimos bloques hasta juntar ~200 veces la letra: así un error que ya corregiste deja de pesar.
function ventana(lista, l) { const v = []; let op = 0; for (let i = lista.length - 1; i >= 0 && op < VENTANA; i--) if (lista[i].op[l]) { op += lista[i].op[l]; v.push(lista[i]); } return { v, op }; }
const tasaLetra = (lista, l) => { const { v, op } = ventana(lista, l); return { op, n: v.reduce((s, r) => s + r.err.filter((e) => e.e === l).length, 0) }; };

// Qué teclas aprietas en vez de una letra, de la más a la menos común.
const REEMPLAZO = new Set(['dedo', 'vecina', 'espejo', 'otra', 'roce']);
export function sustituciones(lista, l) {
  const { v, op } = ventana(lista, l), G = {};
  v.toReversed().forEach((r) => r.err.forEach((e) => { if (e.e === l && REEMPLAZO.has(e.tipo) && e.p.trim() && e.p !== l) (G[e.p] ||= []).push(e); }));
  return Object.entries(G).map(([p, E]) => {
    const c = {}; E.forEach((e) => suma(c, e.tipo));
    return { tipo: Object.entries(c).sort((a, b) => b[1] - a[1])[0][0], e: l, p, n: E.length, op, tasa: E.length / op, claro: E.length >= 8, ej: ejemploDe(E), practica: esLetra(p) };
  }).sort((a, b) => b.n - a.n);
}

// Errores y tiempo de un grupo de letras ("r+t", "tildes", "mano-izq").
export function medidaGrupo(lista, k) {
  if (k.startsWith('con-')) { // arrastre: las demás letras de las palabras que llevan esta
    const v = []; let n = 0, op = 0;
    for (let i = lista.length - 1; i >= 0 && op < VENTANA; i--) if (lista[i].tipo !== 'sueltas') for (const x of lista[i].pal) { const d = demas(x, k.slice(4)); if (d.con && new Set(x.w).size > 2) { op += d.n; n += d.mal; if (x.ms) v.push(x.ms); } }
    return { n, op, tasa: op ? n / op : null, ms: v.length ? mediana(v) : null, nv: v.length };
  }
  const mano = k.startsWith('mano-') ? k.slice(5) : '', L = k === 'tildes' ? ['´'] : k.split('+'), v = []; let n = 0, op = 0;
  for (let i = lista.length - 1; i >= 0 && op < VENTANA; i--) {
    const r = lista[i]; if (r.tipo === 'sueltas') continue; // letras aisladas: otro ejercicio, no se compara
    if (mano) { op += oportunidades(r, { tipo: 'mano', e: mano }); n += r.err.filter((e) => e.tipo === 'mano' && e.e === mano).length; continue; }
    L.forEach((l) => { op += r.op[l] || 0; v.push(...(r.lat[l] || [])); });
    n += r.err.filter((e) => e.tipo !== 'mano' && [...e.e].some((c) => L.includes(c))).length;
  }
  return { n, op, tasa: op ? n / op : null, ms: v.length ? mediana(v) : null, nv: v.length };
}
export function evolucionGrupo(lista, k, max = 30) {
  const con = lista.filter((r) => r.tipo !== 'sueltas' && medidaGrupo([r], k).op >= 10);
  if (con.length <= max) return con.map((r) => ({ t: r.t, ...medidaGrupo([r], k) }));
  const dias = new Map(); con.forEach((r) => { const d = new Date(r.t).toDateString(); dias.set(d, [...(dias.get(d) || []), r]); });
  return [...dias.values()].map((rs) => ({ t: rs.at(-1).t, ...medidaGrupo(rs, k) }));
}
// Lo mismo para un problema puntual dentro de una lista de bloques.
export function medidaDe(lista, p) {
  if (p.tipo === 'arrastre') return medidaGrupo(lista, claveGrupo(p));
  const R = resumir(lista);
  if (p.tipo === 'lenta' || p.tipo === 'combo') { const v = (p.tipo === 'lenta' ? R.lat : R.latb)[p.e] || []; return { ms: v.length ? mediana(v) : null, nv: v.length }; }
  const n = R.err.filter((e) => (p.tipo === 'dispersa' ? e.e === p.e && p.con.includes(e.p) : clave(e) === clave(p))).length, op = oportunidades(R, p);
  return { n, op, tasa: op ? n / op : null };
}

// ¿Cambió de verdad o es azar? Solo dice mejor o peor si la diferencia es grande para la cantidad de datos.
export function cambioTasa(a, b) {
  if (!(a.op >= 10 && b.op >= 10)) return { estado: 'pocos', z: 0 };
  const p = (a.n + b.n) / (a.op + b.op), s = Math.sqrt(p * (1 - p) * (1 / a.op + 1 / b.op)), z = s ? (a.n / a.op - b.n / b.op) / s : 0;
  return { estado: z >= 1.3 ? 'mejor' : z <= -1.3 ? 'peor' : 'igual', z };
}
export function cambioTiempo(a, b) {
  if (!(a.nv >= 6 && b.nv >= 6)) return { estado: 'pocos', z: 0 };
  const x = b.ms / a.ms; return { estado: x <= 0.92 ? 'mejor' : x >= 1.08 ? 'peor' : 'igual', z: (1 - x) * 10 };
}
// Si salió peor pero con más letras que la práctica anterior, no es un retroceso: la vara era otra.
export const justo = (e, r, previo) => (e === 'peor' && r.nuevas && r.nivel > (previo?.nivel ?? 0) ? 'dificil' : e);
// Letras que cambiaron entre dos grupos de bloques, primero las que más.
export function cambioLetras(antes, ahora) {
  return [...'abcdefghijklmnñopqrstuvwxyz'].flatMap((l) => {
    const a = medidaGrupo(antes, l), b = medidaGrupo(ahora, l), e = cambioTasa(a, b), t = cambioTiempo(a, b), claro = (x) => x.estado === 'mejor' || x.estado === 'peor';
    if (claro(e)) return [{ l, por: 'errores', a: a.tasa, b: b.tasa, ...e }];
    return claro(t) ? [{ l, por: 'tiempo', a: a.ms, b: b.ms, ...t }] : [];
  }).sort((x, y) => Math.abs(y.z) - Math.abs(x.z));
}

// Palabras que más costaron y las que mejor salieron. `esPalabra` descarta los ejercicios de sílabas.
export function rankingPalabras(lista, esPalabra, n = 5) {
  const G = {};
  for (const r of lista) for (const x of r.pal) {
    const ini = x.w.match(/^[^a-zñáéíóúü]*/i)[0].length, w = x.w.toLowerCase().replace(/[^a-zñáéíóúü]/g, '');
    if (w.length < 3 || (['patron', 'ubicar'].includes(r.tipo) && !esPalabra(w))) continue;
    const g = (G[w] ||= { w, veces: 0, con: 0, ms: [], mal: {} }); g.veces++; if (x.mal.length) g.con++; if (x.ms) g.ms.push(x.ms);
    x.mal.forEach((e) => { const i = e.i - ini; for (let j = i; j < i + (e.tipo === 'inversion' ? 2 : 1); j++) if (j >= 0 && j < w.length) g.mal[j] = e; });
  }
  const v = Object.values(G).map((g) => ({ ...g, ms: mediana(g.ms) }));
  return { peores: v.filter((g) => g.con).sort((a, b) => b.con - a.con || b.ms - a.ms).slice(0, n), mejores: v.filter((g) => !g.con && g.w.length > 3 && g.ms).sort((a, b) => a.ms - b.ms).slice(0, n) };
}

// Velocidad (solo donde no se corrige) y aciertos de un conjunto de bloques.
export function velocidadDe(lista) { const v = lista.filter((r) => r.tipo !== 'sueltas' && r.wpm), ms = v.reduce((q, r) => q + r.ms, 0); return ms ? v.reduce((q, r) => q + r.wpm * r.ms, 0) / ms : null; }
export function aciertosDe(lista) { const v = lista.filter((r) => r.tipo !== 'sueltas'), p = v.reduce((s, r) => s + r.pos, 0); return p ? v.reduce((s, r) => s + r.ok, 0) / p : null; }

// Cuánto cambió un día contra la última vez, sin mezclar: cada ejercicio se compara con su día anterior y pesa según lo que tipeaste. `f`: velocidadDe o aciertosDe.
export function cambioDia(todos, dia, hoy, f) {
  const del = todos.filter((r) => hoy(r.t) === dia), previos = todos.filter((r) => hoy(r.t) < dia); let w = 0, s = 0;
  for (const t of ['letras', 'frio', 'mezcla', 'practica', 'texto', 'velocidad']) {
    const h = del.filter((r) => r.tipo === t), p = previos.filter((r) => r.tipo === t), u = p.length && hoy(p.at(-1).t); if (!h.length || !u) continue;
    const x = f(h), y = f(p.filter((r) => hoy(r.t) === u)), m = h.reduce((q, r) => q + r.pos, 0); if (x !== null && y !== null) { w += m; s += m * (x - y); }
  }
  return w ? s / w : null;
}

// Tu promedio de los 14 días anteriores en ejercicios del mismo modo: con ayuda o sin ella.
// Errores se compara solo consigo mismo, porque usa palabras más largas y casi todas las letras, y Letras también, porque usa solo las abiertas.
const clase = (r) => (r.tipo === 'practica' ? 1 : ['letras', 'errores', 'combinaciones'].includes(r.tipo) ? 2 : 0); // las dos últimas son pantallas que ya no están
export function promedio(antes, r, k) {
  const v = antes.filter((x) => x.modo === r.modo && clase(x) === clase(r) && x.t > r.t - 14 * 864e5), s = (f) => v.reduce((q, x) => q + f(x), 0), g = k ? v.map((x) => medidaGrupo([x], k)) : [], pos = k ? g.reduce((q, x) => q + x.op, 0) : s((x) => x.pos);
  return { wpm: s((x) => x.ms) ? s((x) => x.ok) / 5 / (s((x) => x.ms) / 60000) : null, acierto: pos >= 10 ? (k ? 1 - g.reduce((q, x) => q + x.n, 0) / pos : s((x) => x.ok) / pos) : null };
}
