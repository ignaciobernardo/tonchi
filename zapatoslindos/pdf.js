// Arma el PDF con el mismo estilo de la página: ranking, sugerencias y, al final, los pares fuera del ranking.
const OLIVA = [85, 107, 47], OLIVA_CLARO = [228, 233, 214], GRIS = [241, 241, 238], APAGADO = [211, 211, 202];
const NEGRO = [0, 0, 0], BLANCO = [255, 255, 255], TEXTO2 = [85, 85, 85];
const FUENTES = 'https://cdn.jsdelivr.net/fontsource/fonts/dm-sans@5.1.0/latin-';

const cargarScript = src => new Promise((ok, mal) => {
  const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); mal(new Error('sin conexión')); };
  document.head.append(s);
});
const base64 = buf => { let t = ''; const b = new Uint8Array(buf); for (let i = 0; i < b.length; i += 8192) t += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(t); };

// Foto remota o local convertida a JPEG cuadrado sobre fondo blanco. Devuelve null si no se puede leer.
async function cuadrado(src, lado = 360) {
  try {
    const r = await fetch(src, { cache: 'no-store', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(15000) });
    if (!r.ok) return null;
    const img = await createImageBitmap(await r.blob());
    const c = document.createElement('canvas'); c.width = c.height = lado;
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, lado, lado);
    const k = Math.min(lado / img.width, lado / img.height), w = img.width * k, h = img.height * k;
    x.filter = /adidas\.com/.test(src) ? 'brightness(1.08)' : 'none';
    x.drawImage(img, (lado - w) / 2, (lado - h) / 2, w, h);
    return c.toDataURL('image/jpeg', .86);
  } catch { return null; }
}

async function crearPDF({ nombre, titulo, general, ranking, excluidos, sugerencias }) {
  if (!window.jspdf) await cargarScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
  const doc = new jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true });
  let fuente = 'DMSans';
  try {
    for (const [peso, estilo] of [['400', 'normal'], ['500', 'bold']]) {      // "bold" es aquí DM Sans Medium
      const r = await fetch(`${FUENTES}${peso}-normal.ttf`); if (!r.ok) throw 0;
      doc.addFileToVFS(`dm${peso}.ttf`, base64(await r.arrayBuffer()));
      doc.addFont(`dm${peso}.ttf`, fuente, estilo);
    }
  } catch { fuente = 'helvetica'; }

  const fotos = new Map(await Promise.all([...ranking, ...excluidos].map(async z => [z.id, await cuadrado(z.s[0])])));
  const M = 16, ANCHO = 210 - M * 2, FIN = 297 - M;
  let y = M;

  // la fuente solo trae caracteres latinos: se quitan emojis y símbolos que saldrían ilegibles
  const limpio = t => String(t || '').replace(/[^\n -~ -ÿ–—‘’“”…€]/g, '').trim();
  const letra = (tam, peso = 'normal', color = NEGRO) => doc.setFont(fuente, peso).setFontSize(tam).setTextColor(...color);
  const lineas = (t, w, tam, peso) => { letra(tam, peso); return limpio(t) ? doc.splitTextToSize(limpio(t), w) : []; };
  const caja = (x, yy, w, h, color, r = 4) => doc.setFillColor(...color).roundedRect(x, yy, w, h, r, r, 'F');
  const espacio = alto => { if (y + alto > FIN) { doc.addPage(); y = M; } };
  const seccion = (t, altoPrimero) => { if (y > M) y += 7; espacio(11 + altoPrimero); letra(16, 'bold'); doc.text(t, M, y + 5); y += 11; };
  const foto = (dato, x, yy, lado, opacidad = 1) => {
    caja(x, yy, lado, lado, BLANCO, 3);
    if (!dato) return;
    doc.setGState(new doc.GState({ opacity: opacidad }));
    doc.addImage(dato, 'JPEG', x + 1, yy + 1, lado - 2, lado - 2);
    doc.setGState(new doc.GState({ opacity: 1 }));
  };
  // pastilla como los botones de la página; devuelve su ancho
  const pastilla = (texto, x, yy, fondo, color, url, aLaDerecha = false) => {
    letra(9, 'bold', color);
    const w = doc.getTextWidth(texto) + 9, x0 = aLaDerecha ? x - w : x;
    caja(x0, yy, w, 7.4, fondo, 3.7);
    doc.text(texto, x0 + 4.5, yy + 4.9);
    if (url) doc.link(x0, yy, w, 7.4, { url });
    return w;
  };
  // las estrellas se dibujan, porque la fuente no trae el símbolo
  const estrellas = (n, x, yy, r = 2) => {
    for (let i = 0; i < 5; i++) {
      const cx = x + r + i * r * 2.35;
      const puntos = Array.from({ length: 10 }, (_, k) => {
        const a = -Math.PI / 2 + k * Math.PI / 5, d = k % 2 ? r * .45 : r;
        return [cx + d * Math.cos(a), yy + d * Math.sin(a)];
      });
      doc.setFillColor(...(i < n ? OLIVA : APAGADO));
      doc.lines(puntos.slice(1).map((p, k) => [p[0] - puntos[k][0], p[1] - puntos[k][1]]), ...puntos[0], [1, 1], 'F', true);
    }
  };

  // ---- encabezado
  const cabeza = lineas(titulo || 'Ranking', ANCHO, 24, 'bold');
  const filasTitulo = cabeza.length ? cabeza : ['Ranking'];
  letra(24, 'bold'); doc.text(filasTitulo, M, y + 8, { lineHeightFactor: 1.15 });
  y += 6 + filasTitulo.length * 9.8;
  const fecha = new Intl.DateTimeFormat('es-CL', { dateStyle: 'long' }).format(new Date());
  letra(9, 'bold');
  const autor = doc.splitTextToSize(`Según ${limpio(nombre) || 'alguien sin nombre'}`, 95)[0];
  let x = M + pastilla(autor, M, y, OLIVA, BLANCO) + 2.5;
  x += pastilla(fecha, x, y, GRIS, NEGRO) + 2.5;
  pastilla(`${ranking.length} ${ranking.length === 1 ? 'par' : 'pares'}`, x, y, GRIS, NEGRO);
  y += 13;

  const comentarios = lineas(general, ANCHO - 12, 10.5);
  if (comentarios.length) {
    const alto = 7 + comentarios.length * 5;
    espacio(alto + 7);
    letra(9.5, 'bold'); doc.text('Comentarios', M, y + 3.5); y += 6;
    caja(M, y, ANCHO, alto, GRIS);
    letra(10.5); doc.text(comentarios, M + 6, y + 7, { lineHeightFactor: 1.35 });
    y += alto + 6;
  }

  // ---- ranking
  if (!ranking.length) { letra(11, 'normal', TEXTO2); doc.text('No quedó ningún par en el ranking.', M, y + 5); y += 10; }
  ranking.forEach((z, i) => {
    const X = M + 47;
    const nota = lineas(z.comentario, ANCHO - 57, 10);
    const altoNota = nota.length ? 4.5 + nota.length * 4.7 : 0;
    const alto = 33 + (altoNota ? altoNota + 2 : 0);
    espacio(alto + 2.5);
    caja(M, y, ANCHO, alto, GRIS);
    letra(15, 'bold', OLIVA); doc.text(String(i + 1), M + 8.5, y + 18.5, { align: 'center' });
    foto(fotos.get(z.id), M + 17, y + 3.5, 26);
    letra(12, 'bold'); doc.text(lineas(z.n, ANCHO - 52, 12, 'bold')[0], X, y + 9);
    letra(9, 'normal', TEXTO2); doc.text(ESTADOS[z.estado], X, y + 14.5);
    if (z.price) {
      letra(11, 'bold'); doc.text(z.price, X, y + 21);
      if (z.old) {
        const x2 = X + doc.getTextWidth(z.price) + 3;
        letra(9, 'normal', TEXTO2); doc.text(z.old, x2, y + 21);
        doc.setDrawColor(...TEXTO2).setLineWidth(.25).line(x2, y + 19.9, x2 + doc.getTextWidth(z.old), y + 19.9);
      }
    }
    estrellas(z.estrellas, X, y + (z.price ? 27 : 22));
    pastilla(z.l[0][0], M + ANCHO - 4, y + 22, OLIVA, BLANCO, z.l[0][1], true);
    if (nota.length) {
      caja(X, y + 32, ANCHO - 51, altoNota, BLANCO, 3);
      letra(10); doc.text(nota, X + 3, y + 37, { lineHeightFactor: 1.33 });
    }
    y += alto + 2.5;
  });

  // ---- sugerencias
  if (sugerencias.length) {
    const tarjetas = [];
    for (const s of sugerencias) {
      const img = s.foto ? await cuadrado(s.foto, 600) : null;
      const x0 = M + (img ? 56 : 6), w = ANCHO - (img ? 62 : 12);
      const nota = lineas(s.nota, w, 10.5);
      const url = s.link ? lineas(s.link, w, 8).slice(0, 3) : [];
      const alto = Math.max(img ? 54 : 0, 8 + nota.length * 5 + (url.length ? 12 + url.length * 4 : 0) + (!nota.length && !url.length ? 6 : 0));
      tarjetas.push({ s, img, x0, nota, url, alto });
    }
    seccion('Recomendaciones', tarjetas[0].alto);
    for (const { s, img, x0, nota, url, alto } of tarjetas) {
      espacio(alto + 2.5);
      caja(M, y, ANCHO, alto, GRIS);
      if (img) foto(img, M + 3, y + 3, 48);
      let t = y + 9;
      if (nota.length) { letra(10.5); doc.text(nota, x0, t, { lineHeightFactor: 1.35 }); t += nota.length * 5 + 1; }
      if (url.length) {
        pastilla('Abrir link', x0, t - 2.5, OLIVA, BLANCO, s.link);
        letra(8, 'normal', TEXTO2); doc.text(url, x0, t + 10);
      } else if (!nota.length) { letra(10, 'normal', TEXTO2); doc.text('Foto sugerida', x0, t); }
      y += alto + 2.5;
    }
  }

  // ---- fuera del ranking (siempre al final)
  if (excluidos.length) {
    seccion('Fuera del ranking', 24);
    for (const z of excluidos) {
      const nota = lineas(z.comentario, ANCHO - 36, 9.5);
      const alto = Math.max(24, 15 + (z.estrellas ? 5 : 0) + nota.length * 4.4);
      espacio(alto + 2.5);
      caja(M, y, ANCHO, alto, GRIS);
      foto(fotos.get(z.id), M + 3, y + 3, 18, .7);
      let t = y + (alto === 24 && !z.estrellas && !nota.length ? 13.5 : 9);
      letra(11, 'bold', TEXTO2); doc.text(lineas(z.n, ANCHO - 36, 11, 'bold')[0], M + 27, t);
      if (z.estrellas) { estrellas(z.estrellas, M + 27, t + 4.5, 1.6); t += 5; }
      if (nota.length) { letra(9.5, 'normal', TEXTO2); doc.text(nota, M + 27, t + 6, { lineHeightFactor: 1.3 }); }
      y += alto + 2.5;
    }
  }
  return doc.output('blob');
}
