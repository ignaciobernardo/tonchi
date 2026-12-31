// Lo que comparten todas las secciones: tus rondas, tu estado y las cuentas que salen de ellos. Sin DOM, salvo el aviso.
// Todo lo que tipeas alimenta el Panel y Errores. El alfabeto es uno solo: el de Letras (letras.js) dice qué letras están abiertas en todas partes.
import { PALABRAS } from './palabras.js';
import { crearTextos } from './textos.js';
import { crearPractica, frecuencias } from './practica.js';
import { medir, avance, ordenLetras, META } from './letras.js';
import { clasificar, prioridades, porPractica, pesosLetras, medidaGrupo } from './analisis.js';
import { ESCALA } from './tecleo.js';
import { EN_WEB, lugar } from './guardado.js';
import { unirEstado, faltan, sirve } from './unir.js';

const REALES = new Set(PALABRAS.map(([w]) => w)), GRABADO = 'tipeo2-pendientes', DIA = 864e5;
export const F = frecuencias(PALABRAS), ALFABETO = ordenLetras(F), P = crearPractica(PALABRAS), X = crearTextos(PALABRAS), esPalabra = (w) => REALES.has(w);
export const RONDA = Math.max(6, Math.round(35 * ESCALA)); // palabras por ronda en Errores, la sesión y el Panel
export const D = { E: null, C: [] }; // estado y rondas ya clasificadas, en orden
const NUEVO = { v: 3, meta: META, dias: [], diagnosticos: [], sesion: null, dedos: {}, video: null, texto: '' };

// ---------- fechas y nombres ----------
export const hoy = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const fecha = (t) => new Date(t).toLocaleDateString('es-CL', { day: 'numeric', month: 'short' });
export const la = (l) => (l === '´' ? 'las tildes' : `la ${l.toUpperCase()}`);
export const diasDesde = (t) => (Date.now() - t) / DIA;

// ---------- guardar ----------
export function avisar(m) { const a = document.getElementById('aviso'); a.textContent = m; clearTimeout(avisar.t); avisar.t = setTimeout(() => (a.textContent = ''), 6000); }
const pendientes = () => JSON.parse(localStorage.getItem(GRABADO) || '[]'), NO = EN_WEB ? 'Este navegador no dejó guardar tu progreso. Prueba fuera de una ventana privada.' : 'No se pudo guardar. Revisa que el servidor de Tipeo esté abierto.';
export const guardarEstado = () => lugar.estado(D.E).catch(() => avisar(NO));
async function enviar(b) {
  try { await lugar.rondas([b]); } catch { if (EN_WEB) { avisar(NO); return; } localStorage.setItem(GRABADO, JSON.stringify([...pendientes(), b])); avisar('El servidor de Tipeo no responde. La ronda quedó en el navegador y se guarda al volver a abrir la página.'); }
}
const leer = (b) => Object.assign(clasificar(b), b.tipo === 'letras' ? medir(b) : {});
// Suma la ronda de inmediato y la manda a guardar sin esperar, para que la que sigue parta altiro.
export function registrar(b) { const r = leer(b); D.C.push(r); enviar(b); return r; }

export async function cargar() {
  const d = await lugar.leer().catch((e) => { if (!EN_WEB) throw e; avisar(NO); return { bloques: [] }; }); // en la web se puede practicar igual, aunque no se guarde
  D.E = { ...NUEVO, ...(d.estado || {}), v: 3 };
  if (!EN_WEB) { const cola = faltan(d.bloques, pendientes()); localStorage.removeItem(GRABADO); for (const b of cola) { d.bloques.push(b); await enviar(b); } }
  D.C = d.bloques.flatMap((b) => { try { return [leer(b)]; } catch { return []; } }).sort((a, b) => a.t - b.t);
}

// ---------- copias ----------
// Un archivo con todo, para respaldar o llevar el progreso a otro navegador o computador.
export async function copia() { const { estado, bloques } = await lugar.leer(); return JSON.stringify({ tipeo: 3, estado, bloques }); }
// Suma lo que falta y no borra nada. Devuelve cuántas rondas llegaron.
export async function cargarCopia(texto) {
  const d = JSON.parse(texto); if (d?.tipeo !== 3 || !Array.isArray(d.bloques) || !d.bloques.every(sirve)) throw new Error('No es una copia de Tipeo');
  const aqui = await lugar.leer(), v = faltan(aqui.bloques, d.bloques); await lugar.rondas(v); await lugar.estado(unirEstado(aqui.bloques.length ? aqui.estado : null, d.estado)); await cargar(); return v.length;
}

// ---------- Letras ----------
export const deLetras = () => D.C.filter((r) => r.tipo === 'letras');
let pr = {};
export function progreso() { const k = `${D.C.length}|${D.E.meta}`; if (pr.k !== k) pr = { k, v: avance(deLetras(), ALFABETO, D.E.meta) }; return pr.v; }
export const misLetras = () => new Set(ALFABETO.slice(0, progreso().abiertas));

// ---------- todo lo que tipeas ----------
// Cuenta todo lo tipeado sin mirar, salvo los ejercicios de sílabas. Las rondas de una misma práctica se cuentan juntas; `D.C` las guarda por separado.
let juntas = { n: -1 };
const practicas = () => { if (juntas.n !== D.C.length) juntas = { n: D.C.length, v: porPractica(D.C) }; return juntas.v; };
export const historial = () => practicas().filter((r) => !['ubicar', 'mirando'].includes(r.tipo));
export const recientes = () => historial().filter((r) => r.t > Date.now() - 14 * DIA);
let orden = { n: -1 }; // ordenar todo toma unos 200 ms: se hace una vez por ronda
export const misPrioridades = () => { if (orden.n !== D.C.length) orden = { n: D.C.length, v: prioridades(recientes(), F) }; return orden.v; };
export const hechasHoy = () => new Set(D.C.filter((r) => r.grupo && hoy(r.t) === hoy()).map((r) => r.grupo));
export const pendientesHoy = () => { const h = hechasHoy(); return misPrioridades().filter((g) => !h.has(g.clave)); };
export const minutos = (dia) => D.C.filter((r) => hoy(r.t) === dia).reduce((s, r) => s + r.total, 0) / 60000;
// Letras que conviene que salgan más: las que fallas o demoras, y donde anotaste que cambias de dedo.
export function pesos() {
  const w = pesosLetras(recientes()), mas = (l, k) => (w[l] = (w[l] || 1) + k);
  for (const l in D.E.dedos) if (D.E.dedos[l].r === 'no') mas(l, 1.5);
  D.E.video?.letras.forEach((l) => mas(l, 2)); return w;
}

// ---------- la sesión de hoy ----------
export const PASOS = [['frio', 1, 'En frío'], ['ubicar', 2, 'Ubicar'], ['confusiones', 4, 'Tus prioridades'], ['mezcla', 3, 'Palabras mezcladas'], ['velocidad', 1, 'Velocidad']];
export const sesionHoy = () => (D.E.sesion?.dia === hoy() ? D.E.sesion : null);
export const pasoHoy = () => sesionHoy()?.i ?? 0;
// La letra del día es la que toca en Letras al empezar la sesión, y no cambia a la mitad.
export function letraDeHoy() {
  const s = sesionHoy(), A = progreso(); if (s?.letra) return s.letra;
  return A.foco ?? A.letras.filter((x) => x.abierta).sort((a, b) => (a.valor ?? 0) - (b.valor ?? 0))[0].l;
}

// ---------- dificultad ----------
// Cada ronda suma letras que te mueven la mano (P.escalon). Si fallas más de 1 de cada 5 letras del foco, se repite con las mismas.
// La próxima práctica con esas letras parte donde quedó la anterior, sea en Errores, en la sesión o en el Panel.
const llave = (r) => (r.grupo || r.enfoque || '').split('+').sort((a, b) => a.localeCompare(b, 'es')).join('+');
export const nivelDe = (k) => D.C.findLast((r) => r.nivel !== undefined && llave(r) === k)?.nivel ?? 0;
export const subir = (nivel, r, k) => { const m = medidaGrupo([r], k); return nivel + (m.op < 8 || m.tasa <= 0.2 ? 1 : 0); };
export const marca = (e) => ({ nivel: e.nivel, ...(e.nuevas.length ? { nuevas: e.nuevas.join('') } : {}) });
