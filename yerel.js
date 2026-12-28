// Claude dışında açıldığında devreye girer: kayıtları bu tarayıcının localStorage'ında tutar.
// Claude artifact'i içinde window.claude hazır geldiği için hiçbir şey yapmaz.
if (!window.claude) {
  const KEY = 'namaz-takibi';
  let veri = {};
  try { veri = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
  const dinleyen = new Set();
  const kopya = x => JSON.parse(JSON.stringify(x));
  const birlestir = (a, b) => {
    const s = { ...a };
    for (const k in b) s[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) ? birlestir(s[k] || {}, b[k]) : b[k];
    return s;
  };
  const belge = id => ({ id, exists: id in veri, data: () => (id in veri ? kopya(veri[id]) : undefined), metadata: { fromCache: false } });
  const anlik = () => { const docs = Object.keys(veri).map(belge); return { docs, empty: !docs.length, metadata: { fromCache: false } }; };
  const kaydet = () => { localStorage.setItem(KEY, JSON.stringify(veri)); dinleyen.forEach(f => f(anlik())); };
  const db = {
    doc: yol => {
      const id = yol.split('/')[1];
      return {
        get: async () => belge(id),
        set: async d => { veri[id] = kopya(d); kaydet(); },
        update: async d => { veri[id] = birlestir(veri[id] || {}, d); kaydet(); }
      };
    },
    collection: () => ({ onSnapshot: f => { dinleyen.add(f); f(anlik()); return () => dinleyen.delete(f); } })
  };
  window.claude = { use: async ad => (ad === 'db' ? db : ad === 'user' ? { id: async () => 'ben' } : null) };
}
