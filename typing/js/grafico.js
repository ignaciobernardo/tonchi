// Gráfico de líneas en SVG con globo al pasar el mouse.
const num = (x) => Math.round(x);
// series: [{ n, c, v, media }]. Con `media`, los puntos quedan sueltos y la línea muestra la tendencia.
// `auto` ajusta el eje a los datos, en pasos redondos y sin acercar tanto que una variación mínima parezca enorme; `techo` fija el máximo.
// `rondas`: cuántas columnas dejar en el eje, aunque falten puntos.
export function grafico(el, ts, series, { u, min = 0, max, ref, refTexto, detalle, auto, techo, rondas, alto } = {}) {
  const W = Math.max(300, Math.min(760, el.clientWidth || 760)), chico = W < 560, H = alto || (chico ? 230 : 270), iz = 40, de = chico ? 108 : 124, ar = 16, ab = 34, n = rondas || ts.length, todos = [...series.flatMap((s) => s.v), ...(ref ? [ref] : [])];
  if (auto) { const a = Math.min(...todos), b = Math.max(...todos), base = (p) => (techo ? techo - 4 * p : Math.max(0, Math.floor((a - p / 2) / p) * p)), paso = [5, 10, 15, 20, 25, 50, 100, 200, 500].find((p) => (techo ? base(p) <= a : base(p) + 4 * p >= b)); min = base(paso); max = min + 4 * paso; }
  const tope = max ?? Math.max(min + 20, Math.ceil((Math.max(...todos) + 2) / 20) * 20);
  const x = (i) => iz + (n > 1 ? (i / (n - 1)) * (W - iz - de) : (W - iz - de) / 2), y = (v) => ar + (1 - (v - min) / (tope - min)) * (H - ar - ab);
  const ejes = [0, 1, 2, 3, 4].map((k) => min + (k * (tope - min)) / 4), media = (v) => v.map((_, i) => { const w = v.slice(Math.max(0, i - 2), i + 3); return w.reduce((a, b) => a + b, 0) / w.length; });
  const fin = series.map((s) => y(s.v.at(-1)));
  if (fin.length === 2 && Math.abs(fin[0] - fin[1]) < 18) { const a = fin[0] <= fin[1] ? 0 : 1, m = (fin[0] + fin[1]) / 2; fin[a] = m - 9; fin[1 - a] = m + 9; }
  // una etiqueta por día; si todo es de un día, la hora
  const unDia = new Set(ts.map((t) => new Date(t).toDateString())).size === 1, txt = (t) => new Date(t).toLocaleString('es-CL', unDia ? { hour: '2-digit', minute: '2-digit', hour12: false } : { day: 'numeric', month: 'short' });
  let previa = '', px = -99; const marcas = rondas ? Array.from({ length: n }, (_, i) => { const w = (W - iz - de) / Math.max(1, n - 1), cada = Math.ceil(24 / w); return i % cada ? '' : `<text x="${x(i)}" y="${H - 10}" text-anchor="middle" fill="var(--suave)">${w < 56 ? '' : 'Ronda '}${i + 1}</text>`; }).join('') : ts.map((t, i) => { const s = txt(t); if (s === previa || x(i) - px < 64) return ''; previa = s; px = x(i); return `<text x="${x(i)}" y="${H - 10}" text-anchor="middle" fill="var(--suave)">${s}</text>`; }).join('');
  const yr = ref ? y(ref) + 4 + (Math.abs(y(ref) - fin[0]) < 18 && series[0].v.length === n ? (fin[0] > y(ref) ? -10 : 14) : 0) : 0;
  el.innerHTML = `${series.length > 1 ? `<div class="leyenda">${series.map((s) => `<span class="izqd"><i class="punto" style="background:${s.c}"></i>${s.n}</span>`).join('')}</div>` : ''}<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${series.map((s) => `${s.n}: último valor ${num(s.v.at(-1))}${u}`).join('. ')}">
    ${ejes.map((v) => `<line x1="${iz}" x2="${W - de}" y1="${y(v)}" y2="${y(v)}" stroke="var(--linea)"/><text x="${iz - 8}" y="${y(v) + 4}" text-anchor="end" fill="var(--suave)">${num(v)}</text>`).join('')}${marcas}
    ${ref ? `<line x1="${iz}" x2="${W - de}" y1="${y(ref)}" y2="${y(ref)}" stroke="var(--suave)" stroke-width="1.5" stroke-dasharray="6 4"/><text x="${W - de + 10}" y="${yr}" fill="var(--suave)">${refTexto}</text>` : ''}
    ${series.map((s, k) => `<polyline points="${(s.media ? media(s.v) : s.v).map((v, i) => `${x(i)},${y(v)}`).join(' ')}" fill="none" stroke="${s.c}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>${s.v.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="5" fill="${s.c}" stroke="var(--fondo-graf, var(--papel))" stroke-width="2"/>`).join('')}<text x="${x(s.v.length - 1) + 12}" y="${fin[k] + 4}" fill="var(--tinta)" font-weight="600" paint-order="stroke" stroke="var(--fondo-graf, var(--papel))" stroke-width="5" stroke-linejoin="round">${series.length > 1 ? `${s.n} ` : ''}${num(s.v.at(-1))}${u}</text>`).join('')}</svg><div class="globo" hidden></div>`;
  const svg = el.querySelector('svg'), g = el.querySelector('.globo');
  svg.onpointermove = (e) => {
    const r = svg.getBoundingClientRect(), q = ((e.clientX - r.left) / r.width) * W; let i = 0; ts.forEach((_, k) => { if (Math.abs(x(k) - q) < Math.abs(x(i) - q)) i = k; });
    g.hidden = false; g.textContent = `${rondas ? `Ronda ${i + 1}` : txt(ts[i])}\n${detalle ? detalle(i) : series.map((s) => `${s.n}: ${num(s.v[i])}${u}`).join('\n')}`;
    g.style.left = `${(x(i) / W) * 100}%`; g.style.top = `${r.top - el.getBoundingClientRect().top + (Math.min(...series.map((s) => y(s.v[i]))) / H) * r.height}px`;
  };
  svg.onpointerleave = () => (g.hidden = true);
}

// Línea chica para el costado: las últimas rondas contra tu promedio (punteada). `n`: cuántos lugares dejar.
export function mini(v, { ref = null, techo, n = 6 } = {}) {
  const W = 240, H = 64, m = 7, u = v.slice(-10), todos = ref === null ? u : [...u, ref], pide = techo ? 10 : 16;
  let a = Math.min(...todos), b = Math.max(...todos); const falta = (pide - (b - a)) / 2; if (falta > 0) { a -= falta; b += falta; } if (techo && b > techo) { a -= b - techo; b = techo; }
  const x = (i) => m + (i / (Math.max(n, u.length, 2) - 1)) * (W - 2 * m), y = (q) => m + (1 - (q - a) / (b - a)) * (H - 2 * m);
  return `<svg class="mini" viewBox="0 0 ${W} ${H}" aria-hidden="true">${ref === null ? '' : `<line x1="0" x2="${W}" y1="${y(ref)}" y2="${y(ref)}" stroke="var(--suave)" stroke-width="1.5" stroke-dasharray="5 4"/>`}<polyline points="${u.map((q, i) => `${x(i)},${y(q)}`).join(' ')}" fill="none" stroke="var(--izq)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>${u.map((q, i) => `<circle cx="${x(i)}" cy="${y(q)}" r="${i === u.length - 1 ? 5 : 3}" fill="var(--izq)" stroke="var(--papel)" stroke-width="1.5"/>`).join('')}</svg>`;
}
