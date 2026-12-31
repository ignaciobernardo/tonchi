// Una ronda en pantalla: muestra el texto, captura las teclas y devuelve el bloque crudo.
// Es la única pantalla para tipear: la usan Letras, Errores, la sesión, las prácticas del Panel y el diagnóstico.
import { DEDOS, ORDEN_DEDOS, TECLA, comoSeEscribe, llevaTilde } from './teclado.js';
import { seguir } from './seguir.js';

export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const visible = (c) => (c === ' ' ? '␣' : c); // lo que apretaste, en chico sobre la letra roja: la primera tecla, que es la que cuenta como error
const DUDA = 1500;   // ms sin apretar nada antes de decir con qué dedo va
const REMATE = 250;  // si la última letra salió mal, cuánto se espera la tecla que quizás venía pegada, para que no caiga en el texto siguiente
const PAUSA = 3000;  // en los ejercicios por tiempo, el reloj se detiene si no tipeas
export const ESCALA = Number(new URLSearchParams(globalThis.location?.search).get('t')) || 1; // ?t=0.1 acorta los ejercicios para probar

// Dos manos: una barra por dedo, con las letras que le tocan. `sube`: el dedo que se muestra levantado.
export function htmlManos(sube = '') {
  const de = {}; Object.values(TECLA).forEach((k) => { if (/[a-zñ´]/.test(k.c)) (de[k.dedo] ||= []).push(k); });
  const dedo = (d) => `<div class="dedo ${d}${d === sube ? ' va' : ''}" data-d="${d}">${[0, 1, 2].map((y) => `<span>${de[d].filter((k) => k.y === y).map((k) => `<i data-k="${k.c}">${k.c.toUpperCase()}</i>`).join('')}</span>`).join('')}</div>`;
  return `<div class="manos" aria-hidden="true"><div class="mano izq">${ORDEN_DEDOS.slice(0, 4).map(dedo).join('')}</div><div class="mano der">${ORDEN_DEDOS.slice(4).map(dedo).join('')}</div></div>`;
}

const ACENTO = { '´': '\u0301', '¨': '\u0308' };
// Traduce eventos de teclado a caracteres. La tecla de tilde llega como "Dead" y se une a la vocal que sigue.
export function lectorDeTeclas() {
  let pend = null;
  return (e) => {
    if (e.key === 'Dead' || e.key === '´' || e.key === '¨') { pend = e.key === '¨' || e.shiftKey ? '¨' : '´'; return []; }
    if (e.key.length !== 1) return null;
    const p = pend; pend = null;
    if (!p || llevaTilde(e.key)) return [e.key];
    if (/[aeiou]/i.test(e.key)) return [(e.key + ACENTO[p]).normalize('NFC')];
    return e.key === ' ' ? ['´'] : ['´', e.key];
  };
}

// Escucha el teclado hasta que se llame a lo que devuelve.
function escuchar({ entra, tilde, borrar, escape, enter, pista }) {
  const leer = lectorDeTeclas(), fuera = (e) => !e.key || e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName);
  function baja(e) {
    if (fuera(e)) return;
    if (e.key === 'Escape') { e.preventDefault(); escape(); return; }
    if (e.key === 'Backspace') { e.preventDefault(); borrar?.(); return; }
    if (e.key === 'Enter' && enter) { e.preventDefault(); if (!e.repeat) enter(); return; }
    if (e.repeat) { if (e.key.length === 1) e.preventDefault(); return; }
    const cs = leer(e); if (!cs) return;
    e.preventDefault(); if (document.activeElement !== document.body) document.activeElement?.blur();
    if (!cs.length) { tilde?.(); return; }
    if (e.code === 'Semicolon' && e.key === ';') { pista.textContent = 'Tu Mac está en el teclado ABC. Cámbialo a Latinoamericano en la barra de menú.'; return; }
    for (const c of cs) entra(c, e.timeStamp);
  }
  addEventListener('keydown', baja, true); return () => removeEventListener('keydown', baja, true);
}

// Cuadrado azul que aparece cada tanto: si no lo viste, estabas mirando el teclado. Cuenta cuántos viste.
function vigilar(ventana, pista) {
  const foco = { n: 0, ok: 0 }, cuando = (a) => a + (12000 + Math.random() * 8000) * ESCALA; let sen = null, desde = 0, tapada = false, proxima = cuando(0);
  const quitar = () => { sen?.remove(); sen = null; };
  return {
    foco, get tapada() { return tapada; },
    paso(t, activo, quieta) {
      if (tapada) return;
      if (sen && t > desde + 600) sen.style.display = 'none';
      if (sen && t > desde + 2000) { quitar(); tapada = true; ventana.classList.add('tapada'); pista.textContent = 'Se te pasó el cuadrado. Aprieta Enter para seguir.'; return; }
      if (sen || activo < proxima || quieta > 1500) return;
      sen = document.createElement('div'); sen.className = 'senal'; desde = t; sen.style.left = `${10 + Math.random() * 78}vw`; sen.style.top = `${6 + Math.random() * 60}vh`; document.body.append(sen); foco.n++; proxima = cuando(activo);
    },
    visto() { if (sen) { foco.ok++; quitar(); } if (tapada) { tapada = false; ventana.classList.remove('tapada'); pista.textContent = ''; } },
    cerrar() { quitar(); ventana.classList.remove('tapada'); },
  };
}

// Escribe el texto en `caja` y llama a `fin(bloque)` al completarlo. Devuelve { cerrar, reiniciar, cortar }. El cursor sigue aunque te equivoques (seguir.js).
// guia: 'siempre' muestra el dedo que viene; 'duda', solo si te detienes; 'nunca', sin manos.
// seg: termina por tiempo y la barra muestra lo que queda. Con `hasta(bloque)` se alarga mientras falten datos, como máximo hasta `max`.
export function ronda({ caja, manos, pista, barra, txt, modo = 'firme', guia = 'siempre', seg, max, hasta, senales, fin }) {
  const T = txt.join(' '), pos = txt.flatMap((w, wi) => [...w, ' '].map((_, ci) => [wi, ci]));
  caja.innerHTML = txt.map((w, k) => `<span class="pal">${[...w, ...(k < txt.length - 1 ? [' '] : [])].map((c) => `<span${c === ' ' ? ' class="esp"' : ''}>${esc(c)}</span>`).join('')}</span>`).join('<wbr>');
  const letra = [...caja.querySelectorAll('.pal > span')], pal = [...caja.querySelectorAll('.pal')], ojo = senales && vigilar(caja.parentElement, pista);
  let g, t0, ult, activo, tilde = false, duda, remate, abierta = true, aqui = null, enPal = null;
  manos.hidden = guia === 'nunca';

  // El cursor y el dedo no llevan animación: cambian en el mismo cuadro que la tecla. Solo se desliza el cambio de línea.
  function guiar(ver) {
    manos.querySelectorAll('.va').forEach((x) => x.classList.remove('va')); if (!ver || g.lista) return;
    const k = comoSeEscribe(T[g.i]), va = k.tilde && !tilde ? '´' : k.tecla, d = k.tilde && !tilde ? 'dm' : k.dedo;
    if (d) { manos.querySelector(`[data-d="${d}"]`).classList.add('va'); manos.querySelector(`[data-k="${CSS.escape(va)}"]`)?.classList.add('va'); }
  }
  function decir(ver) {
    const k = ver && !g.lista ? comoSeEscribe(T[g.i]) : null;
    pista.textContent = !k ? '' : k.tecla === ' ' ? 'espacio: pulgar' : k.tilde ? `primero la tilde: meñique derecho, después ${k.tecla}: ${DEDOS[k.dedo].nombre}` : `${T[g.i]}: ${DEDOS[k.dedo]?.nombre ?? ''}${k.shift ? ', con Shift' : ''}`;
  }
  const colorear = ([a, b]) => { for (let p = a; p < b; p++) { const s = letra[p], m = g.marca[p]; s.classList.toggle('ok', m === 'ok' && p < g.i); s.classList.toggle('mal', m === 'mal'); if (g.puse[p]) s.dataset.puse = visible(g.puse[p]); else delete s.dataset.puse; } };
  function pintar() {
    aqui?.classList.remove('aqui'); aqui = letra[g.i]; aqui?.classList.add('aqui');
    if (!seg) barra.style.width = `${(100 * g.i) / T.length}%`;
    const w = pos[Math.min(g.i, T.length - 1)][0]; // se ven tres líneas: la que escribes queda al medio
    if (w !== enPal) { enPal = w; const h = pal[0].offsetHeight; caja.style.transform = `translateY(${-Math.max(0, Math.min(pal[w].offsetTop - h, caja.offsetHeight - 3 * h))}px)`; }
    guiar(guia === 'siempre'); clearTimeout(duda); if (guia === 'nunca') { if (!ojo?.tapada) pista.textContent = ''; return; }
    decir(t0 === null && guia === 'siempre'); if (t0 !== null) duda = setTimeout(() => { guiar(true); decir(true); }, DUDA);
  }
  const bloque = (x) => ({ v: 3, id: String(Date.now()), t: Date.now(), modo, ...x, txt: seg || x ? txt.slice(0, pos[Math.min(g.i, T.length - 1)][0] + 1) : txt, tec: g.tec.map((k) => [k.c, k.t, ...pos[k.i]]), ...(ojo ? { foco: ojo.foco } : {}) });
  function terminar() { cerrar(); fin(bloque()); }

  function entra(c, ms) {
    if (!abierta || ojo?.tapada) return;
    const r = g.tecla(c, t0 === null ? 0 : Math.round(ms - t0)); tilde = false; if (!r) return;
    if (t0 === null) t0 = ms; else activo += Math.min(PAUSA, ms - ult); ult = ms;
    colorear(r); clearTimeout(remate); if (g.lista && !g.dudosa) { terminar(); return; }
    if (g.lista) remate = setTimeout(terminar, REMATE);
    pintar();
  }
  function tic() {
    if (t0 === null) return; const t = performance.now(), a = activo + Math.min(PAUSA, t - ult), queda = 1 - a / (seg * ESCALA * 1000);
    barra.style.width = `${Math.max(0, 100 * queda)}%`; ojo?.paso(t, a, t - ult);
    if (queda <= 0 && !ojo?.tapada && (!hasta || a > max * ESCALA * 1000 || hasta(bloque()))) terminar();
  }
  function reiniciar() {
    if (!abierta) return; clearTimeout(remate); g = seguir(T); t0 = null; ult = activo = 0; tilde = false; ojo?.visto();
    letra.forEach((s) => { s.classList.remove('ok', 'mal'); delete s.dataset.puse; }); if (seg) barra.style.width = '100%'; pintar();
  }
  const callar = escuchar({ entra, pista, escape: reiniciar, enter: ojo && (() => ojo.visto()), tilde() { tilde = true; if (guia === 'siempre') guiar(true); }, borrar() { if (g.atras()) { clearTimeout(remate); colorear([g.i, g.i + 1]); pintar(); } } });
  const reloj = seg && setInterval(tic, 100);
  function cerrar() { abierta = false; clearTimeout(duda); clearTimeout(remate); clearInterval(reloj); ojo?.cerrar(); callar(); }
  reiniciar();
  return { cerrar, reiniciar, cortar: () => { const b = bloque({ cortado: true }); cerrar(); return b; } };
}

// Letras sueltas del diagnóstico: una grande a la vez y un intento por letra.
export function sueltas({ caja, manos, pista, barra, txt, fin }) {
  let i, t0, tec; manos.hidden = true; pista.textContent = ''; caja.style.transform = '';
  const pintar = () => { caja.innerHTML = `<div class="suelta">${esc(txt[i])}</div>`; barra.style.width = `${(100 * i) / txt.length}%`; };
  const bloque = (x) => ({ v: 3, id: String(Date.now()), t: Date.now(), modo: 'suelta', ...x, txt: txt.slice(0, i + 1), tec });
  function entra(c, ms) { if (t0 === null) t0 = ms; tec.push([c, Math.round(ms - t0), i, 0]); if (++i < txt.length) { pintar(); return; } i--; cerrar(); fin(bloque()); }
  function reiniciar() { i = 0; t0 = null; tec = []; pintar(); }
  const cerrar = escuchar({ entra, pista, escape: reiniciar }); reiniciar();
  return { cerrar, reiniciar, cortar: () => { cerrar(); return bloque({ cortado: true }); } };
}
