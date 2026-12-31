// Prácticas guiadas: la sesión del día, las del Panel, el diagnóstico y el texto propio. Van paso a paso, con una tarjeta antes de cada ejercicio.
import { TECLA } from './teclado.js';
import { FRASES } from './frases.js';
import { D, F, P, RONDA, PASOS, esPalabra, avisar, guardarEstado, registrar, historial, recientes, misPrioridades, pendientesHoy, misLetras, minutos, hoy, la, pesos, nivelDe, subir, marca, sesionHoy, letraDeHoy } from './datos.js';
import { guiada, escribir, rodear, tarjeta } from './mesa.js';
import { clasificar, precisionDe, patrones, mediana, combinaciones, describir, unir } from './analisis.js';
import { todas, dedoDe, evaluarFrio } from './practica.js';
import { focoDe, fijaDe } from './temas.js';
import { esc, htmlManos } from './tecleo.js';
import { fallas, suman, tecla } from './piezas.js';
import { informePractica, informeBloque, informeDia, lateral, curva } from './informe.js';

const DIA = 864e5, num = Math.round, pct = (x) => `${Math.floor(x * 100)}%`, corta = (l) => (l === '´' ? 'tildes' : l.toUpperCase());
let volver = () => {}; export const alVolver = (f) => { volver = f; }; // qué mostrar al salir
function salir(m, destino) { guiada(null); if (m) avisar(m); if (destino && location.hash !== destino) location.hash = destino; else volver(); }

const mostrar = (inf, botones = [{ t: 'Seguir', v: true }]) => tarjeta(inf.html, botones, { espera: 1500, montar: inf.montar });
const previos = (r) => historial().filter((x) => x.id !== r.id);
const informar = (x, titulo, mensaje) => mostrar(informeBloque({ r: x.r, rs: x.rs, titulo, mensaje, antes: previos(x.r), esPalabra }));

// Un ejercicio en la mesa. Devuelve el bloque, o null si se sale; lo tipeado hasta ahí igual se guarda y alimenta tus datos.
function tipear({ titulo, nota = '', suma = '', lado = null, extra = {}, tipo, ...o }) {
  rodear({ fila: { clase: 'fila-tema', nombre: 'Lo que practicas', html: `<div class="tema"><h2>${esc(titulo)}</h2>${nota ? `<span class="nota">${esc(nota)}</span>` : ''}</div>${suma ? `<div class="metas">${suma}</div>` : ''}` }, lado });
  const con = (b) => ({ ...b, tipo, ...extra });
  return new Promise((ok) => escribir({ ...o, fin: (b) => ok(con(b)), alTerminar(b) { if (b.tec.length >= 30) registrar(con(b)); ok(null); } }));
}
// Mientras dura un ejercicio de la sesión, al lado queda en qué paso vas.
export const htmlPasos = (i, gs = []) => `<ol class="plan">${PASOS.map((b, k) => `<li class="${k < i ? 'hecho' : k === i ? 'toca' : ''}"><span class="teclas">${b[2]}${b[0] === 'confusiones' ? gs.map((g) => (g.letras?.length ? `<span class="juntas">${g.letras.map((l) => tecla(l)).join('')}</span>` : '')).join('') : ''}</span><span>${k < i ? '<span class="oculto">listo</span><svg class="listo" viewBox="0 0 12 12" aria-hidden="true"><path d="m2 6.5 2.8 2.8L10 3.2"/></svg>' : `${b[1]} min`}</span></li>`).join('')}</ol>`;
let enSesion = false; const pasos = () => (enSesion ? `<h2>Tu sesión</h2>${htmlPasos(D.E.sesion.i)}` : null);

// Rondas una tras otra, sin pausa: el resultado de cada una queda al costado y se puede ignorar. `dar(i)` entrega la ronda i. Devuelve null si no se completó ninguna.
async function rondas(dar, { n, clave, alTerminar }) {
  const serie = `${Date.now()}`, rs = [], antes = historial();
  for (let i = 0; i < n; i++) {
    const o = dar(i), b = await tipear({ ...o, nota: `Ronda ${i + 1} de ${n}`, lado: lateral(rs, { clave, n, antes, esPalabra }), extra: { ...o.extra, serie, ronda: i + 1, rondas: n } });
    if (!b) break; rs.push(registrar(b)); alTerminar?.(rs.at(-1));
  }
  return rs.length === n ? { rs, r: unir(rs) } : null;
}
// Tarjeta y después un número fijo de rondas.
async function enSerie(intro, o, txts, { montar, clave } = {}) { return (await tarjeta(intro, undefined, { montar })) && rondas((i) => ({ ...o, txt: txts[i] }), { n: txts.length, clave }); }
// Tarjeta y después un ejercicio por tiempo.
async function bloque(intro, o) { if (!(await tarjeta(intro))) return null; const b = await tipear({ ...o, lado: pasos() }); return b && { b, r: registrar(b) }; }

// ---------- Diagnóstico ----------
export async function diagnostico() {
  const fr = P.mezclar(FRASES), palabras = (v) => v.join(' ').split(' '), prim = !D.E.diagnosticos.length, Dg = { t: Date.now() };
  const partes = [
    { tipo: 'mirando', modo: 'libre', seg: 60, txt: palabras(fr.slice(0, 15)), extra: { mirando: true }, titulo: 'Mirando el teclado', html: '<h1>Primero, como tipeas siempre</h1><p>Un minuto. Puedes mirar el teclado todo lo que quieras.</p><p>Si te equivocas, sigue: el cursor avanza igual.</p>' },
    { tipo: 'sinmirar', modo: 'libre', seg: 60, txt: palabras(fr.slice(15, 30)), senales: true, titulo: 'Sin mirar', html: '<h1>Ahora sin mirar</h1><p>Tapa tus manos con un paño o un cuaderno. Un minuto.</p><p>De vez en cuando aparece un cuadrado azul: aprieta <kbd>Enter</kbd> cuando lo veas. Si estabas mirando abajo, se te va a pasar.</p>' },
    { tipo: 'sueltas', suelta: true, txt: [0, 1, 2].flatMap(() => P.mezclar([...'abcdefghijklmnñopqrstuvwxyz'])), titulo: 'Letras sueltas', html: '<h1>Letra por letra, sin mirar</h1><p>Aprieta cada letra que aparezca. Un intento por letra. Son 81, y sirven para ver cuáles tienes ubicadas.</p>' },
    { tipo: 'pares', modo: 'libre', seg: 60, txt: P.palabras(90, { set: todas(), min: 4, filtro: (w) => !/[áéíóúü]/.test(w) && (w.match(/[ert]/g) || []).length >= 2 }), titulo: 'E, R y T', html: '<h1>Palabras con E, R y T, sin mirar</h1><p>El último minuto. Son letras muy usadas, están juntas y se confunden seguido.</p>' },
  ];
  for (let i = 0; i < partes.length; i++) {
    const { html, extra, ...s } = partes[i]; guiada(`Diagnóstico, parte ${i + 1} de ${partes.length}`);
    const b = (await tarjeta(html)) && (await tipear({ ...s, guia: 'nunca', extra: { ...extra, diag: Dg.t } }));
    if (!b) { salir('El diagnóstico quedó a medias y no se guardó como resultado. Puedes empezarlo de nuevo cuando quieras.'); return; }
    const r = registrar(b);
    if (s.tipo === 'sueltas') { Dg.sueltas = {}; for (const l in r.sueltas) Dg.sueltas[l] = { ok: r.sueltas[l].ok, n: r.sueltas[l].n, ms: num(mediana(r.sueltas[l].ms)) }; }
    else Dg[s.tipo] = { wpm: +r.wpm.toFixed(1), p: +r.precision.toFixed(3), ...(b.foco ? { foco: b.foco } : {}) };
  }
  D.E.diagnosticos.push(Dg); guardarEstado(); guiada('Diagnóstico');
  await tarjeta(resumenDiag(Dg, prim), [{ t: 'Listo', v: true }]); salir();
}
function resumenDiag(d, prim) {
  const v = Object.entries(d.sueltas), msM = mediana(v.map(([, x]) => x.ms).filter(Boolean)), mal = v.filter(([, x]) => x.ok < x.n).map(([l]) => l.toUpperCase()), len = v.filter(([, x]) => x.ok === x.n && x.ms > 1.5 * msM).map(([l]) => l.toUpperCase());
  const dif = d.mirando.wpm - d.sinmirar.wpm;
  const pat = patrones(D.C.filter((r) => ['sinmirar', 'pares'].includes(r.tipo) && r.t >= d.t), { minimo: 2, tasaMin: 0.02 }).filter((p) => !['lenta', 'irregular'].includes(p.tipo)).slice(0, 3);
  return `<h1>${prim ? 'Este es tu punto de partida' : 'Así vas'}</h1><div class="cifras"><div><b>${num(d.mirando.wpm)}</b><span>wpm mirando, ${pct(d.mirando.p)} de aciertos</span></div><div><b>${num(d.sinmirar.wpm)}</b><span>wpm sin mirar, ${pct(d.sinmirar.p)} de aciertos</span></div></div>
  <p>${dif > 2 ? `Mirar te da ${num(dif)} palabras por minuto de ventaja. La meta es que esa diferencia desaparezca.` : 'Sin mirar ya vas tan rápido como mirando.'}</p>
  <p>${mal.length ? `Letras que fallaste sin mirar: <strong>${mal.join(', ')}</strong>.` : 'Encontraste todas las letras sin mirar.'} ${len.length ? `Las encontraste, pero lento: <strong>${len.join(', ')}</strong>.` : ''}</p>
  ${pat.length ? `<h2>Errores que se repitieron</h2>${fallas(pat)}` : ''}`;
}

// ---------- Sesión del día ----------
// Trabaja la letra que toca en Letras, con tus letras abiertas. No abre letras: eso pasa solo en Letras.
export async function sesion() {
  if (!sesionHoy()) { const letra = letraDeHoy(); D.E.sesion = { dia: hoy(), i: 0, letra }; guardarEstado(); }
  enSesion = true; let v = null;
  while (D.E.sesion.i < PASOS.length) {
    const i = D.E.sesion.i; guiada(`Paso ${i + 1} de ${PASOS.length}: ${PASOS[i][2]}`);
    if (!(await PASO[PASOS[i][0]]())) { enSesion = false; salir('Sesión en pausa. Puedes seguirla hoy desde donde quedaste.'); return; }
    D.E.sesion.i++; if (D.E.sesion.i === PASOS.length && !D.E.dias.includes(hoy())) D.E.dias.push(hoy()); guardarEstado();
  }
  enSesion = false; guiada('Sesión lista');
  v = await tarjeta(delDia(hoy()), [{ t: 'Seguir con Letras', v: 'letras' }, { t: 'Terminar', v: 'fin' }], { espera: 1500 }); salir('', v === 'letras' ? '#letras' : '');
}
// Informe de un día. Sale al terminar la sesión y queda guardado en Avance.
export function delDia(dia) {
  let n = 0; for (let t = new Date(`${dia}T12:00`).getTime(); D.E.dias.includes(hoy(t)); t -= DIA) n++;
  return informeDia({ todos: historial(), dia, hoy, tiempo: minutos(dia), seguidos: n, siguiente: dia === hoy() ? pendientesHoy()[0] : null, esPalabra });
}
// Las dos prácticas que más tiempo te harían ganar y que no hiciste hoy. Sin datos, dos letras que se suelen confundir.
export function paraSesion() {
  const p = pendientesHoy(), gs = (p.length ? p : misPrioridades()).slice(0, 2); if (gs.length) return gs;
  const gen = (e, q, tipo) => ({ clave: `${e}+${q}`, letras: [e, q], titulo: `Práctica ${e.toUpperCase()}, ${q.toUpperCase()}`, items: [{ tipo, e, p: q, gen: 'Todavía no hay errores tuyos que se repitan, así que practicas dos letras que se suelen confundir.' }] });
  return [gen('a', 's', 'vecina'), gen('e', 'i', 'espejo')];
}
const PASO = {
  async frio() {
    const l = letraDeHoy(), ev = (b) => evaluarFrio(clasificar(b), l, precisionDe);
    const x = await bloque(`<h1>En frío</h1><p>Un minuto sin ayuda y sin mirar, para ver si ${la(l)} ${l === '´' ? 'quedaron firmes' : 'quedó firme'} desde la última vez.</p><p>Aquí importa acertar, no ir rápido.</p>`,
      { tipo: 'frio', seg: 60, max: 150, hasta: (b) => !ev(b).falta, guia: 'duda', titulo: 'En frío', txt: P.palabras(160, { set: misLetras(), nueva: l, parte: 0.65 }) });
    if (!x) return false; const e = ev(x.b), cambio = D.E.dedos[l]?.r === 'no';
    return informar(x, 'En frío', e.pasa && !cambio ? `Se mantiene firme: ${pct(e.p)} de aciertos en ${la(l)}.` : e.pasa ? `Acertaste ${pct(e.p)} en ${la(l)}, pero la última vez marcaste que cambiaste de dedo. Hoy lo reforzamos.` : `Acertaste ${pct(e.p)} en ${la(l)}. Queda firme con 95%, así que ahora la reforzamos.`);
  },
  async ubicar() {
    const l = letraDeHoy();
    const x = await enSerie(`<h1>Ubicar ${la(l)}</h1><p>${l === '´' ? 'La tilde es la tecla a la derecha de la P. Va antes de la vocal,' : `${l.toUpperCase()} va siempre`} con el <strong>${dedoDe(l)}</strong>. Lento, sin mirar y volviendo a la posición base.</p>${htmlManos(TECLA[l].dedo)}`,
      { tipo: 'ubicar', titulo: `Ubicar ${la(l)}` }, P.enRondas(P.ubicar(l, misLetras()), 3, RONDA));
    if (!x) return false;
    const v = await tarjeta(`<h2>¿Usaste siempre el ${dedoDe(l)}?</h2><p>La página no puede ver tus manos. Si cambiaste de dedo, te daré más práctica con eso.</p>`, [{ t: 'Sí, siempre', v: 'si' }, { t: 'A veces cambié', v: 'no' }, { t: 'No me fijé', v: 'ns' }], { elegir: true });
    if (!v) return false; D.E.dedos[l] = { r: v, t: Date.now() }; guardarEstado(); return true;
  },
  async confusiones() { const gs = paraSesion(); for (const g of gs) if (!(await practicaGrupo(g, 240 / gs.length))) return false; return true; },
  async mezcla() {
    const x = await enSerie('<h1>Palabras mezcladas</h1><p>Cuatro rondas de 35 palabras frecuentes, con más peso en tus letras y combinaciones lentas o con errores. Mezclar cuesta más que repetir, pero se retiene mejor.</p>',
      { tipo: 'mezcla', guia: 'duda', titulo: 'Palabras mezcladas' }, P.enRondas(P.palabras(320, { set: misLetras(), nueva: letraDeHoy(), parte: 0.4, pesos: pesos(), combos: combinaciones(recientes(), F, 5).map((c) => c.b) }), 4, RONDA));
    return x && informar(x, 'Palabras mezcladas');
  },
  async velocidad() {
    const x = await bloque('<h1>Velocidad</h1><p>Un minuto lo más rápido que puedas. Si te equivocas, sigue.</p>', { tipo: 'velocidad', modo: 'libre', seg: 60, guia: 'nunca', titulo: 'Velocidad', txt: P.palabras(160, { set: misLetras() }) });
    return x && informar(x, 'Velocidad');
  },
};

// ---------- Práctica de un grupo de letras ----------
// La usan la sesión y el Panel. Devuelve null si se dejó a medias.
async function practicaGrupo(g, seg, extra) {
  const p = g.items[0], d = p.gen ? null : describir(p), con = historial(), n = Math.max(2, num(seg / 60)), k = g.clave, mano = k.startsWith('mano'), set = misLetras();
  const foco = mano ? [] : [...new Set(g.items.slice(0, 3).flatMap((x) => focoDe(x, k)))], fija = fijaDe(p), mueven = [...foco, fija], usadas = []; let nivel = mano ? 0 : nivelDe(k), previo = nivel;
  const texto = (e) => {
    if (e.nivel || fija) return P.ronda(RONDA, { foco, fija, set: new Set([...set, ...mueven.join(''), ...e.sumadas]), sumadas: e.sumadas, pesos: pesos(), usadas });
    const t = P.paraGrupo(g, set, 260), v = new Set(); return P.enRondas(t.filter((w) => !esPalabra(w) || (!v.has(w) && v.add(w))), 1, RONDA)[0]; // ejercicios cortos y palabras distintas
  };
  const deMano = mano && P.porLargo(P.paraGrupo(g, set, 260), n, RONDA), viene = mano ? [] : Array.from({ length: n }, (_, i) => P.escalon(mueven, nivel + i)).filter((e) => e.nuevas.length);
  const intro = p.gen ? `<h1>${esc(g.titulo)}</h1><p>${esc(p.gen)}</p>`
    : `<div class="informe"><h1>${esc(g.titulo)}</h1><div class="tabla dos ancha"><section><h2>Lo que te pasa</h2>${fallas(g.items.slice(0, 3))}</section><section><h2>Tu progreso</h2><div class="graf" data-curva></div></section></div>
      <p><strong>Por qué:</strong> ${esc(d.porque)} ${esc(d.extra.join(' '))}</p><p><strong>Qué vas a hacer:</strong> ${esc(d.practica)} Son ${n} rondas de 35 palabras, una tras otra.${mano ? '' : ` Cada una suma letras que te mueven la mano${viene.length ? `: ${viene.map((e) => (e.todas ? 'todo el abecedario' : new Intl.ListFormat('es').format(e.nuevas.map(corta)))).slice(0, 2).join('; después, ')}` : ''}. Si fallas más de 1 de cada 5, se repite con las mismas.`}</p></div>`;
  if (!(await tarjeta(intro, undefined, { montar: d && ((el) => curva(el.querySelector('[data-curva]'), con, g)) }))) return null;
  const x = await rondas((i) => {
    const o = { tipo: 'patron', titulo: g.titulo }; if (mano) return { ...o, txt: deMano[i], extra: { grupo: k } };
    const e = P.escalon(mueven, nivel), txt = texto(e), suma = suman(e, nivel === previo); usadas.push(...txt); previo = nivel = e.nivel;
    return { ...o, txt, suma, extra: { grupo: k, ...marca(e) } };
  }, { n: mano ? deMano.length : n, clave: k, alTerminar(r) { if (!mano) nivel = subir(nivel, r, k); } });
  return x && mostrar(informePractica({ r: x.r, rs: x.rs, g, antes: previos(x.r), esPalabra }), extra?.());
}
// Desde el Panel: al terminar una, ofrece la que sigue en prioridad.
export async function practicar(g) {
  while (g) {
    guiada(g.titulo); let sig;
    const v = await practicaGrupo(g, 180, () => { sig = pendientesHoy()[0]; return [...(sig ? [{ t: `Seguir con ${sig.titulo}`, v: 'sig' }] : []), { t: 'Volver al Panel', v: 'fin' }]; });
    g = v === 'sig' ? sig : null;
  }
  salir();
}

// ---------- Texto propio ----------
const limpiar = (s) => (s || '').replace(/[“”«»]/g, '"').replace(/[‘’]/g, "'").replace(/[–—]/g, '-').replace(/…/g, '...').replace(/[^a-zñáéíóúü0-9.,;:¿?¡!()"'\-\s]/gi, '').split(/\s+/).filter(Boolean);
export async function textoPropio(s) {
  const t = limpiar(s); if (t.length < 5) { avisar('Pega al menos una frase para practicar.'); return; }
  D.E.texto = s; guardarEstado(); guiada('Tu texto');
  const x = await enSerie('<h1>Tu texto</h1><p>Hasta tres rondas de unas 35 palabras, sin mirar. Cuando veas el cuadrado azul, aprieta <kbd>Enter</kbd>.</p>', { tipo: 'texto', modo: 'libre', guia: 'nunca', senales: true, titulo: 'Tu texto' }, P.porLargo(t, 3, RONDA));
  if (x) await informar(x, 'Tu texto'); salir();
}
