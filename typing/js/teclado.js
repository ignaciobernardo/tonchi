// Distribución "Latinoamericano" de macOS. La posición física es la misma en un teclado ANSI de EE. UU.
export const DEDOS = {
  im: { nombre: 'meñique izquierdo', corto: 'Meñique', mano: 'izq' },
  ia: { nombre: 'anular izquierdo', corto: 'Anular', mano: 'izq' },
  ime: { nombre: 'medio izquierdo', corto: 'Medio', mano: 'izq' },
  ii: { nombre: 'índice izquierdo', corto: 'Índice', mano: 'izq' },
  di: { nombre: 'índice derecho', corto: 'Índice', mano: 'der' },
  dme: { nombre: 'medio derecho', corto: 'Medio', mano: 'der' },
  da: { nombre: 'anular derecho', corto: 'Anular', mano: 'der' },
  dm: { nombre: 'meñique derecho', corto: 'Meñique', mano: 'der' },
};
export const ORDEN_DEDOS = Object.keys(DEDOS);
const COL = ['im', 'ia', 'ime', 'ii', 'ii', 'di', 'di', 'dme', 'da', 'dm', 'dm', 'dm'];
export const FILAS = [
  { x: 0, teclas: [...'qwertyuiop', '´', '+'] },
  { x: 0.25, teclas: [...'asdfghjklñ', '{'] },
  { x: 0.75, teclas: [...'zxcvbnm,.-'] },
];
export const TECLA = {};
FILAS.forEach((f, y) => f.teclas.forEach((c, i) => { TECLA[c] = { c, x: f.x + i, y, i, dedo: COL[i], mano: DEDOS[COL[i]].mano }; }));

const SHIFT = { ';': ',', ':': '.', '_': '-', '¨': '´' };
const NUM = "1234567890'¿"; // fila de números
const NUM_SHIFT = '!"·$%&/()=?¡';
const COL_NUM = ['im', 'im', 'ia', 'ime', 'ii', 'ii', 'di', 'di', 'dme', 'da', 'dm', 'dm'];

export const sinTilde = (c) => (c.toLowerCase() === 'ñ' ? c : c.normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
export const base = (c) => sinTilde(c.toLowerCase());
export const llevaTilde = (c) => c.toLowerCase() !== 'ñ' && c.normalize('NFD').length > 1;

// Cómo se escribe un carácter: tecla, dedo, si necesita Shift y si va precedido de la tecla de tilde.
export function comoSeEscribe(c) {
  if (c === ' ') return { tecla: ' ', dedo: null, texto: 'pulgar' };
  const t = llevaTilde(c), b = base(c), may = c !== c.toLowerCase();
  const k = TECLA[b] || TECLA[SHIFT[c]];
  if (k) return { tecla: k.c, dedo: k.dedo, mano: k.mano, shift: may || !!SHIFT[c], tilde: t, texto: DEDOS[k.dedo].nombre };
  let i = NUM.indexOf(c), s = false;
  if (i < 0) { i = NUM_SHIFT.indexOf(c); s = true; }
  if (i < 0) return { tecla: c, dedo: null, texto: '' };
  return { tecla: NUM[i], dedo: COL_NUM[i], mano: DEDOS[COL_NUM[i]].mano, shift: s, texto: DEDOS[COL_NUM[i]].nombre };
}

export function vecinas(a, b) {
  const p = TECLA[base(a)], q = TECLA[base(b)];
  return !!p && !!q && p !== q && Math.hypot(p.x - q.x, p.y - q.y) < 1.3;
}
export function mismoDedo(a, b) {
  const p = TECLA[base(a)], q = TECLA[base(b)];
  return !!p && !!q && p !== q && p.dedo === q.dedo;
}
// Mismo dedo y misma fila, en la otra mano (E/I, D/K, R/U...).
export function espejo(a, b) {
  const p = TECLA[base(a)], q = TECLA[base(b)];
  return !!p && !!q && p.y === q.y && p.i !== q.i && p.i + q.i === 9;
}
export function corrida(c, dir) {
  const p = TECLA[base(c)];
  return p ? FILAS[p.y].teclas[p.i + dir] : undefined;
}
export const vecinasDe = (c) => Object.keys(TECLA).filter((k) => vecinas(c, k));
