// Arma los textos de práctica. Sin DOM.
import { TECLA, DEDOS, base, llevaTilde, vecinasDe, vecinas, mismoDedo } from './teclado.js';

// Las letras abiertas las decide Letras (letras.js). Aquí BASE son las siete de la posición base y ORDEN las demás: con esas se suma dificultad y se busca el arrastre.
export const BASE = [...'asdeiln'];
export const ORDEN = [...'otuqmrcp', '´', ...'bhgyvjfzñxkw'];
// Qué tan seguido aparece cada letra y combinación en español (de 0 a 1), según la lista de palabras.
// `w`: qué parte de las letras va acompañando a cada una en su misma palabra.
export function frecuencias(PALABRAS) {
  const l = {}, b = {}, w = {}; let tl = 0;
  for (const [p, n] of PALABRAS) {
    const s = [...p].map(base), t = [...p].filter(llevaTilde).length;
    for (const c of new Set(s)) w[c] = (w[c] || 0) + n * s.filter((x) => x !== c).length; if (t) w['´'] = (w['´'] || 0) + n * (s.length - t);
    s.forEach((c, i) => { l[c] = (l[c] || 0) + n; tl += n; if (i) { const k = s[i - 1] + c; b[k] = (b[k] || 0) + n; } });
    if (t) l['´'] = (l['´'] || 0) + n * t;
  }
  for (const k in l) l[k] /= tl; for (const k in b) b[k] /= tl; for (const k in w) w[k] /= tl;
  return { l, b, w };
}
const TODAS = new Set([...BASE, ...ORDEN]);
export const todas = () => new Set(TODAS);

export function crearPractica(PALABRAS, rnd = Math.random) {
  const L = PALABRAS.map(([w, n]) => ({ w, n, l: new Set([...w].flatMap((c) => (llevaTilde(c) ? [base(c), '´'] : [c]))) }));
  const existe = new Set(PALABRAS.map(([w]) => w));
  const cabe = (x, set) => { for (const c of x.l) if (!set.has(c)) return false; return true; };
  const azar = (v) => v[Math.floor(rnd() * v.length)];
  const mezclar = (v) => { const a = [...v]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  // n palabras reales dentro de `set`. `nueva` aparece en `parte` de ellas; `filtro` restringe; `pesos` favorece letras débiles.
  function palabras(n, { set, nueva, parte = 0.55, pesos = {}, combos = [], filtro, min = 2 } = {}) {
    let C = L.filter((x) => x.w.length >= min && cabe(x, set) && (!filtro || filtro(x.w)));
    if (!C.length) return [];
    const peso = (x) => { let s = 0; for (const c of x.l) s += (pesos[c] || 1) - 1; for (const c of combos) if (x.w.includes(c)) s += 2; return x.n ** 0.35 * (1 + s); };
    const con = nueva ? C.filter((x) => x.l.has(nueva)) : [], sin = nueva ? C.filter((x) => !x.l.has(nueva)) : C;
    const urna = (v) => { let t = 0; const ac = v.map((x) => (t += peso(x))); return () => { const r = rnd() * t; let a = 0, b = ac.length - 1; while (a < b) { const m = (a + b) >> 1; if (ac[m] < r) a = m + 1; else b = m; } return v[a].w; }; };
    const uc = con.length && urna(con), us = sin.length && urna(sin), out = [];
    while (out.length < n) {
      const f = uc && (!us || rnd() < parte) ? uc : us || uc;
      let w = f(); for (let k = 0; k < 8 && out.slice(-Math.min(6, C.length - 1)).includes(w); k++) w = f();
      out.push(w);
    }
    return out;
  }

  // Pares de palabras reales que solo cambian una letra por otra: "dama / fama".
  function paresMinimos(a, b, set) {
    const out = [];
    for (const x of L) if (x.w.length > 2 && x.l.has(a) && cabe(x, set)) for (let i = 0; i < x.w.length; i++) if (x.w[i] === a) {
      const v = x.w.slice(0, i) + b + x.w.slice(i + 1);
      if (existe.has(v)) out.push([x.w, v]);
    }
    return out.slice(0, 30);
  }

  const ancla = (l) => ({ im: 'a', ia: 's', ime: 'd', ii: 'f', di: 'j', dme: 'k', da: 'l', dm: 'ñ' })[TECLA[l]?.dedo] || 'f';
  // Ida y vuelta a la posición base: "frf rfr". La posición base se usa aunque la letra no esté desbloqueada.
  function idaYVuelta(l, n) {
    const a = ancla(l); if (a === l) return Array.from({ length: n }, () => azar([l + l, l + l + l, l]));
    return Array.from({ length: n }, () => azar([a + l + a, l + a + l, a + l, l + a]));
  }
  const alternar = (a, b, n) => Array.from({ length: n }, () => azar([a + b + a, b + a + b, a + a + b, b + b + a, a + b, b + a]));

  function ubicar(l, set) {
    if (l === '´') return [...['á', 'é', 'í', 'ó', 'ú'], ...mezclar(['á', 'é', 'í', 'ó', 'ú', 'a', 'e', 'o']), ...palabras(90, { set, nueva: '´', parte: 0.85 })];
    const vec = vecinasDe(l).filter((v) => set.has(v) && v !== l), out = idaYVuelta(l, 10);
    vec.slice(0, 3).forEach((v) => out.push(...alternar(l, v, 5)));
    out.push(...mezclar(vec.flatMap((v) => alternar(l, v, 2))).slice(0, 8));
    const voc = [...'eaoiu'].filter((v) => set.has(v) && v !== l);
    out.push(...mezclar('aeiou'.includes(l) ? ['s', 'n', 'l', 'd'].flatMap((c) => [l + c, c + l]) : voc.flatMap((v) => [l + v, v + l])));
    out.push(...palabras(80, { set, nueva: l, parte: 0.8 }));
    return out;
  }

  // Práctica específica para un patrón de error.
  function paraPatron(p, setBase, n = 90) {
    const set = new Set(setBase); [...p.e, ...p.p].forEach((c) => { if (TODAS.has(c)) set.add(c); });
    const { tipo, e, p: q } = p, con = (l, k, f) => palabras(k, { set, filtro: (w) => sinT(w).includes(l) && (!f || f(sinT(w))), min: 3 });
    let out;
    switch (tipo) {
      case 'vecina': case 'dedo': case 'espejo': case 'otra': {
        const pares = mezclar(paresMinimos(e, q, set)).slice(0, 10).flatMap((x) => (rnd() < 0.5 ? x : [x[1], x[0]]));
        const solo = mezclar([...con(e, 10, (w) => !w.includes(q)), ...con(q, 6, (w) => !w.includes(e))]);
        out = [...alternar(e, q, 10), ...solo, ...pares, ...con(e, 14, (w) => w.includes(q)), ...mezclar([...con(e, n), ...con(q, n >> 1)])]; break;
      }
      case 'roce': out = [...idaYVuelta(e, 8), ...con(e, 24, (w) => !w.includes(q)), ...con(e, n)]; break;
      case 'inversion': {
        const a = con(e, 20), b = con(q, 20);
        out = [...Array.from({ length: 10 }, () => azar([e, q, e + e, q + q])), ...a.slice(0, 10), ...mezclar([...a.slice(10), ...b]), ...con(e, n)]; break;
      }
      case 'combo': out = [...Array.from({ length: 10 }, () => azar([e, e + e, e[1] + e, e + e[0]])), ...con(e, n)]; break;
      case 'omision': case 'doble': out = [...idaYVuelta(e, 6), ...con(e, n)]; break;
      case 'tilde': out = palabras(n, { set: new Set([...set, '´']), nueva: '´', parte: e === '´' ? 0.8 : 0.5, min: 3 }); break;
      case 'mano': out = palabras(n >> 1, { set, min: 3 }).flatMap((w) => ['fj', w]); break;
      default: out = [...idaYVuelta(e, 12), ...con(e, n)];
    }
    out = out.filter(Boolean);
    if (out.length < n) out.push(...palabras(n - out.length, { set }));
    return out;
  }
  // Una práctica por grupo: parte por lo que más cuesta y termina mezclando todo.
  function paraGrupo(g, set, n = 170) {
    const T = g.items.slice(0, 3).map((p) => paraPatron(p, set, 90)), parte = Math.floor(66 / T.length);
    return [...T.flatMap((t) => t.slice(0, parte)), ...(g.clave.startsWith('mano') ? T[0].slice(parte) : mezclar(T.flatMap((t) => t.slice(parte))))].slice(0, n);
  }
  // Dificultad de una práctica de letras. En el nivel 0 el foco va con letras conocidas; cada nivel suma 1, 2, 3... letras más.
  // Entran primero las que más mueven la mano: mismo dedo, teclas vecinas, misma mano y al final la otra. Las muy raras (K, W, X, Ñ) van últimas.
  const FR = frecuencias(PALABRAS).l;
  function escalon(foco, nivel) {
    const G = [...new Set(foco.join(''))], rara = (c) => (FR[c] || 0) < 0.004;
    const mueve = (c) => Math.max(...G.map((g) => (mismoDedo(c, g) ? 3 : vecinas(c, g) ? 2 : TECLA[c].mano === TECLA[g].mano ? 1 : 0)));
    const v = ORDEN.filter((c) => c !== '´' && !G.includes(c)).sort((a, b) => rara(a) - rara(b) || mueve(b) - mueve(a) || FR[b] - FR[a]);
    if (v.indexOf('q') < v.indexOf('u')) { v.splice(v.indexOf('q'), 1); v.splice(v.indexOf('u') + 1, 0, 'q'); } // sin U no hay palabras con Q
    let k = 0, n = 0; while (k < nivel && n < v.length) n += ++k;
    return { nivel: k, sumadas: v.slice(0, n), nuevas: v.slice(n - k, n), todas: n >= v.length };
  }
  // ¿La letra `c` cae a una o dos teclas de alguna del foco? Ahí es donde la mano llega movida.
  const juntas = (w, foco, c) => { const s = sinT(w), G = foco.join(''); return [...s].some((x, i) => x === c && [-2, -1, 1, 2].some((d) => s[i + d] && G.includes(s[i + d]))); };
  // Una ronda de palabras reales y sin repetir. `foco`: letras (o combinaciones de dos) que lleva cerca de `parte` de las palabras.
  // `sumadas`: letras que tienen que venir junto con las del foco, en más de la mitad de las palabras; las últimas de la lista tienen preferencia.
  // `fija`: letra que arrastra a las demás. Va con las del foco en cerca de la mitad de las palabras; el resto, sin ella, sirve de contraste.
  // `usadas` son las de las rondas anteriores: no vuelven a salir mientras queden otras.
  function ronda(n, { foco = [], set = TODAS, pesos = {}, sumadas = [], fija = '', parte = sumadas.length || fija ? 0.85 : 0.65, usadas = [] } = {}) {
    const ya = new Set(usadas), C = L.filter((x) => x.w.length > 1 && cabe(x, set)), hay = (x) => foco.filter((f) => (f.length > 1 ? sinT(x.w).includes(f) : x.l.has(f))).length;
    const saca = (v, k, c) => v.map((x) => { let s = (1 + 2 * Math.max(0, hay(x) - 1)) * (c && juntas(x.w, foco, c) ? 4 : 1); for (const c of x.l) s += ((pesos[c] || 1) - 1) / 2; return [ya.has(x.w) ? -1 + rnd() * 1e-6 : rnd() ** (1 / (s * x.n ** 0.3)), x.w]; }).sort((a, b) => b[0] - a[0]).slice(0, k).map((x) => x[1]);
    const out = [], vistas = new Set(), pon = (f, k, c) => { for (const w of saca(C.filter((x) => !vistas.has(x.w) && f(x)), k, c)) { vistas.add(w); out.push(w); } };
    if (fija) pon((x) => x.l.has(fija) && hay(x), Math.round(n * 0.5), fija);
    const tope = Math.round(n * (fija ? 0.75 : 0.6)), cada = Math.ceil((tope - out.length) / (sumadas.length || 1));
    for (const c of sumadas.toReversed()) pon((x) => x.l.has(c) && hay(x), Math.min(cada, tope - out.length), c);
    if (foco.length) pon(hay, Math.max(0, Math.round(n * parte) - out.length));
    pon(() => true, n - out.length);
    return mezclar(out);
  }
  const cuantas = (set) => L.filter((x) => x.w.length > 1 && cabe(x, set)).length;
  // Reparte un texto en n rondas de `largo` palabras, con la misma receta (ejercicios cortos y después palabras) para que se puedan comparar.
  const casiIguales = (a, b) => !!b && a !== b && a.length === b.length && [...a].filter((c, i) => c !== b[i]).length === 1;
  function enRondas(txt, n, largo) {
    const ej = txt.filter((w) => !existe.has(w)), pal = txt.filter((w) => existe.has(w)), T = [];
    if (!pal.length) return porLargo(txt, n, largo);
    for (let i = 0; i < pal.length; i++) T.push(casiIguales(pal[i], pal[i + 1]) ? [pal[i], pal[++i]] : [pal[i]]); // "dama fama" va junto
    let cola = mezclar(T);
    return Array.from({ length: n }, (_, k) => {
      const out = []; for (let j = 0; ej.length && j < Math.round(largo * 0.15); j++) out.push(ej[(k + j * n) % ej.length]);
      for (let v = 0; out.length < largo && v < 500; v++) { if (!cola.length) cola = mezclar(T); const t = cola.shift(); if (v < 400 && T.length > 2 && (t[0] === out.at(-1) || out.length + t.length > largo)) cola.push(t); else out.push(...t); }
      return out;
    });
  }
  // Para frases: corta en orden y, si puede, al final de una oración.
  function porLargo(txt, n, largo) {
    const R = [[]];
    for (const w of txt) {
      R.at(-1).push(w); const l = R.at(-1).length;
      if (l >= largo * 0.8 && /[.!?]$/.test(w) || l >= largo * 1.2) { if (R.length === n) return R; R.push([]); }
    }
    return R.filter((r) => r.length);
  }
  const sinT = (w) => [...w].map(base).join('');

  return { palabras, paresMinimos, ubicar, paraPatron, paraGrupo, escalon, ronda, cuantas, enRondas, porLargo, mezclar };
}

export const dedoDe = (l) => (l === '´' ? 'meñique derecho' : DEDOS[TECLA[l].dedo].nombre);

// Medición en frío: ¿la letra se mantiene desde la última vez? Pide 95% y al menos 20 apariciones.
export function evaluarFrio(r, letra, precisionDe) { const { n, p } = precisionDe(r, letra); return { n, p, pasa: n >= 20 && p >= 0.95, falta: n < 20 }; }
