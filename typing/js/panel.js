// Panel: qué practicar primero y cómo va cada letra.
import { FILAS, DEDOS, TECLA } from './teclado.js';
import { describir, letras, combinaciones, resumir, sustituciones, grupoDe, velocidadDe, aciertosDe, cambioDia, wpm } from './analisis.js';
import { grafico } from './grafico.js';
import { esc } from './tecleo.js';
import { num, pct, may, tecla, fallas } from './piezas.js';
import { curva } from './informe.js';

const signo = (x, u, us = u) => (Math.abs(x) < 0.5 ? 'igual que' : `${x > 0 ? 'subió' : 'bajó'} ${num(Math.abs(x))} ${num(Math.abs(x)) === 1 ? u : us} desde`);
const rapidez = (x) => (Math.abs(x) < 1 ? 'sin cambio' : `${num(Math.abs(x))} wpm más ${x > 0 ? 'rápida' : 'lenta'}`);
// Segundos perdidos cada 100 palabras, llevados a la velocidad que ganarías sin ese problema.
const costo = (seg, v) => { const T = 6000 / v, q = (v * seg) / Math.max(T / 2, T - seg); return q < 0.1 ? 'Te quita menos de 0,1 wpm' : `Te quita cerca de ${q.toFixed(1).replace('.', ',')} wpm`; };

// La selección vive en la dirección: #panel/letra/errores
function leerRuta() { const [, l, m] = decodeURIComponent(location.hash).split('/'); return { letra: TECLA[l] ? l : null, modo: m === 'errores' ? 'errores' : 'velocidad' }; }
const irA = (l, m) => history.replaceState(null, '', `#panel/${l}${m === 'errores' ? '/errores' : ''}`);

export function panel(app, ctx) {
  const H = ctx.historial, R = resumir(H);
  if (R.pos < 100) { app.innerHTML = '<div class="pila"><h1>Tu panel</h1><p>Aquí vas a ver el tiempo y los errores de cada letra, y qué te conviene practicar primero. Se llena con todo lo que tipeas.</p><a href="#letras">Ir a Letras</a><a href="#avance">Cargar mi progreso de otro lugar</a></div>'; return; }
  const G = ctx.prioridades, hechas = ctx.hechas, M = ctx.mirando, L = letras(H, M), meta = 12000 / ctx.estado.meta; // ms por letra a tu meta, la misma de Letras
  const sel = leerRuta(); let { modo } = sel, letra = sel.letra || G[0]?.items[0].e[0] || 'e'; if (!L[letra]) letra = 'e';

  app.innerHTML = `<div class="titular"><h1>Tu panel</h1><a href="#avance">Ver tu avance día a día</a></div>${resumen(H, ctx)}
    <section class="seccion"><h2>Practica en este orden</h2><p class="suave">Primero va lo que más velocidad te quita, sumando errores, lentitud y qué tan usada es la letra. El orden cambia con cada práctica.</p>${lista(G, hechas, ritmo(H))}</section>
    <section class="seccion" id="letras"><div class="titular"><h2>Tus letras</h2><div class="opciones" role="group" aria-label="Qué mostrar en el teclado"><button data-m="velocidad">Velocidad</button><button data-m="errores">Errores</button></div></div>
      <p class="suave" id="ley"></p><div class="escala"><span>Débil</span><i aria-hidden="true"></i><span>Fuerte</span><span class="nada">Sin datos</span></div><div id="mapa"></div><div id="detalle"></div></section>
    ${combos(H, ctx.F)}
    <section class="seccion"><details><summary>Ver todas las letras en una tabla</summary>${tabla(L)}</details></section>`;

  const $ = (s) => app.querySelector(s);
  function pintar() {
    app.querySelectorAll('[data-m]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.m === modo));
    $('#ley').textContent = modo === 'velocidad' ? `Velocidad de cada letra en wpm, palabras por minuto. Tu meta es ${num(wpm(meta))}. Elige una letra para ver cómo ha cambiado.` : 'Porcentaje de veces que fallas cada letra. Desde 15% se ve completamente roja. Elige una letra para ver cómo ha cambiado.';
    $('#mapa').innerHTML = mapa(L, modo, meta, letra);
    app.querySelectorAll('[data-l]').forEach((b) => (b.onclick = () => { letra = b.dataset.l; irA(letra, modo); pintar(); app.querySelector(`[data-l="${letra}"]`).focus({ preventScroll: true }); }));
    detalle($('#detalle'), letra, L[letra], G, modo, meta, ctx);
  }
  app.querySelectorAll('[data-m]').forEach((b) => (b.onclick = () => { modo = b.dataset.m; irA(letra, modo); pintar(); }));
  app.querySelectorAll('[data-g]').forEach((b) => (b.onclick = () => ctx.practicar(G[b.dataset.g])));
  app.querySelectorAll('[data-b]').forEach((b) => (b.onclick = () => ctx.practicar(grupoCombo(b.dataset.b, +b.dataset.ms, R.medianaGlobal))));
  app.querySelectorAll('[data-d]').forEach((d) => (d.ontoggle = () => { if (d.open) curva(d.querySelector('.graf'), H, G[d.dataset.d]); }));
  pintar();
}

function resumen(H, ctx) {
  const dia = ctx.hoy(H.at(-1).t), del = H.filter((r) => ctx.hoy(r.t) === dia), va = (f) => cambioDia(H, dia, ctx.hoy, f), ac = aciertosDe(del), cA = va(aciertosDe);
  const v = velocidadDe(del), dv = va(velocidadDe), a = ac === null ? null : 100 * ac, da = cA === null ? null : 100 * cA, m = ctx.estado.meta;
  const dato = (t, b, c) => `<div><dt>${t}</dt><dd>${b}</dd>${c ? `<dd class="suave">${c}</dd>` : ''}</div>`;
  return `<dl class="resumen">${v ? dato('Velocidad', `${num(v)} wpm`, dv === null ? '' : `${signo(dv, 'wpm')} la última vez`) : ''}${dato('Tu meta', `${m} wpm`, v ? (num(v) < m ? `te faltan ${m - num(v)} wpm` : 'ya la alcanzaste') : '')}${a ? dato('Aciertos', `${num(a)}%`, da === null ? '' : `${signo(da, 'punto', 'puntos')} la última vez`) : ''}${dato('Tipeado hoy', `${num(ctx.tipeado)} min`)}</dl>`;
}

// Tu velocidad en las últimas prácticas.
const ritmo = (H) => { const v = H.filter((r) => r.tipo !== 'sueltas').slice(-12), ms = v.reduce((s, r) => s + r.ms, 0); return ms ? v.reduce((s, r) => s + r.ok, 0) / 5 / (ms / 60000) : 30; };
function fila(g, i, hechas, vel) {
  const D = g.items.map(describir), claro = g.items.some((p) => p.claro);
  return `<li class="${i ? '' : 'primera'}"><span class="orden" aria-hidden="true">${i + 1}</span><div class="cuerpo"><h3>${esc(g.titulo)}</h3>
    ${fallas(g.items.slice(0, 3))}
    <p class="suave">${costo(g.costo, vel)}.${claro ? '' : ' Faltan datos para confirmarlo.'}${hechas.has(g.clave) ? ' <strong>Ya la practicaste hoy.</strong>' : ''}</p>
    <details data-d="${i}"><summary>Ver tu progreso y por qué pasa</summary><div class="graf"></div><div class="pila chica">${D.slice(0, 3).filter((d, k) => !D.slice(0, k).some((o) => o.practica === d.practica)).map((d) => `<p>${esc(d.porque)} ${esc(d.extra.join(' '))} ${esc(d.practica)}</p>`).join('')}</div></details></div>
    <button class="${i ? '' : 'fuerte'}" data-g="${i}" aria-label="Practicar ${esc(g.titulo.replace('Práctica ', ''))}, 3 minutos">Practicar, 3 min</button></li>`;
}
function lista(G, hechas, vel) {
  if (!G.length) return '<p>Todavía no hay problemas que se repitan. Haz una sesión y vuelve.</p>';
  const f = G.map((g, i) => fila(g, i, hechas, vel)), ver = 4;
  return `<ol class="prioridades">${f.slice(0, ver).join('')}</ol>${f.length > ver ? `<details class="resto"><summary>Ver ${f.length - ver === 1 ? 'la otra práctica' : `las otras ${f.length - ver} prácticas`}</summary><ol class="prioridades">${f.slice(ver).join('')}</ol></details>` : ''}`;
}

// 0 es débil (rojo), 0,5 intermedio (amarillo) y 1 fuerte (verde).
// Velocidad: verde desde el 90% de tu meta, rojo bajo el 35%. Errores: verde sin errores, rojo desde 15%.
const nivel = (v, modo, meta) => Math.max(0, Math.min(1, modo === 'velocidad' ? (meta / v - 0.35) / 0.55 : 1 - v / 0.15));
const color = (k) => (k < 0.5 ? `color-mix(in oklab, var(--medio) ${num(k * 200)}%, var(--debil))` : `color-mix(in oklab, var(--fuerte) ${num(k * 200 - 100)}%, var(--medio))`);
function mapa(L, modo, meta, sel) {
  return `<div class="mapa">${FILAS.map((f, y) => `<div class="fila" style="--x:${f.x}">${f.teclas.filter((c) => L[c]).map((c) => {
    const x = L[c], v = modo === 'velocidad' ? x.ms : x.op >= 5 ? x.tasa : null;
    const t = v === null ? '' : modo === 'velocidad' ? num(wpm(v)) : pct(v);
    return `<button class="tecla ${t === '' ? 'sin' : ''}" data-l="${c}" aria-pressed="${c === sel}" aria-label="${may(c)}, ${t === '' ? 'faltan datos' : modo === 'velocidad' ? `${t} palabras por minuto` : `${t} de errores`}" ${v === null ? '' : `style="background:${color(nivel(v, modo, meta))}"`}><b>${may(c)}</b><small>${t || '–'}</small></button>`;
  }).join('')}</div>`).join('')}</div>`;
}

function detalle(el, l, x, G, modo, meta, ctx) {
  const d = DEDOS[TECLA[l].dedo].nombre, H = ctx.historial, M = may(l), items = G.flatMap((g) => g.items.filter((p) => p.tipo !== 'mano' && (p.e + p.p).includes(l)));
  const sus = sustituciones(H, l).slice(0, 6), com = combinaciones(H, ctx.F, 5, l).sort((a, b) => b.demas - a.demas), med = resumir(H).medianaGlobal;
  // lo que no está ya en las dos listas: letras saltadas, repetidas, cruzadas, y cuando esta letra sale en vez de otra
  const otras = items.filter((p) => p.tipo !== 'combo' && p.tipo !== 'dispersa' && !(p.e === l && sus.some((s) => s.p === p.p))).slice(0, 3);
  const dePar = (k, crear) => G.find((g) => g.clave === k) || crear();
  const g = { clave: l, letras: [l], titulo: `Práctica ${M}`, items: items.length ? items : [{ tipo: 'lenta', e: l, p: '', gen: `Palabras con ${M}, siempre con el ${d}.` }] };
  const dato = (t, b, c = '') => `<div><dt>${t}</dt><dd>${b}</dd>${c ? `<dd class="suave">${c}</dd>` : ''}</div>`;
  const vel = modo === 'velocidad', ev = vel ? x.ev : x.ev.filter((p) => p.op), maxS = Math.max(0.1, ...sus.map((s) => s.tasa)), maxC = Math.max(1, ...com.map((c) => c.demas));
  const fila = (n, attr, cap, k, val, sub, aria, si, c = '') => `<li><${si ? `button ${attr} aria-label="${esc(aria)}"` : 'div'} class="puesto"><span class="lugar">${n}</span><span class="teclas">${cap}</span><span class="barra ${c}"><i style="width:${num(Math.max(0.03, k) * 100)}%"></i></span><span class="valor"><b>${val}</b><small>${sub}</small></span>${si ? '<span class="ir">Practicar</span>' : ''}</${si ? 'button' : 'div'}></li>`;
  el.innerHTML = `<div class="ficha"><div class="titular"><h3><span class="gran">${M}</span> ${d}</h3><button id="pl">Practicar ${M}, 3 min</button></div>
    <dl class="resumen chico">${x.ms ? dato('Ahora', `${num(wpm(x.ms))} wpm`) + (x.mejor ? dato('Tu mejor marca', `${num(wpm(x.mejor))} wpm`) : '') : dato('Velocidad', 'Faltan datos')}${x.mirando ? dato('Mirando', `${num(wpm(x.mirando))} wpm`) : ''}${x.op ? dato('Errores', pct(x.tasa), `${x.mal} de ${x.op}`) : ''}${x.cambio !== null ? dato('Desde que partiste', rapidez(x.cambio)) : ''}</dl>
    <div class="dos"><section><h4>En vez de ${M} aprietas</h4>${sus.length ? `<ol class="puestos">${sus.map((s, i) => fila(i + 1, `data-s="${i}"`, tecla(s.p, 'mal'), s.tasa / maxS, pct(s.tasa), `${s.n} de ${s.op}`, `Practicar ${M} y ${may(s.p)}: la cambias ${pct(s.tasa)} de las veces`, s.practica)).join('')}</ol>` : `<p class="suave">${x.op ? `No la cambias por ninguna otra letra.` : 'Todavía no hay datos de esta letra.'}</p>`}</section>
    <section><h4>Combinaciones con ${M} que te frenan</h4>${com.length ? `<ol class="puestos">${com.map((c, i) => fila(i + 1, `data-c="${i}"`, `<span class="juntas">${tecla(c.b[0], 'lenta')}${tecla(c.b[1], 'lenta')}</span>`, c.demas / maxC, `−${num(wpm(med) - wpm(c.ms))} wpm`, `sale a ${num(wpm(c.ms))}`, `Practicar la combinación ${c.b}: te sale ${num(wpm(med) - wpm(c.ms))} palabras por minuto más lenta`, true, 'lenta')).join('')}</ol>` : `<p class="suave">Ninguna por ahora.</p>`}</section></div>
    ${otras.length ? `<h4>También te pasa</h4>${fallas(otras)}` : ''}
    <h4>${vel ? `Tu velocidad con ${M}` : `Tus aciertos con ${M}`}</h4>${ev.length >= 2 ? `<div class="graf" id="gl"></div><p class="suave">Más arriba es mejor.${ev.length < 4 ? ' Con más prácticas se va a ver mejor la tendencia.' : ' Cada punto es una práctica y la línea muestra la tendencia.'}</p>` : `<p class="suave">La evolución aparece cuando tengas dos prácticas con al menos 3 aciertos seguidos en ${M}.</p>`}</div>`;
  el.querySelector('#pl').onclick = () => ctx.practicar(g);
  el.querySelectorAll('[data-s]').forEach((b) => (b.onclick = () => { const s = sus[b.dataset.s], n = grupoDe(s); ctx.practicar(dePar(n.clave, () => n)); }));
  el.querySelectorAll('[data-c]').forEach((b) => (b.onclick = () => { const c = com[b.dataset.c]; ctx.practicar(grupoCombo(c.b, c.ms, med)); }));
  if (ev.length < 2) return;
  const cuenta = (i) => `${num(wpm(ev[i].ms))} wpm\nErrores: ${ev[i].mal} de ${ev[i].op}`;
  if (vel) { const v = ev.map((p) => wpm(p.ms)); grafico(el.querySelector('#gl'), ev.map((p) => p.t), [{ n: `Velocidad de ${M}`, c: 'var(--izq)', v, media: ev.length > 3 }], { u: ' wpm', min: 0, ref: wpm(meta), refTexto: `Meta ${num(wpm(meta))}`, detalle: cuenta }); }
  else grafico(el.querySelector('#gl'), ev.map((p) => p.t), [{ n: `Aciertos en ${M}`, c: 'var(--izq)', v: ev.map((p) => 100 * (1 - p.mal / p.op)), media: ev.length > 3 }], { u: '%', auto: true, techo: 100, detalle: cuenta });
}

const grupoCombo = (b, ms, med) => ({ clave: [...b].sort().join('+'), letras: [...b], titulo: `Práctica ${may(b[0])}, ${may(b[1])}`, items: [{ tipo: 'combo', e: b, p: '', n: 0, op: 1, tasa: 0, ms, normal: med }] });
function combos(H, F) {
  const c = combinaciones(H, F); if (!c.length) return '';
  return `<section class="seccion"><h2>Combinaciones que te frenan</h2><p class="suave">A veces lo lento no es la letra, sino pasar de una a otra.</p><table class="datos"><thead><tr><th>Combinación</th><th>Velocidad</th><th>Contra tu ritmo</th><th><span class="oculto">Acción</span></th></tr></thead><tbody>${c.map((x) => `<tr><td class="mono">${x.b}</td><td>${num(wpm(x.ms))} wpm</td><td>−${num(wpm(x.ms - x.demas) - wpm(x.ms))} wpm</td><td><button class="chico" data-b="${x.b}" data-ms="${x.ms}" aria-label="Practicar ${x.b}, 3 minutos">Practicar</button></td></tr>`).join('')}</tbody></table></section>`;
}
function tabla(L) {
  const f = Object.entries(L).filter(([, x]) => x.op).sort((a, b) => (b[1].ms || 0) - (a[1].ms || 0));
  return `<table class="datos"><thead><tr><th>Letra</th><th>Velocidad</th><th>Errores</th><th>Cambio</th></tr></thead><tbody>${f.map(([l, x]) => `<tr><td class="mono">${may(l)}</td><td>${x.ms ? `${num(wpm(x.ms))} wpm` : 'faltan datos'}</td><td>${pct(x.tasa)}, ${x.mal} de ${x.op}</td><td>${x.cambio === null ? '' : rapidez(x.cambio)}</td></tr>`).join('')}</tbody></table>`;
}
