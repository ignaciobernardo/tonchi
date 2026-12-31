// Dónde queda el progreso. Abierto con `npm start` lo guarda server.mjs en data/. En la web no hay servidor: queda en este navegador (IndexedDB) y no se manda a ninguna parte.
const q = new URLSearchParams(location.search);
export const EN_WEB = !/^(localhost|127\.0\.0\.1)$/.test(location.hostname) || q.has('web'); // ?web prueba la versión web en el computador

const api = (u, m, x) => fetch(u, { method: m, headers: { 'content-type': 'application/json' }, body: JSON.stringify(x) }).then((r) => { if (!r.ok) throw new Error(r.status); });
const servidor = {
  async leer() { const d = await (await fetch('/api/todo')).json(); if (d.error) throw new Error(d.error); return d; },
  estado: (E) => api('/api/estado', 'PUT', E),
  async rondas(v) { for (const b of v) await api('/api/bloque', 'POST', b); },
};

let base; // una sola conexión
const abrir = () => (base ||= new Promise((ok, no) => {
  const r = indexedDB.open('tipeo', 1); r.onupgradeneeded = () => { r.result.createObjectStore('rondas', { keyPath: 'id' }); r.result.createObjectStore('estado'); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
}));
// f usa los almacenes y devuelve un pedido o nada. Termina recién cuando quedó escrito.
const usar = async (modo, f) => { const db = await abrir(); return new Promise((ok, no) => { const t = db.transaction(['rondas', 'estado'], modo), r = f(t.objectStore('rondas'), t.objectStore('estado')); t.oncomplete = () => ok(r?.result); t.onabort = t.onerror = () => no(t.error); }); };
const navegador = {
  async leer() { return { estado: await usar('readonly', (_, e) => e.get('estado')), bloques: await usar('readonly', (r) => r.getAll()) }; },
  estado: (E) => usar('readwrite', (_, e) => { e.put(JSON.parse(JSON.stringify(E)), 'estado'); }),
  async rondas(v) { await usar('readwrite', (r) => { v.forEach((b) => r.put(b)); }); if (!/Firefox/.test(navigator.userAgent)) navigator.storage?.persist?.(); }, // pide que el navegador no lo borre; en Firefox abriría un aviso
};
export const lugar = EN_WEB ? navegador : servidor;
