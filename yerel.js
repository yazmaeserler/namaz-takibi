// Claude dışında açıldığında devreye girer: kayıtları bu tarayıcının localStorage'ında tutar.
// Claude artifact'i içinde window.claude hazır geldiği için hiçbir şey yapmaz.
if (!window.claude) {
  const KEY = 'namaz-takibi';
  const oku = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  const dinleyen = new Set();
  const kopya = x => JSON.parse(JSON.stringify(x));
  const birlestir = (a, b) => {
    const s = { ...a };
    for (const k in b) s[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) ? birlestir(s[k] || {}, b[k]) : b[k];
    return s;
  };
  let veri = oku();
  const belge = id => ({ id, exists: id in veri, data: () => (id in veri ? kopya(veri[id]) : undefined), metadata: { fromCache: false } });
  const anlik = () => { const docs = Object.keys(veri).map(belge); return { docs, empty: !docs.length, metadata: { fromCache: false } }; };
  const duyur = () => dinleyen.forEach(f => f(anlik()));
  // Her yazıştan önce diskteki son hâl okunur; başka bir sekmenin kaydı ezilmez.
  const yaz = f => { veri = f(oku()); localStorage.setItem(KEY, JSON.stringify(veri)); duyur(); };
  const tazele = () => { veri = oku(); duyur(); };
  addEventListener('storage', e => { if (e.key === KEY || e.key === null) tazele(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tazele(); });
  // Tarayıcıdan yer açmak için bu kayıtları silmemesini iste.
  navigator.storage?.persist?.().catch(() => {});

  const db = {
    doc: yol => {
      const id = yol.split('/')[1];
      return {
        get: async () => { veri = oku(); return belge(id); },
        set: async d => yaz(v => ({ ...v, [id]: kopya(d) })),
        update: async d => yaz(v => ({ ...v, [id]: birlestir(v[id] || {}, d) }))
      };
    },
    collection: () => ({ onSnapshot: f => { dinleyen.add(f); f(anlik()); return () => dinleyen.delete(f); } })
  };
  window.claude = { use: async ad => (ad === 'db' ? db : ad === 'user' ? { id: async () => 'ben' } : null) };

  // Yedek: ayarların altında kopyala ve geri yükle; ilk girişte de geri yükleme.
  const govde = () => {
    const d = document.createElement('details');
    d.style.marginTop = '12px';
    d.innerHTML = `<summary>Yedek</summary><p class="hint">Kayıtlar yalnızca bu tarayıcıda durur. Yedeği kopyalayıp kendine mesaj at; başka tarayıcıda ya da telefonda buraya yapıştır.</p>
      <div style="display:grid;gap:10px;margin-top:12px"><button type="button">Yedeği kopyala</button>
      <label>Yedeği yapıştır<input autocomplete="off"></label><button type="button">Yedekten yükle</button><p class="hint" role="status"></p></div>`;
    const [kop, yuk] = d.querySelectorAll('button'), kutu = d.querySelector('input'), soz = d.querySelector('[role=status]');
    kop.onclick = async () => {
      const k = JSON.stringify(oku());
      try { await navigator.clipboard.writeText(k); soz.textContent = 'Kopyalandı.'; }
      catch { kutu.value = k; kutu.select(); soz.textContent = 'Kutudaki yazıyı kopyala.'; }
    };
    yuk.onclick = () => {
      try {
        const y = JSON.parse(kutu.value), b = y?.ben;
        if (typeof b?.nick !== 'string' || !b.days || typeof b.days !== 'object') throw 0;
        const days = {};
        for (const g in b.days) if (/^\d{4}-\d\d-\d\d$/.test(g)) { days[g] = {}; for (const k of 'soiaymt') if ([0, 1, 2].includes(b.days[g]?.[k])) days[g][k] = b.days[g][k]; }
        const temiz = { nick: b.nick.slice(0, 16), city: String(b.city ?? '-'), since: /^\d{4}-\d\d-\d\d$/.test(b.since) ? b.since : Object.keys(days).sort()[0] || '2026-12-29', at: +b.at || Date.now() };
        // Yedekteki işaretler eklenir; bu tarayıcıdaki dolu işaretler korunur.
        yaz(v => {
          const s = v.ben || { ...temiz, days: {} }, gun = { ...s.days };
          for (const g in days) { gun[g] = { ...gun[g] }; for (const k in days[g]) gun[g][k] ||= days[g][k]; }
          return { ...v, ben: { ...s, since: s.since < temiz.since ? s.since : temiz.since, days: gun } };
        });
        kutu.value = ''; soz.textContent = 'Yüklendi.';
      } catch { soz.textContent = 'Bu bir yedek değil, tamamını yapıştırdığından emin ol.'; }
    };
    return d;
  };
  document.querySelector('#ay details').after(govde());
  document.querySelector('#jf').after(govde());
}
