// Arranque y rutas. Letras es la principal; Hoy, Errores y Panel van al lado. Las prácticas guiadas esconden las secciones hasta terminar.
import { PASOS, cargar, pasoHoy } from './datos.js';
import { $, enGuiada, guiada, interrumpir, hoja } from './mesa.js';
import { letrasPantalla, erroresPantalla } from './pantallas.js';
import { EN_WEB } from './guardado.js';
import { hoyVista, panelVista, avanceVista, dedosVista } from './hojas.js';
import { alVolver } from './guiada.js';

// [qué mostrar, qué sección queda marcada]
const RUTAS = { letras: [letrasPantalla, 'letras'], hoy: [hoyVista, 'hoy'], errores: [erroresPantalla, 'errores'], panel: [panelVista, 'panel'], avance: [avanceVista, 'panel'], dedos: [dedosVista, 'hoy'] };
const ANTES = { practicar: 'errores' }; // direcciones de la versión anterior que siguen sirviendo

function ruta() {
  if (enGuiada()) { guiada(null); interrumpir(); }
  let h = 'letras', sub; try { [h, sub] = decodeURIComponent(location.hash.slice(1)).split('/'); } catch { /* dirección mal escrita: Letras */ }
  h = ANTES[h] || h; const [ver, seccion] = RUTAS[h] || RUTAS.letras;
  document.querySelectorAll('nav a').forEach((a) => (a.hash === `#${seccion}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  const i = pasoHoy(), lista = i >= PASOS.length; $('ir-hoy').dataset.sesion = lista ? 'lista' : 'pendiente'; $('ir-hoy').title = lista ? 'Tu sesión de hoy está lista' : i ? 'Tu sesión de hoy quedó a medias' : 'Tu sesión de hoy está pendiente';
  document.activeElement?.blur?.(); ver(sub);
}

try { await cargar(); alVolver(ruta); addEventListener('hashchange', ruta); ruta(); } catch (e) {
  hoja(`<div class="pila"><h1>No se pudo cargar tu progreso</h1><p>${EN_WEB ? 'Recarga la página. Si sigue igual, prueba con otro navegador.' : 'Abre la Terminal, entra a la carpeta de Tipeo y ejecuta <kbd>npm start</kbd>. Después recarga esta página.'}</p></div>`); console.error(e);
}
