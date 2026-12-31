// Sigue el texto aunque te equivoques: el cursor nunca espera la tecla correcta. Sin DOM.
// Avanzar siempre una letra por tecla no alcanza: con una tecla de más, todo lo que sigue quedaría corrido y en rojo.
// Por eso, desde el primer error se compara lo tipeado con el texto y se elige la explicación más simple: una letra por otra, una de más, una que falta o dos cruzadas.
// Con dos letras buenas seguidas se da por resuelto. Lo que queda en rojo es exactamente lo que se cuenta como error.
const OTRA = 1, FALTA = 1, CRUZADAS = 1, DE_MAS = 1, OTRA_DE_MAS = 1.5; // cuánto pesa cada explicación. Varias teclas de más seguidas son menos creíbles
const ESPACIO = 1.25;  // el espacio va con el pulgar: es raro que salga en vez de una letra, o al revés
const ADELANTE = 6, LARGO = 12;

// K: teclas desde el error; T: texto; desde: dónde empezó. Devuelve los pasos en orden: { op, k, i }, y en qué letra queda el cursor.
export function explicar(K, T, desde) {
  const n = K.length, m = Math.min(T.length - desde, n + ADELANTE), N = [];
  for (let a = 0; a <= n; a++) {
    N.push([]);
    for (let b = 0; b <= m; b++) {
      const c = [a || b ? null : { v: 0 }, null], k = K[a - 1], x = T[desde + b - 1]; N[a].push(c); // c[1]: termina en una tecla de más
      const de = (pa, pb, v, op, s = 0) => N[pa][pb].forEach((p, q) => { const w = p && p.v + (typeof v === 'function' ? v(q) : v); if (p && (!c[s] || w < c[s].v)) c[s] = { v: w, op, a, b, p }; });
      if (a && b) de(a - 1, b - 1, k.c === x ? 0 : k.c === ' ' || x === ' ' ? ESPACIO : OTRA, k.c === x ? 'ok' : 'otra');
      if (a > 1 && b > 1 && k.c !== x && k.c === T[desde + b - 2] && K[a - 2].c === x) de(a - 2, b - 2, CRUZADAS, 'cruzadas');
      if (b) de(a, b - 1, FALTA, 'falta');
      if (a) de(a - 1, b, (q) => (q ? OTRA_DE_MAS : DE_MAS), 'demas', 1);
    }
  }
  // Si dos explicaciones valen lo mismo, la que mueve menos el cursor; y si también empatan, la que va más adelante.
  let fin = null; for (const c of N[n].flat()) if (c && (!fin || c.v < fin.v || (c.v === fin.v && Math.abs(c.b - n) <= Math.abs(fin.b - n)))) fin = c;
  const pasos = []; for (let c = fin; c.op; c = c.p) pasos.unshift({ op: c.op, k: c.a - 1, i: desde + c.b - 1 });
  return { pasos, i: desde + fin.b };
}

// marca[i]: 'ok' o 'mal'. puse[i]: lo que apretaste en vez de esa letra. tec: { c, t, i }, cada tecla con la letra a la que corresponde.
// Si te saltas letras, la tecla que sigue queda anotada en la primera que faltó: así el salto se ve en los datos.
export function seguir(T) {
  const marca = [], puse = [], tec = [], fija = new Set(); let i = 0, desde = 0, K = [], hasta = 0;
  const poner = (p, m, c) => { hasta = Math.max(hasta, p + 1); if (fija.has(p) || marca[p] === 'mal') return; marca[p] = m; if (m === 'mal' && c) puse[p] = c; }; // cuenta el primer intento
  const limpiar = () => { for (let p = desde; p < hasta; p++) if (!fija.has(p)) { delete marca[p]; delete puse[p]; } };
  const cerrar = () => { for (let p = desde; p < hasta; p++) if (marca[p]) fija.add(p); K = []; };
  function repasar() {
    limpiar(); const r = explicar(K, T, desde); let falta = null;
    for (const { op, k, i: p } of r.pasos) {
      if (op === 'falta') { falta ??= p; poner(p, 'mal'); continue; }
      if (op === 'demas') { const q = Math.min(falta ?? p + 1, T.length - 1); K[k].i = q; poner(q, 'mal', K[k].c); falta = null; continue; }
      if (op === 'cruzadas') { K[k - 1].i = p - 1; K[k].i = p; poner(p - 1, 'mal', K[k - 1].c); poner(p, 'mal', K[k].c); continue; }
      K[k].i = falta ?? p; falta = null; poner(p, op === 'ok' ? 'ok' : 'mal', K[k].c);
    }
    i = r.i; if (K.length >= LARGO || (r.pasos.at(-1).op === 'ok' && r.pasos.at(-2)?.op === 'ok')) cerrar();
  }
  return {
    marca, puse, tec,
    get i() { return i; }, get lista() { return i >= T.length; }, get dudosa() { return K.length > 0; },
    // Devuelve qué letras cambiaron, [desde, hasta), o null si la tecla no cuenta.
    tecla(c, t) {
      if (i >= T.length && !K.length) return null;
      if (!K.length && c === ' ' && T[i] !== ' ' && (!i || T[i - 1] === ' ')) return null; // un espacio de más entre palabras no es un error
      const k = { c, t, i }, a = K.length ? desde : i, antes = hasta; tec.push(k);
      if (!K.length && c === T[i]) { desde = i; poner(i, 'ok'); fija.add(i); i++; } else { if (!K.length) desde = i; K.push(k); repasar(); }
      return [a, Math.max(antes, hasta)];
    },
    // Borrar no hace falta, pero si lo haces el cursor vuelve una letra. Lo que ya se contó no cambia.
    atras() { if (!i || (T[i - 1] === ' ' && marca[i - 1] !== 'mal')) return false; cerrar(); i--; return true; },
  };
}
