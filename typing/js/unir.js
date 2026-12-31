// Junta el progreso de dos lugares sin perder nada: lo usan «Cargar una copia» y scripts/unir-datos.mjs. Sin DOM.
const junta = (a = [], b = [], k = (x) => x) => [...new Map([...b, ...a].map((x) => [k(x), x])).values()].sort((p, q) => (k(p) < k(q) ? -1 : 1));
const ultimo = (a, b, k) => (!a || b?.[k] > a[k] ? b : a) ?? null; // el más reciente; `k` es una fecha en texto o en ms

// E: el estado de aquí, que manda en la meta y el texto. O: el que llega.
export function unirEstado(E, O) {
  E ||= {}; O ||= {}; const meta = E.meta || O.meta, dedos = { ...(O.dedos || {}) }; for (const l in E.dedos || {}) dedos[l] = ultimo(E.dedos[l], dedos[l], 't');
  return { v: 3, ...(meta ? { meta } : {}), dias: junta(E.dias, O.dias), diagnosticos: junta(E.diagnosticos, O.diagnosticos, (d) => d.t), sesion: ultimo(E.sesion, O.sesion, 'dia'), dedos, video: ultimo(E.video, O.video, 't'), texto: E.texto || O.texto || '', practicar: ultimo(E.practicar, O.practicar, 'dia') };
}
export const sirve = (b) => !!b && typeof b.id === 'string' && Number.isFinite(b.t) && Array.isArray(b.txt) && Array.isArray(b.tec);
// Las rondas de `suyas` que faltan en `mias`.
export function faltan(mias, suyas) { const ids = new Set(mias.map((b) => b.id)); return suyas.filter((b) => !ids.has(b.id) && ids.add(b.id)); }
