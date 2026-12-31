// Informes: qué mejoró, qué empeoró y qué palabras costaron, después de una práctica o de un día.
import { evolucionGrupo, medidaGrupo, medidaDe, cambioTasa, cambioTiempo, cambioLetras, rankingPalabras, patrones, clave, velocidadDe, aciertosDe, cambioDia, wpm, promedio, describir, justo } from './analisis.js';
import { grafico, mini } from './grafico.js';
import { SEGUIDAS } from './temas.js';
import { esc } from './tecleo.js';
import { num, pct, may, tecla, teclas, fallas, fallasChicas, marcada, antesAhora, palabras, sello } from './piezas.js';

const plural = (k) => k.includes('+') || k === 'tildes' || k.startsWith('con-');
export const nombre = (k) => (k.startsWith('con-') ? `las palabras con ${k === 'con-´' ? 'tilde' : may(k.slice(4))}` : k === 'tildes' ? 'las tildes' : k.startsWith('mano-') ? `la mano ${k.endsWith('izq') ? 'izquierda' : 'derecha'}` : k.split('+').map(may).join(' y '));
const porTiempo = (g) => ['lenta', 'combo', 'irregular'].includes(g.items?.[0]?.tipo);
const dato = (t, b, c = '') => `<div><dt>${t}</dt><dd>${b}</dd>${c ? `<dd class="suave">${c}</dd>` : ''}</div>`;
const lista = (v) => (v.length > 1 ? `${v.slice(0, -1).join(', ')} y ${v.at(-1)}` : v[0]);
const difiere = (x, uno, varios, que) => (Math.abs(x) < 0.5 ? `igual que ${que}` : `${num(Math.abs(x))} ${num(Math.abs(x)) === 1 ? uno : varios} ${x > 0 ? 'más' : 'menos'} que ${que}`);

// Letras que mejoraron y que costaron más, en dos columnas.
const L = (x) => `<li>${tecla(x.l, x.estado === 'mejor' ? 'bien' : 'mal')}<span>${x.por === 'errores' ? `Errores de ${pct(x.a)} a <b>${pct(x.b)}</b>` : `De ${num(wpm(x.a))} a <b>${num(wpm(x.b))} wpm</b>`}</span></li>`;
const col = (t, v, vacio) => `<section><h2>${t}</h2>${v.length ? `<ul class="letras">${v.slice(0, 6).map(L).join('')}</ul>` : `<p class="suave">${vacio}</p>`}</section>`;
const dosLetras = (v) => `<div class="hoja dos">${col('Letras que mejoraron', v.filter((x) => x.estado === 'mejor'), 'Ninguna cambió lo suficiente para asegurarlo.')}${col('Letras que costaron más', v.filter((x) => x.estado === 'peor'), 'Ninguna empeoró.')}</div>`;

// Ronda por ronda: velocidad y aciertos. Las que faltan quedan con su lugar en el eje.
const acierto = (r, k) => (k ? 1 - (medidaGrupo([r], k).tasa ?? 0) : r.precision);
const htmlRondas = (k) => `<div class="dos"><section><h3>Velocidad</h3><div class="graf" data-rv></div></section><section><h3>Aciertos${k ? ` en ${nombre(k)}` : ''}</h3><div class="graf" data-ra></div></section></div>`;
function montarRondas(el, rs, k, antes, n = rs.length) {
  const v = el.querySelector('[data-rv]'), a = el.querySelector('[data-ra]'), ts = rs.map((r) => r.t); if (!v) return;
  const m = promedio(antes, rs[0], k), linea = (x, u) => (x === null ? {} : { ref: x, refTexto: `Promedio ${num(x)}${u}` });
  grafico(v, ts, [{ n: 'Velocidad', c: 'var(--izq)', v: rs.map((r) => r.wpm) }], { u: ' wpm', auto: true, rondas: n, alto: 190, ...linea(m.wpm, '') });
  grafico(a, ts, [{ n: 'Aciertos', c: 'var(--izq)', v: rs.map((r) => 100 * acierto(r, k)) }], { u: '%', auto: true, techo: 100, rondas: n, alto: 190, ...linea(m.acierto === null ? null : 100 * m.acierto, '%') });
}

// ---------- Temas de Errores ----------
const conUnidad = (t, v) => (t.veces ? `${v} ${v === 1 ? 'vez' : 'veces'}` : t.tiempo ? `${v} wpm` : `${v}%`);
export const nombreTema = (t) => (t.tiempo ? (t.p.e.length > 1 ? `«${t.p.e}»` : `la ${may(t.p.e)}`) : nombre(t.k));
const queMide = (t) => (t.veces ? 'Mano corrida' : t.tiempo ? `Velocidad ${t.p.e.length > 1 ? 'de' : 'con'} ${nombreTema(t)}` : `Aciertos en ${nombreTema(t)}`);
// Arriba mientras practicas: el problema, la meta, cuántas rondas seguidas llevas en ella y los que siguen, para cambiarse con un clic.
// Sin tema: título y nota de lo que elegiste. logrado: el tema que se acaba de superar.
const corto = (t) => teclas(t.p) || (t.p.e === 'izq' ? 'Mano izquierda' : 'Mano derecha');
export function filaTema(t, { titulo, nota, logrado, suma = '', siguen = [], volver }) {
  const elegir = '<button type="button" class="opcion simple" data-hacer="elegir">Elegir letras</button>', otros = volver ? '<a class="opcion simple" href="#errores">Volver a tus errores</a>' : '';
  const linea = (x) => `<div class="metas">${logrado ? `<span class="sello mejor">Superaste ${nombreTema(logrado)}</span>` : ''}${x}</div>`;
  if (!t) return `<div class="tema"><h2>${esc(titulo)}</h2><div class="siguen">${otros}${elegir}</div></div>${linea(`<span>${nota}</span>`)}`;
  const meta = t.veces ? 'que no pase ninguna vez' : `${t.tiempo ? conUnidad(t, t.meta) : `${t.meta}% de aciertos`} ${t.tiempo ? 'con' : 'en'} ${nombreTema(t)}`;
  return `<div class="tema"><span class="teclas" aria-hidden="true">${teclas(t.p)}</span><h2>${esc(describir(t.p).titulo)}</h2><div class="siguen">${siguen.length ? '<span class="nota">Después</span>' : ''}${siguen.map((x) => `<button type="button" class="opcion" data-tema="${esc(x.id)}" title="Practicar ahora: ${esc(describir(x.p).titulo)}" aria-label="Practicar ahora: ${esc(describir(x.p).titulo)}">${corto(x)}</button>`).join('')}</div></div>
    ${linea(`<span>Meta: ${meta}, dos rondas seguidas</span><span class="logros" role="img" aria-label="${t.seguidas} de ${SEGUIDAS}">${Array.from({ length: SEGUIDAS }, (_, i) => `<i class="${i < t.seguidas ? 'si' : ''}"></i>`).join('')}</span>${suma}${elegir}`)}`;
}
function medidaTema({ t, valor, estado }) {
  const txt = estado === 'superado' ? '<span class="sello mejor">Superado</span>' : estado === 'logro' ? '<small class="sube">Llegaste a la meta. Falta una ronda más.</small>' : `<small>${t.veces ? 'La meta es ninguna.' : `Partiste en ${conUnidad(t, t.parte)}. La meta es ${conUnidad(t, t.meta)}.`}</small>`;
  return `<section class="del-tema"><h3>${queMide(t)}</h3><b>${conUnidad(t, valor)}</b>${txt}${t.veces ? '' : mini(t.valores, { ref: t.meta, techo: t.tiempo ? undefined : 100 })}</section>`;
}
// En el informe: de dónde partió y dónde quedó cada tema.
export const resumenTemas = (T) => `<div class="hoja"><h2>Lo que trabajaste</h2><ul class="temas">${T.map(({ t, listo }) => `<li><span class="teclas" aria-hidden="true">${teclas(t.p)}</span><span>${esc(describir(t.p).titulo)}</span><span>${t.veces ? conUnidad(t, t.valores.at(-1)) : `De ${conUnidad(t, t.parte)} a <b>${conUnidad(t, t.valores.at(-1))}</b>`}</span><span class="sello ${listo ? 'mejor' : ''}">${listo ? 'Superado' : 'Sigue pendiente'}</span></li>`).join('')}</ul></div>`;

// Al costado mientras practicas: cómo salió la última ronda contra tu promedio. No interrumpe.
// clave: letras de toda la práctica; nota: { t, valor, estado }, cómo salió el tema de esa ronda en Errores.
export function lateral(rs, { clave: k = '', n, antes, esPalabra, nota }) {
  if (!rs.length) return '<h2>Última ronda</h2><p class="nota">Escribe el texto y aquí aparece cómo te fue.</p>';
  const r = rs.at(-1), m = promedio(r.tipo === 'practica' ? [...antes, ...rs.slice(0, -1)] : antes, r, k), ac = 100 * acierto(r, k);
  const contra = (x, p, u, uno, varios) => { if (p === null) return ''; const d = num(x) - num(p); return `<small class="${d > 0 ? 'sube' : ''}">${d ? `${Math.abs(d)} ${Math.abs(d) === 1 ? uno : varios} ${d > 0 ? 'sobre' : 'bajo'} tu promedio` : 'igual que tu promedio'} de ${num(p)}${u}</small>`; };
  const medida = (t, x, p, u, uno, varios, v, o = {}) => `<section><h3>${t}</h3><b>${num(x)}${u}</b>${contra(x, p, u.trim() === '%' ? '%' : '', uno, varios)}${mini(v, { ref: p, n, ...o })}</section>`;
  const errs = repetidos(r).slice(0, 2), pal = rankingPalabras([r], esPalabra).peores.slice(0, 3);
  return `<h2>Ronda ${rs.length}${con(r)}</h2>${nota && nota.valor !== null ? medidaTema(nota) : ''}${medida('Velocidad', r.wpm, m.wpm, ' wpm', 'wpm', 'wpm', rs.map((x) => x.wpm))}${medida(`Aciertos${k ? ` en ${nombre(k)}` : ''}`, ac, m.acierto === null ? null : 100 * m.acierto, '%', 'punto', 'puntos', rs.map((x) => 100 * acierto(x, k)), { techo: 100 })}
    ${errs.length ? `<section><h3>Se te repitió</h3>${fallasChicas(errs)}</section>` : ''}${pal.length ? `<section><h3>Te costaron</h3><p class="costaron">${pal.map(marcada).join(' ')}</p></section>` : ''}`;
}
// Letras que sumó una ronda: explica por qué puede salir peor que la anterior.
const con = (r) => (r.nuevas ? ` <span class="con">con <span class="juntas">${[...r.nuevas].map((l) => tecla(l)).join('')}</span></span>` : '');
const porRonda = (rs, k = '') => (rs?.length > 1 ? `<div class="hoja"><h2>Ronda por ronda</h2>${htmlRondas(k)}${rs.some((r) => r.nuevas) && rs.length < 9 ? `<p class="sumadas">${rs.map((r, i) => (r.nuevas ? `<span>Ronda ${i + 1}${con(r)}</span>` : '')).join('')}</p>` : ''}</div>` : '');

// Curva de un grupo de letras: un punto por práctica. Siempre hacia arriba es mejor: aciertos o velocidad, nunca errores.
export function curva(el, lista, g) {
  const t = porTiempo(g), ev = evolucionGrupo(lista, g.clave).filter((p) => (t ? p.nv >= 3 : true));
  if (ev.length < 2) { el.innerHTML = '<p class="suave">La curva aparece desde la segunda práctica con estas letras.</p>'; return; }
  const v = ev.map((p) => (t ? wpm(p.ms) : 100 * (1 - p.tasa)));
  grafico(el, ev.map((p) => p.t), [{ n: `${t ? 'Velocidad' : 'Aciertos'} en ${nombre(g.clave)}`, c: 'var(--izq)', v, media: ev.length > 5 }],
    { u: t ? ' wpm' : '%', auto: true, techo: t ? undefined : 100, detalle: (i) => `${pct(1 - ev[i].tasa)} de aciertos (${ev[i].op - ev[i].n} de ${ev[i].op})${ev[i].ms ? `\n${num(wpm(ev[i].ms))} wpm` : ''}` });
  el.insertAdjacentHTML('afterbegin', `<p class="suave">${t ? 'Velocidad' : 'Aciertos'} en cada práctica. Más arriba es mejor.</p>`);
}

// Cifras de un bloque, comparadas con la última vez que hiciste lo mismo.
function cifras(r, previo) {
  const que = 'la vez anterior';
  return `<dl class="resumen">${dato('Aciertos', `${Math.floor(100 * r.precision)}%`, previo ? difiere(Math.floor(100 * r.precision) - Math.floor(100 * previo.precision), 'punto', 'puntos', que) : '')}${dato('Velocidad', `${num(r.wpm)} wpm`, previo ? difiere(num(r.wpm) - num(previo.wpm), 'wpm', 'wpm', que) : '')}${r.racha >= 10 ? dato('Mejor racha', `${r.racha} teclas`, 'seguidas sin error') : ''}${r.foco?.n ? dato('Señales vistas', `${r.foco.ok} de ${r.foco.n}`) : ''}</dl>`;
}
const repetidos = (r, vistos = []) => patrones([r], { minimo: 2, tasaMin: 0 }).filter((p) => !['lenta', 'irregular'].includes(p.tipo) && !vistos.some((q) => clave(q) === clave(p))).sort((a, b) => b.n - a.n).slice(0, 3);

// Después de practicar un grupo de letras.
export function informePractica({ r, rs, g, antes, esPalabra }) {
  const k = g.clave, a = medidaGrupo(antes, k), b = medidaGrupo([r], k), t = porTiempo(g), c = t ? cambioTiempo(a, b) : cambioTasa(a, b), n = nombre(k);
  const previo = antes.findLast((x) => x.grupo === k), v = (m) => (t ? `${num(wpm(m.ms))} wpm` : `el ${pct(1 - m.tasa)}`);
  const E = justo(c.estado, r, previo), mas = [...new Set((rs || []).flatMap((x) => [...(x.nuevas || '')]))].map(may);
  const titulo = { dificil: `${n[0].toUpperCase()}${n.slice(1)}, ahora con ${lista(mas.length > 6 ? ['más letras'] : mas)}`, mejor: `Mejoraste con ${n}`, peor: `Esta vez ${n} ${plural(k) ? 'costaron' : 'costó'} más`, igual: `Te mantienes con ${n}`, pocos: `Práctica con ${n}, lista` }[E];
  const sub = c.estado === 'pocos' ? 'Todavía hay pocos datos para comparar.' : t ? `Venías en ${v(a)} y ahora hiciste ${v(b)}.` : `Venías acertando ${v(a)} de las veces y ahora fue ${v(b)}.`;
  const filas = g.items.filter((p) => !p.gen && !['mano', 'irregular'].includes(p.tipo)).slice(0, 3).flatMap((p) => {
    const m = medidaDe([r], p), tm = p.tipo === 'lenta' || p.tipo === 'combo'; if (tm ? !(m.nv >= 3) : !(m.op >= 5)) return [];
    return [tm ? { p, a: wpm(p.ms), b: wpm(m.ms), u: 'wpm', estado: justo(cambioTiempo({ ms: p.ms, nv: p.n }, m).estado, r, previo) } : { p, a: p.tasa, b: m.tasa, u: '%', estado: justo(cambioTasa(p, m).estado, r, previo) }];
  });
  const otros = repetidos(r, filas.map((f) => f.p));
  return {
    html: `<div class="informe"><header><h1>${titulo}</h1><p>${sub}${E === 'dificil' ? ' Estas palabras eran más difíciles, así que no cuenta como retroceso.' : E === 'peor' ? ' Es normal que varíe: lo que cuenta es hacia dónde va la curva.' : ''}</p></header>${cifras(r, previo)}${porRonda(rs, k)}
      <div class="hoja dos">${filas.length ? `<section><h2>Antes y ahora</h2>${antesAhora(filas)}</section>` : ''}<section><h2>Tu progreso con ${n}</h2><div class="graf" data-curva></div></section></div>
      ${otros.length ? `<section><h2>También se te repitió</h2>${fallas(otros)}</section>` : ''}${palabras(rankingPalabras([r], esPalabra))}</div>`,
    montar: (el) => { montarRondas(el, rs || [], k, antes); curva(el.querySelector('[data-curva]'), [...antes, r], g); },
  };
}

// Después de cualquier otro bloque: se compara con las veces anteriores del mismo ejercicio.
export function informeBloque({ r, rs, titulo, mensaje = '', antes, esPalabra, extra = '' }) {
  const mismos = antes.filter((x) => x.tipo === r.tipo), previo = mismos.at(-1), errs = repetidos(r), v = [...mismos, r].slice(-30);
  // en qué letras cambiaste, contra lo que venías haciendo en ejercicios del mismo modo
  const base = antes.filter((x) => x.modo === r.modo), letras = base.length ? cambioLetras(base, [r]) : [];
  return {
    html: `<div class="informe"><header><h1>${titulo}</h1>${mensaje ? `<p>${mensaje}</p>` : ''}</header>${extra}${cifras(r, previo)}${porRonda(rs)}${letras.length ? dosLetras(letras) : ''}
      <div class="${v.length > 1 ? 'hoja dos' : ''}"><section><h2>Lo que más se repitió</h2>${errs.length ? fallas(errs) : '<p>Ningún error se repitió.</p>'}</section>${v.length > 1 ? '<section><h2>Tus aciertos en este ejercicio</h2><div class="graf" data-curva></div></section>' : ''}</div>
      ${palabras(rankingPalabras([r], esPalabra))}</div>`,
    montar: (el) => { montarRondas(el, rs || [], '', antes); const c = el.querySelector('[data-curva]'); if (c) grafico(c, v.map((x) => x.t), [{ n: 'Aciertos', c: 'var(--izq)', v: v.map((x) => 100 * x.precision), media: v.length > 5 }], { u: '%', auto: true, techo: 100, detalle: (i) => `${Math.floor(100 * v[i].precision)}% de aciertos\n${num(v[i].wpm)} wpm` }); },
  };
}

// Lo que avanzaste en Letras ese día.
function conLetras(rs) {
  const v = rs.filter((r) => r.tipo === 'letras'); if (!v.length) return ''; const abre = v.at(-1).abiertas - v[0].abiertas;
  return dato('Rondas de Letras', v.length, abre > 0 ? `abriste ${abre === 1 ? 'una letra' : `${abre} letras`}` : '');
}
// El día completo. todos: historial en orden; dia: "2026-12-28".
export function informeDia({ todos, dia, hoy, tiempo, seguidos = 0, siguiente = null, titulo = '', cierre = '', esPalabra }) {
  const del = todos.filter((r) => hoy(r.t) === dia), previos = todos.filter((r) => hoy(r.t) < dia);
  // El primer día no hay con qué comparar, así que se usa el diagnóstico de ese mismo día.
  const primero = previos.reduce((s, r) => s + r.pos, 0) < 100, antes = primero ? del.filter((r) => r.diag && r.tipo !== 'sueltas') : previos, ahora = primero ? del.filter((r) => !r.diag) : del, contra = primero ? 'tu diagnóstico' : 'los días anteriores';
  const letras = cambioLetras(antes, ahora), mejor = letras.filter((x) => x.estado === 'mejor'), peor = letras.filter((x) => x.estado === 'peor');
  const ac = aciertosDe(ahora), ve = velocidadDe(ahora), cA = cambioDia(todos, dia, hoy, aciertosDe), dA = cA === null ? null : 100 * cA, dV = cambioDia(todos, dia, hoy, velocidadDe), que = 'la última vez';
  const gs = [...new Set(ahora.map((r) => r.grupo).filter(Boolean))].map((k) => { const v = ahora.filter((r) => r.grupo === k), previo = todos.findLast((r) => r.grupo === k && r.t < v[0].t), a = medidaGrupo(todos.filter((r) => r.t < v[0].t), k), b = medidaGrupo([v.at(-1)], k); return { k, a, b, e: justo(cambioTasa(a, b).estado, v.at(-1), previo), t: justo(cambioTiempo(a, b).estado, v.at(-1), previo), veces: v.length }; });
  const h1 = titulo || (mejor.length ? `Mejoraste con ${lista(mejor.slice(0, 3).map((x) => may(x.l)))}` : 'Sesión lista');
  return `<div class="informe"><header><h1>${h1}</h1><p>${mejor.length || peor.length ? `Comparado con ${contra}${primero ? ', que era sin ninguna ayuda. Parte de la mejora viene de ahí' : ''}.` : ahora.length ? `Tus letras están parecidas a ${contra === 'tu diagnóstico' ? contra : 'los días anteriores'}.` : ''} ${cierre}</p></header>
    <dl class="resumen">${dato('Tipeado', `${num(tiempo)} min`)}${ac !== null ? dato('Aciertos', `${num(100 * ac)}%`, dA === null ? '' : difiere(dA, 'punto', 'puntos', que)) : ''}${conLetras(ahora)}${ve !== null ? dato('Velocidad', `${num(ve)} wpm`, dV === null ? '' : difiere(dV, 'wpm', 'wpm', que)) : ''}${dato('Mejor racha', `${Math.max(0, ...ahora.map((r) => r.racha))} teclas`, 'seguidas sin error')}${seguidos > 1 ? dato('Días seguidos', seguidos) : ''}</dl>
    ${ahora.length ? dosLetras(letras) : ''}
    ${gs.length ? `<section><h2>Lo que practicaste</h2><table class="datos"><thead><tr><th>Letras</th><th>Errores</th><th>Velocidad por letra</th></tr></thead><tbody>${gs.map((x) => `<tr><td>${/^(mano|con)-|^tildes$/.test(x.k) ? nombre(x.k) : `<span class="juntas">${x.k.split('+').map((l) => tecla(l)).join('')}</span>`}</td><td>${x.a.op && x.b.op ? `de ${pct(x.a.tasa)} a <b>${pct(x.b.tasa)}</b> ${sello(x.e)}` : 'sin datos'}</td><td>${x.a.ms && x.b.ms ? `de ${num(wpm(x.a.ms))} a <b>${num(wpm(x.b.ms))} wpm</b> ${sello(x.t)}` : 'sin datos'}</td></tr>`).join('')}</tbody></table></section>` : ''}
    ${palabras(rankingPalabras(ahora, esPalabra))}
    ${siguiente ? `<section><h2>Lo próximo: ${siguiente.titulo.replace('Práctica ', '')}</h2>${fallas(siguiente.items.slice(0, 2))}</section>` : ''}</div>`;
}
