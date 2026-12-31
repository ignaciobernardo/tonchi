// Errores ataca un problema a la vez, del más urgente al menos. Cada tema parte de cómo te sale hoy y tiene una meta:
// dejar el problema en la mitad. Se pasa al siguiente al lograrla en SEGUIDAS rondas consecutivas. Sin DOM.
import { TECLA } from './teclado.js';
import { claveGrupo, medidaGrupo, medidaDe, wpm } from './analisis.js';

export const SEGUIDAS = 2;
const entero = Math.round, esTiempo = (p) => p.tipo === 'lenta' || p.tipo === 'combo';
// Letras o combinaciones que tienen que traer las palabras.
export const fijaDe = (p) => (p.tipo === 'arrastre' ? p.e : ''); // la letra que arrastra tiene que venir en las palabras
export function focoDe(p, k) {
  if (esTiempo(p)) return [p.e];
  if (p.tipo === 'arrastre') return p.con;
  if (p.tipo === 'mano') return Object.values(TECLA).filter((x) => x.mano === p.e && /[a-zñ]/.test(x.c)).map((x) => x.c);
  return k === 'tildes' ? ['´'] : [...k.split('+'), ...(p.tipo === 'inversion' ? [p.e, p.p] : [])];
}
// Los errores se miden en % de aciertos sobre las letras del tema; la lentitud, en wpm de esa letra o combinación; la mano corrida, en veces.
function limites(p, k, lista) {
  if (esTiempo(p)) { const a = wpm(p.ms), b = wpm(p.tipo === 'lenta' ? p.ms / p.veces : p.normal); return { parte: entero(a), meta: entero((a + b) / 2) }; }
  if (p.tipo === 'mano') return { parte: p.n, meta: 0, veces: true };
  const { tasa } = medidaGrupo(lista, k), parte = entero(100 * (1 - tasa)), meta = entero(100 * (1 - Math.max(0.03, tasa / 2)));
  return tasa !== null && meta > parte ? { parte, meta } : null;
}
// Temas por urgencia (tiempo que te quitan). Dos problemas que se miden igual, como R por T y T por R, son un solo tema.
export function temas(grupos, lista) {
  const T = new Map();
  for (const g of grupos) for (const p of g.items) {
    if (p.tipo === 'irregular' || (p.tipo === 'arrastre' && !p.claro)) continue; // una sospecha se practica desde el Panel
    const k = claveGrupo(p), tiempo = esTiempo(p), id = tiempo ? `tiempo:${p.e}` : `errores:${k}`, x = T.get(id);
    if (x) { x.costo += p.costo; continue; }
    const m = limites(p, k, lista); if (m) T.set(id, { id, k, tiempo, p, foco: focoDe(p, k), costo: p.costo, ...m });
  }
  return [...T.values()].sort((a, b) => b.costo - a.costo);
}

// Cómo salió el tema en una ronda, en las mismas unidades que la meta. null si casi no apareció.
export function valorDe(t, r) {
  if (t.tiempo) { const m = medidaDe([r], t.p); return m.nv >= 4 ? entero(wpm(m.ms)) : null; }
  const m = medidaGrupo([r], t.k); return m.op < 8 ? null : t.veces ? m.n : entero(100 * (1 - m.tasa));
}

// Avance del día: { actual, superados, saltados }.
export const nuevoAvance = (dia) => ({ dia, actual: null, superados: [], saltados: [] });
// Lo que falta, en el orden en que va a salir: el tema en curso, los demás por urgencia y al final los saltados.
export function enOrden(a, T) {
  const v = T.filter((t) => t.id !== a.actual?.id && !a.superados.some((x) => x.id === t.id)), salto = (t) => a.saltados.includes(t.id);
  return [...(a.actual ? [a.actual] : []), ...v.filter((t) => !salto(t)), ...v.filter(salto)];
}
// El tema que toca. null: no queda nada urgente.
export function temaActual(a, T) {
  if (a.actual) return a.actual;
  const [t] = enOrden(a, T);
  if (t) { if (a.saltados.includes(t.id)) a.saltados = []; a.actual = { ...t, valores: [], seguidas: 0 }; }
  return a.actual;
}
// Anota una ronda. Devuelve 'superado', 'logro' (llegó a la meta, falta repetirla) o 'sigue'.
export function anotar(a, v) {
  const t = a.actual; if (v === null) return 'sigue';
  t.valores.push(v); t.seguidas = (t.veces ? v <= t.meta : v >= t.meta) ? t.seguidas + 1 : 0;
  if (t.seguidas < SEGUIDAS) return t.seguidas ? 'logro' : 'sigue';
  a.superados.push(t); a.actual = null; return 'superado';
}
export function saltar(a) { if (a.actual) { a.saltados.push(a.actual.id); a.actual = null; } }
// Elegir uno a mano: pasa a ser el actual, aunque se haya saltado o superado, y el que estaba queda para el final.
export function elegir(a, T, id) {
  const t = T.find((x) => x.id === id); if (!t || a.actual?.id === id) return;
  saltar(a); a.saltados = a.saltados.filter((x) => x !== id); a.superados = a.superados.filter((x) => x.id !== id); a.actual = { ...t, valores: [], seguidas: 0 };
}
