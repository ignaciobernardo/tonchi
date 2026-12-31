// Las secciones para leer: Hoy, Panel, Avance (cada día) y Dedos (revisión en video).
import { D, F, PASOS, avisar, guardarEstado, historial, misPrioridades, hechasHoy, misLetras, minutos, hoy, fecha, la, diasDesde, pasoHoy, letraDeHoy, copia, cargarCopia } from './datos.js';
import { EN_WEB } from './guardado.js';
import { $, hoja } from './mesa.js';
import { sesion, diagnostico, practicar, textoPropio, paraSesion, delDia, htmlPasos } from './guiada.js';
import { velocidadDe, aciertosDe } from './analisis.js';
import { dedoDe } from './practica.js';
import { grafico } from './grafico.js';
import { panel } from './panel.js';
import { esc, htmlManos } from './tecleo.js';
import { num, pct } from './piezas.js';

const DIA = 864e5, al = (id, f) => { const b = $(id); if (b) b.onclick = f; };

export function hoyVista() {
  const i = pasoHoy(), lista = i >= PASOS.length, l = letraDeHoy(), ud = D.E.diagnosticos.at(-1), toca = !ud || diasDesde(ud.t) > 6.5, v = D.E.video, revisa = !v || diasDesde(v.t) > 7;
  const falta = PASOS.slice(i).reduce((a, b) => a + b[1], 0), gs = i > 2 ? [] : paraSesion();
  hoja(`<div class="pila"><h1>${lista ? 'Tu sesión de hoy está lista' : i ? 'Sigue donde quedaste' : `Hoy trabajas ${la(l)}`}</h1>
      <p>${lista ? 'Lo que hagas ahora en Letras o en Errores también cuenta.' : `${i ? `Hoy trabajas ${la(l)}, siempre` : l === '´' ? 'Van siempre' : 'Va siempre'} con el ${dedoDe(l)}.`}</p>
      ${lista ? '' : htmlPasos(i, gs)}
      <div class="botones">${lista ? `<a class="boton" href="#letras">Seguir con Letras</a><a class="enlace" href="#avance/${hoy()}">Ver cómo te fue hoy</a>` : `<button class="fuerte" id="partir">${i ? 'Seguir la sesión' : 'Empezar la sesión'}, ${falta} min</button>`}</div></div>
    <section class="seccion dos">
      <div class="pila"><h2>Diagnóstico semanal</h2><p>${!ud ? 'Mide cómo tipeas mirando y sin mirar. Toma unos 5 minutos y sirve para comparar después.' : toca ? 'Ya pasó una semana desde el último. Toma unos 5 minutos.' : `El último fue el ${fecha(ud.t)}. El próximo toca el ${fecha(ud.t + 7 * DIA)}.`}</p><button id="medir">${ud ? 'Repetir el diagnóstico' : 'Hacer el diagnóstico'}</button></div>
      <div class="pila"><h2>Revisa tus dedos</h2><p>${revisa ? 'Una vez por semana, grábate y marca las letras donde cambias de dedo.' : `La última revisión fue el ${fecha(v.t)}.`}</p><a class="boton suave" href="#dedos">Ver qué dedo va en cada letra</a></div>
    </section>
    <section class="seccion pila"><h2>Practicar con un texto tuyo</h2><p>Pega apuntes o cualquier texto. Se queda en este computador.</p><textarea id="propio" aria-label="Tu texto">${esc(D.E.texto)}</textarea><button id="usar">Practicar este texto</button></section>`);
  al('partir', sesion); al('medir', diagnostico); al('usar', () => textoPropio($('propio').value));
}

export function panelVista() {
  panel(hoja(''), { historial: historial(), prioridades: misPrioridades(), hechas: hechasHoy(), mirando: D.C.filter((r) => r.tipo === 'mirando'), F, hoy, tipeado: minutos(hoy()), estado: D.E, practicar });
}

export function avanceVista(dia) {
  if (dia && D.C.some((r) => hoy(r.t) === dia)) { hoja(`<p class="volver"><a href="#avance">Volver a tus días</a></p><p class="suave">${new Date(`${dia}T12:00`).toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' })}</p>${delDia(dia)}`); return; }
  const H = historial(), dd = [...new Set(H.map((r) => hoy(r.t)))].reverse(), ds = D.E.diagnosticos, fr = {}; D.C.filter((r) => r.tipo === 'frio').forEach((r) => (fr[hoy(r.t)] = r)); const f = Object.values(fr);
  hoja(`<p class="volver"><a href="#panel">Volver al Panel</a></p><div class="pila"><h1>Tu avance</h1><h2>Tus días de práctica</h2><p class="suave">Cada informe muestra qué mejoró, qué costó más y las palabras de ese día.</p>
      ${dd.length ? `<table class="datos"><thead><tr><th>Día</th><th>Tipeado</th><th>Aciertos</th><th>Velocidad</th><th><span class="oculto">Informe</span></th></tr></thead><tbody>${dd.slice(0, 30).map((d) => { const v = H.filter((r) => hoy(r.t) === d), a = aciertosDe(v), w = velocidadDe(v), n = fecha(new Date(`${d}T12:00`)); return `<tr><td>${n}</td><td>${num(minutos(d))} min</td><td>${a === null ? '' : `${num(100 * a)}%`}</td><td>${w === null ? '' : `${num(w)} wpm`}</td><td><a href="#avance/${d}" aria-label="Ver informe del ${n}">Ver informe</a></td></tr>`; }).join('')}</tbody></table>` : '<p>Aparecen aquí desde tu primera ronda.</p>'}</div>
    ${ds.length ? `<section class="seccion pila"><h2>Mirando y sin mirar</h2><p>Palabras por minuto en cada diagnóstico. La meta es que las dos líneas se junten.</p><div id="g1" class="graf"></div>
      <details><summary>Ver en tabla</summary><table><tr><th>Fecha</th><th>Mirando</th><th>Aciertos</th><th>Sin mirar</th><th>Aciertos</th><th>Señales vistas</th></tr>${ds.map((d) => `<tr><td>${fecha(d.t)}</td><td>${num(d.mirando.wpm)} wpm</td><td>${pct(d.mirando.p)}</td><td>${num(d.sinmirar.wpm)} wpm</td><td>${pct(d.sinmirar.p)}</td><td>${d.sinmirar.foco?.n ? `${d.sinmirar.foco.ok} de ${d.sinmirar.foco.n}` : 'sin datos'}</td></tr>`).join('')}</table></details></section>` : ''}
    <section class="seccion pila"><h2>Aciertos en frío</h2><p>Al empezar cada sesión, antes de practicar. Es la medida más honesta de lo que aprendiste.</p>${f.length ? '<div id="g2" class="graf"></div>' : '<p class="suave">Aparece después de tu primera sesión.</p>'}</section>
    <section class="seccion pila"><h2>Tu progreso</h2><p>${EN_WEB ? 'Se guarda solo en este navegador.' : 'Se guarda en este computador.'} Para respaldarlo o seguir en otro lugar, descarga una copia y cárgala allá. Cargar una copia suma lo que falta y no borra nada.</p>
      <div class="botones"><button id="bajar">Descargar una copia</button><button id="subir">Cargar una copia</button><input type="file" id="archivo" accept=".json,application/json" hidden></div></section>`);
  al('bajar', async () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([await copia()], { type: 'application/json' })); a.download = `tipeo-${hoy()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); });
  al('subir', () => $('archivo').click());
  $('archivo').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return; e.target.value = '';
    try { const n = await cargarCopia(await f.text()); avanceVista(); avisar(n ? `Llegaron ${n} ${n === 1 ? 'ronda' : 'rondas'}.` : 'Ya tenías todo lo de esa copia.'); } catch (x) { console.error(x); avisar('Ese archivo no es una copia de Tipeo.'); }
  };
  if (ds.length) grafico($('g1'), ds.map((d) => d.t), [{ n: 'Mirando', c: 'var(--der)', v: ds.map((d) => d.mirando.wpm) }, { n: 'Sin mirar', c: 'var(--izq)', v: ds.map((d) => d.sinmirar.wpm) }], { u: ' wpm', min: 0 });
  if (f.length) grafico($('g2'), f.map((r) => r.t), [{ n: 'Aciertos', c: 'var(--izq)', v: f.map((r) => r.precision * 100) }], { u: '%', min: Math.min(80, Math.floor(Math.min(...f.map((r) => r.precision * 10))) * 10), max: 100, ref: 95, refTexto: 'Meta 95%' });
}

export function dedosVista() {
  const v = D.E.video, toca = !v || diasDesde(v.t) > 7, sel = new Set(v && !toca ? v.letras : []);
  const h = hoja(`<p class="volver"><a href="#hoy">Volver a Hoy</a></p><div class="pila"><h1>Un dedo para cada letra</h1><p>Azul es la mano izquierda y naranjo la derecha. Los índices parten en F y J, que tienen una marca para encontrarlas al tacto. El espacio va con el pulgar.</p></div><div class="seccion">${htmlManos()}</div>
    <section class="seccion pila"><h2>Revisión en video, una vez por semana</h2><p>Graba tus manos desde arriba con el celular, 30 segundos, mientras practicas. Mira el video y marca las letras donde cambiaste de dedo: van a aparecer más seguido.</p><p class="suave">${v ? `Última revisión: ${fecha(v.t)}.${toca ? ' Ya toca otra.' : ''}` : 'Todavía no haces ninguna.'}</p>
    <div class="chips" role="group" aria-label="Letras donde cambiaste de dedo">${[...misLetras()].filter((c) => c !== '´').map((c) => `<button type="button" aria-pressed="${sel.has(c)}" data-c="${c}">${c.toUpperCase()}</button>`).join('')}</div><button class="fuerte" id="revisado">Guardar revisión</button></section>`);
  h.querySelectorAll('[data-c]').forEach((b) => (b.onclick = () => { const c = b.dataset.c; sel.has(c) ? sel.delete(c) : sel.add(c); b.setAttribute('aria-pressed', sel.has(c)); }));
  al('revisado', async () => { D.E.video = { t: Date.now(), letras: [...sel] }; await guardarEstado(); dedosVista(); avisar('Revisión guardada.'); });
}
