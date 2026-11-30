// Sugerencias de otras zapatillas y envío del ranking por correo.
const CLAVE_SUG = 'zapatos.sugerencias';
const DESTINO = ['trinidadmattasch', 'gmail.com'].join('@');      // FormSubmit reenvía a este correo
const form = $('#form-sug'), previa = Object.assign(new Image(160, 160), { id: 'previa', alt: 'Foto elegida', hidden: true }), error = $('#error-sug'), envio = $('#envio');
$('.soltar').append(previa);                                       // la vista previa solo muestra algo al elegir una foto
let sugerencias = [], fotoElegida = '';
try { const g = JSON.parse(localStorage.getItem(CLAVE_SUG)); if (Array.isArray(g)) sugerencias = g; } catch {}
const escapar = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const esWeb = u => { try { return ['http:', 'https:'].includes(new URL(u).protocol); } catch { return false; } };

function pintarSugerencias() {
  $('#sugeridas').innerHTML = sugerencias.map((s, i) => `<li>
    ${s.foto?.startsWith('data:image/') ? `<img src="${escapar(s.foto)}" width="72" height="72" alt="Zapatilla sugerida">` : '<span class="sin-foto"></span>'}
    <div>${esWeb(s.link) ? `<a href="${escapar(s.link)}" target="_blank" rel="noopener noreferrer">${escapar(s.link)}</a>` : '<b>Foto sugerida</b>'}${s.nota ? `<p>${escapar(s.nota)}</p>` : ''}</div>
    <button class="pill" data-quitar="${i}" aria-label="Quitar sugerencia ${i + 1}">Quitar</button></li>`).join('');
  $('#abrir-sug').hidden = !form.hidden || sugerencias.length >= 6;
}
function guardarSugerencias() {
  try { localStorage.setItem(CLAVE_SUG, JSON.stringify(sugerencias)); }
  catch { error.textContent = 'No queda espacio para guardar las fotos; se perderán si cierras la página.'; }
}
function mostrarForm(si) {
  form.hidden = !si; $('#abrir-sug').setAttribute('aria-expanded', si);
  if (!si) { form.reset(); fotoElegida = ''; previa.hidden = true; $('#soltar-texto').hidden = false; error.textContent = ''; }
  pintarSugerencias();
  (si ? form.link : $('#abrir-sug')).focus?.();
}
async function usarFoto(archivo) {
  error.textContent = '';
  if (!archivo?.type.startsWith('image/')) return void (error.textContent = 'Ese archivo no es una imagen. Elige una foto JPG o PNG.');
  try {
    const img = await createImageBitmap(archivo), k = Math.min(1, 800 / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k;
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
    fotoElegida = c.toDataURL('image/jpeg', .82);
    previa.src = fotoElegida; previa.hidden = false; $('#soltar-texto').hidden = true;
  } catch { error.textContent = 'No pude leer esa foto. Prueba guardándola como JPG o PNG.'; }
}

$('#abrir-sug').addEventListener('click', () => mostrarForm(true));
$('#cancelar-sug').addEventListener('click', () => mostrarForm(false));
form.foto.addEventListener('change', () => form.foto.files[0] && usarFoto(form.foto.files[0]));
const zona = $('.soltar');
['dragenter', 'dragover'].forEach(t => zona.addEventListener(t, e => { e.preventDefault(); zona.classList.add('encima'); }));
zona.addEventListener('dragleave', e => { if (!zona.contains(e.relatedTarget)) zona.classList.remove('encima'); });
zona.addEventListener('drop', e => {
  e.preventDefault(); zona.classList.remove('encima');
  const archivo = e.dataTransfer.files[0], url = e.dataTransfer.getData('text/uri-list');
  if (archivo) usarFoto(archivo); else if (esWeb(url)) form.link.value = url;   // arrastrada desde otra web
});
// soltar un archivo fuera de la zona no debe sacar a la persona de la página
['dragover', 'drop'].forEach(t => addEventListener(t, e => e.preventDefault()));
form.addEventListener('submit', e => {
  e.preventDefault();
  let link = form.link.value.trim();
  if (link && !/^[a-z]+:/i.test(link)) link = 'https://' + link;
  if (link && !(esWeb(link) && new URL(link).hostname.includes('.'))) { error.textContent = 'Revisa el link: debe ser una dirección web, como https://tienda.cl.'; return form.link.focus(); }
  if (!link && !fotoElegida) { error.textContent = 'Agrega un link o una foto.'; return form.link.focus(); }
  sugerencias.push({ link, foto: fotoElegida, nota: form.nota.value.trim() });
  error.textContent = ''; mostrarForm(false); guardarSugerencias();
});
$('#sugeridas').addEventListener('click', e => {
  const b = e.target.closest('[data-quitar]'); if (!b) return;
  sugerencias.splice(Number(b.dataset.quitar), 1); guardarSugerencias(); pintarSugerencias();
});

// ---------- Envío: primero se arma el PDF; el segundo click lo manda (así el navegador no bloquea la pestaña nueva).
let pdf = null, url = '', intento = 0;
const estado = $('#estado-envio'), mandar = $('#mandar'), bajar = $('#bajar');
const publicada = /^https?:$/.test(location.protocol) && !['localhost', '127.0.0.1'].includes(location.hostname);
function reiniciar() {
  intento++; pdf = null; URL.revokeObjectURL(url); bajar.hidden = true;
  mandar.textContent = 'Preparar PDF'; mandar.disabled = false; estado.textContent = '';
}
const conNota = id => ({ ...porId.get(id), comentario: (textos.notas[id] || '').trim(), estrellas: valorEstrellas(id) });
const datos = () => ({
  nombre: $('#nombre').value.trim(),
  titulo: textos.titulo.trim(),
  general: textos.general.trim(),
  ranking: activos().map(conNota),
  excluidos: orden.filter(id => fuera.has(id)).map(conNota),
  sugerencias
});
$('#nombre').value = textos.autor;
document.querySelectorAll('[data-enviar]').forEach(b => b.addEventListener('click', () => {
  reiniciar();
  const d = datos(), n = (k, uno, varios) => `${k} ${k === 1 ? uno : varios}`;
  $('#resumen').textContent = `Se enviará un PDF con tu ranking completo (${n(d.ranking.length, 'par', 'pares')}), ${n(d.sugerencias.length, 'sugerencia', 'sugerencias')} y ${n(d.excluidos.length, 'excluido', 'excluidos')}. Llega por correo a través de FormSubmit.`;
  envio.showModal(); $('#nombre').focus();
}));
$('#cerrar-envio').addEventListener('click', () => envio.close());
$('#nombre').addEventListener('input', () => { textos.autor = $('#nombre').value; guardarTextos(); if (pdf || mandar.disabled) reiniciar(); });
mandar.addEventListener('click', async () => {
  if (pdf) return despachar();
  const yo = ++intento;
  mandar.disabled = true; estado.textContent = 'Preparando el PDF…';
  try {
    const nuevo = await crearPDF(datos());
    if (yo !== intento) return;
    pdf = nuevo; url = URL.createObjectURL(pdf);
    Object.assign(bajar, { href: url, target: '_blank', hidden: false });
    mandar.textContent = 'Enviar a Tonchi'; mandar.disabled = false;
    estado.textContent = publicada ? 'PDF listo.' : 'PDF listo. El envío funciona solo en la página publicada; aquí puedes verlo.';
    if (!publicada) mandar.disabled = true;
  } catch {
    if (yo !== intento) return;
    mandar.disabled = false; estado.textContent = 'No se pudo armar el PDF. Revisa tu conexión y vuelve a intentar.';
  }
});
function despachar() {
  const nombre = $('#nombre').value.trim() || 'Sin nombre';
  const f = Object.assign(document.createElement('form'), { action: `https://formsubmit.co/${DESTINO}`, method: 'POST', enctype: 'multipart/form-data', target: '_blank', hidden: true });
  const campos = { _subject: `${textos.titulo.trim() || 'Ranking de zapatos'} · de ${nombre}`, _template: 'table', nombre, mensaje: 'Te mando mi ranking de zapatos en el PDF adjunto.' };
  for (const [name, value] of Object.entries(campos)) f.append(Object.assign(document.createElement('input'), { type: 'hidden', name, value }));
  const adjunto = Object.assign(document.createElement('input'), { type: 'file', name: 'attachment' });
  const caja = new DataTransfer(); caja.items.add(new File([pdf], 'ranking-zapatos.pdf', { type: 'application/pdf' }));
  adjunto.files = caja.files; f.append(adjunto); document.body.append(f); f.submit(); f.remove();
  estado.textContent = 'Se abrió una pestaña de FormSubmit. Completa la verificación ahí para terminar el envío.';
}
pintarSugerencias();
