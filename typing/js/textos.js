// Arma el texto de cada ronda: palabras reales y, mientras hay pocas letras abiertas, inventadas que suenan a español. Sin DOM.
import { base, llevaTilde } from './teclado.js';

export const RONDA = 30; // palabras por ronda
const RARA = /([^lr])\1/;  // en español casi solo se doblan la L y la R

const letrasDe = (w) => [...w].flatMap((c) => (llevaTilde(c) ? [base(c), '´'] : [c]));

export function crearTextos(PALABRAS, rnd = Math.random) {
  const L = PALABRAS.filter(([w]) => w.length > 1).map(([w, n]) => ({ w, n, l: new Set(letrasDe(w)) }));
  const existe = new Set(PALABRAS.map(([w]) => w));
  const mezclar = (v) => { const a = [...v]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const sortear = (v, k) => v.map((x) => [rnd() ** (1 / (x.n ** 0.3 * (x.p ?? 1))), x.w]).sort((a, b) => b[0] - a[0]).slice(0, k).map((x) => x[1]); // las más usadas salen más

  // Qué letra sigue a cada par de letras en las palabras reales. «^» es el inicio y «$» el final.
  const sigue = {};
  for (const [w, n] of PALABRAS) { const s = ['^', '^', ...[...w].map(base), '$']; if (w.length > 2) for (let i = 2; i < s.length; i++) { const k = s[i - 2] + s[i - 1]; (sigue[k] ||= {})[s[i]] = (sigue[k][s[i]] || 0) + n ** 0.5; } }
  function inventar(set) {
    let a = '^', b = '^', w = '';
    while (w.length < 9) {
      const op = Object.entries(sigue[a + b] || {}).filter(([c]) => (c === '$' ? w.length > 2 : set.has(c))).map(([c, n]) => [c, c === '$' ? n * 1.4 ** w.length : n]);
      let r = rnd() * op.reduce((s, x) => s + x[1], 0); const c = op.find((x) => (r -= x[1]) <= 0)?.[0];
      if (!c) return null; if (c === '$') return w;
      w += c; a = b; b = c;
    }
    return null;
  }

  // `peso(palabra)`: 0 si no sirve. `usadas` son las de la ronda anterior: no se repiten mientras haya otras.
  function armar({ abiertas, peso, usadas = [], n = RONDA }) {
    const set = new Set(abiertas), ya = new Set(usadas), R = L.filter((x) => [...x.l].every((c) => set.has(c))).map((x) => ({ ...x, p: peso(x.w) })).filter((x) => x.p > 0);
    const cuota = R.length >= 2 * n ? n : Math.min(n, R.length, Math.max(10, Math.ceil(R.length / 2)));
    const out = new Set(sortear(R.filter((x) => !ya.has(x.w)), cuota));
    for (const w of sortear(R.filter((x) => ya.has(x.w)), cuota - out.size)) out.add(w);
    for (let k = 0; out.size < n && k < 4000; k++) { const w = inventar(set); if (w && !existe.has(w) && !RARA.test(w) && peso(w) > 0 && (!ya.has(w) || k > 2000)) out.add(w); }
    for (const x of R) { if (out.size >= n) break; out.add(x.w); }
    const v = mezclar(out); while (v.length < n && v.length) v.push(...mezclar(out).slice(0, n - v.length)); // letras rarísimas, como la W: se repiten
    return v;
  }
  // Letras: todas las palabras llevan la letra que toca.
  const ronda = ({ foco = null, ...x }) => armar({ ...x, peso: (w) => (!foco || letrasDe(w).includes(foco) ? 1 : 0) });
  return { ronda, reales: (abiertas, foco) => L.filter((x) => (!foco || x.l.has(foco)) && [...x.l].every((c) => abiertas.includes(c))).length };
}
