// Claude dışında açıldığında devreye girer. Kendi kaydın bu tarayıcının localStorage'ında durur;
// bir odaya girince aynı kayıt Firestore'a da yazılır ve rakibin kaydı oradan canlı okunur.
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
  const rakip = {}; // odadaki diğer oyuncular
  const anlik = () => { const docs = Object.keys(veri).map(belge).concat(Object.keys(rakip).map(id => ({ id, exists: true, data: () => kopya(rakip[id]), metadata: { fromCache: false } }))); return { docs, empty: !docs.length, metadata: { fromCache: false } }; };
  const duyur = () => dinleyen.forEach(f => { try { f(anlik()); } catch (e) { console.error(e); } }); // çizim hatası kaydı ya da taşımayı yarıda bırakmasın
  // Her yazıştan önce diskteki son hâl okunur; başka bir sekmenin kaydı ezilmez.
  const yaz = f => { veri = f(oku()); localStorage.setItem(KEY, JSON.stringify(veri)); duyur(); gonder(); };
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

  // Dışarıdan gelen kaydı (rakip ya da yedek) süzer: yalnızca beklenen alanlar ve değerler geçer.
  const GUN = /^\d{4}-\d\d-\d\d$/;
  const temizle = b => {
    if (typeof b?.nick !== 'string' || !b.days || typeof b.days !== 'object') return null;
    const days = {};
    for (const g in b.days) if (GUN.test(g)) { days[g] = {}; for (const k of 'soiaymt') if ([0, 1, 2].includes(b.days[g]?.[k])) days[g][k] = b.days[g][k]; }
    const o = { nick: b.nick.slice(0, 16), city: String(b.city ?? '-').slice(0, 20), since: GUN.test(b.since) && b.since > '2026-01-01' ? b.since : Object.keys(days).sort()[0] || '2026-12-29', at: +b.at || 0, days };
    if (Number.isInteger(b.msg?.i) && +b.msg.at) o.msg = { i: b.msg.i, n: typeof b.msg.n === 'string' ? b.msg.n.slice(0, 80) : '', at: +b.msg.at };
    if (+b.cay?.at > 0) o.cay = { at: +b.cay.at };
    if (+b.icti > 0) o.icti = +b.icti;
    if (b.giy && typeof b.giy === 'object') { o.giy = {}; for (const k of 'lty') if (/^[a-z]{0,10}$/.test(b.giy[k] ?? 0)) o.giy[k] = b.giy[k]; }
    return o;
  };

  // ---- Oda: iki kişilik ortak yarış ----
  const AYAR = {
    apiKey: 'AIzaSyAadzh2oX1re5QoJI97f9REX0KJdiMvXPs',
    authDomain: 'namaz-takibi-7bf09.firebaseapp.com',
    projectId: 'namaz-takibi-7bf09',
    appId: '1:453689889052:web:688b5eaed656da93472ad9'
  };
  const SDK = 'https://www.gstatic.com/firebasejs/13.5.1/';
  const ODA = 'namaz-oda', al = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const duzelt = k => (k || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const goster = k => k.slice(0, 4) + '-' + k.slice(4);
  let oda = al(ODA), davet = duzelt(location.hash.match(/^#oda-([\w-]+)$/)?.[1]);
  if (davet.length !== 8 || davet === oda) davet = '';
  let fb, kimlik, eski = [], devir = 0, birakDinle, soz = '', mesgul = false, bagli = false, secenek = null;

  const baglan = () => fb ??= (async () => {
    const [a, u, f] = await Promise.all(['app', 'auth', 'firestore'].map(m => import(SDK + `firebase-${m}.js`)));
    const app = a.initializeApp(AYAR), auth = u.getAuth(app);
    await auth.authStateReady();
    kimlik = (auth.currentUser || (await u.signInAnonymously(auth)).user).uid;
    const store = f.getFirestore(app);
    return { ...f, kol: k => f.collection(store, 'odalar', k, 'marks'), ref: k => f.doc(store, 'odalar', k, 'marks', kimlik) };
  })().catch(e => { fb = null; throw e; });

  // Kendi kaydını odaya yazar; art arda işaretlemelerde yalnızca son hâl gider.
  let kuyruk = Promise.resolve(), bekleyen = false;
  function gonder() {
    if (!oda || !bagli || !veri.ben || bekleyen) return;
    bekleyen = true;
    kuyruk = kuyruk.then(async () => {
      bekleyen = false;
      const k = oda; if (!k || !veri.ben) return;
      const f = await baglan(); await f.setDoc(f.ref(k), { ...kopya(veri.ben), eski, devir });
    }).catch(e => { soz = hata(e); ciz(); });
  }
  const hata = e => e?.code === 'permission-denied' ? 'Oda izin vermedi. Firestore kuralları yayınlanmamış olabilir.'
    : /operation-not-allowed|admin-restricted/.test(e?.code) ? 'Firebase’de Anonymous giriş kapalı görünüyor.' : e?.code || e instanceof TypeError && /fetch|import|load|network/i.test(e.message) ? 'Bağlanamadı. İnternetini kontrol edip tekrar dene.' : 'Bir şey ters gitti. Sayfayı yenileyip tekrar dene.';
  // Yerini başka cihaza devretmiş kayıtlar listede görünmez. Kayıt gidip gelebilir: son devralan (devir zamanı büyük olan) geçerlidir.
  const devralmis = (x, id, zaman) => x.id !== id && Array.isArray(x.data().eski) && x.data().eski.includes(id) && (+x.data().devir || 0) >= zaman;
  const gecerli = docs => docs.filter(d => !docs.some(x => devralmis(x, d.id, +d.data().devir || 0)));

  async function dinle() {
    const k = oda, f = await baglan();
    birakDinle?.();
    // Bağlantının sunucuyla eşitlendiği an da bildirilsin; kendi kaydını o anda gönderiyoruz.
    birakDinle = f.onSnapshot(f.kol(k), { includeMetadataChanges: true }, s => {
      if (oda !== k) return;
      const ben = s.docs.find(d => d.id === kimlik);
      if (ben) { if (Array.isArray(ben.data().eski)) eski = ben.data().eski; devir = +ben.data().devir || 0; }
      if (s.docs.some(d => devralmis(d, kimlik, devir))) { kop(); soz = 'Bu yarış başka bir cihazına taşınmış. Burada kayıtların duruyor.'; ciz(); return; }
      for (const id in rakip) delete rakip[id];
      const r = gecerli(s.docs).filter(d => d.id !== kimlik).map(d => [d.id, temizle(d.data())]).filter(x => x[1]).sort((a, b) => a[1].at - b[1].at)[0];
      if (r) rakip[r[0]] = r[1];
      if (!bagli && !s.metadata.fromCache) { bagli = true; gonder(); }
      soz = ''; duyur(); ciz();
    }, e => { soz = hata(e); ciz(); });
  }
  function gir(k) { oda = k; davet = ''; secenek = null; bagli = false; try { localStorage.setItem(ODA, k); } catch {} history.replaceState(null, '', location.pathname + location.search); return dinle(); }
  function kop() { birakDinle?.(); birakDinle = null; oda = null; bagli = false; eski = []; devir = 0; try { localStorage.removeItem(ODA); } catch {} for (const id in rakip) delete rakip[id]; duyur(); }
  const is = f => async (...a) => { if (mesgul) return; mesgul = true; soz = 'Bağlanıyor…'; ciz(); try { await f(...a); if (soz === 'Bağlanıyor…') soz = ''; } catch (e) { soz = hata(e); } mesgul = false; ciz(); };

  const kur = is(async () => {
    const H = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', k = [...crypto.getRandomValues(new Uint32Array(8))].map(n => H[n % H.length]).join('');
    await baglan(); eski = []; await gir(k);
  });
  const katil = is(async ham => {
    const k = duzelt(ham); if (k.length !== 8) { soz = 'Kod 8 harf ve rakamdan oluşur.'; return; }
    const f = await baglan(), kisi = gecerli((await f.getDocs(f.kol(k))).docs).map(d => ({ id: d.id, ...temizle(d.data()) })).filter(x => x.nick);
    if (!kisi.length) { soz = 'Bu kodla açılmış bir oda bulamadım.'; return; }
    if (kisi.some(x => x.id === kimlik) && veri.ben) { eski = []; await gir(k); return; }
    secenek = { k, kisi }; davet = k; soz = '';
  });
  // "Bu benim": önceki cihazdaki kaydı devralır; kayıtlar buradakilerle birleşir.
  const benim = is(async id => {
    const { k, kisi } = secenek, x = kisi.find(y => y.id === id), { id: _, ...b } = x;
    ekle(b);
    if (id !== kimlik) { eski = [id]; devir = Date.now(); const f = await baglan(); await f.setDoc(f.ref(k), { ...kopya(veri.ben), eski, devir }); }
    await gir(k);
  });
  const yeni = is(async () => { const { k, kisi } = secenek; if (kisi.length > 1) return; eski = []; await gir(k); });
  const ayril = is(async () => { const f = await baglan(), k = oda; await kuyruk; birakDinle?.(); birakDinle = null; await f.deleteDoc(f.ref(k)); kop(); soz = 'Odadan ayrıldın. Kayıtların bu tarayıcıda duruyor.'; });
  const cagir = async () => {
    const url = location.origin + location.pathname + '#oda-' + oda, text = `Namaz yarışına gel. Oda kodu: ${goster(oda)}`;
    try { if (navigator.share) { await navigator.share({ text, url }); return; } } catch (e) { if (e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(text + '\n' + url); soz = 'Davet kopyalandı.'; } catch { soz = 'Şu kodu gönder: ' + goster(oda); } ciz();
  };

  // Aynı oda paneli üç yerde görünür: giriş ekranı, "rakibin yok" bölümü ve ayarlar.
  const el = (t, o = {}, ...c) => { const e = Object.assign(document.createElement(t), o); e.append(...c); return e; };
  const kaplar = [];
  let onay = false;
  function ciz() {
    for (const { kap, yer } of kaplar) {
      const odak = kap.contains(document.activeElement) && document.activeElement.tagName === 'INPUT', yazi = kap.querySelector('input')?.value || '';
      const c = [], dug = (t, f, ana) => el('button', { type: 'button', textContent: t, onclick: f, disabled: mesgul, className: ana ? 'main' : '' });
      if (oda) {
        c.push(el('p', { textContent: 'Oda kodun: ' }, el('b', { textContent: goster(oda), style: 'font-size:22px;letter-spacing:1px' })));
        if (!Object.keys(rakip).length) c.push(el('p', { className: 'hint', textContent: 'Rakibin davetteki bağlantıyı açınca ya da bu kodu girince burada görünür.' }));
        c.push(dug('Daveti gönder', cagir, true));
        if (yer === 'ayar') c.push(onay ? el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' }, dug('Evet, ayrıl', () => { onay = false; ayril(); }), dug('Vazgeç', () => { onay = false; ciz(); })) : dug('Odadan ayrıl', () => { onay = true; ciz(); }));
      } else if (secenek) {
        const formda = !veri.ben && secenek.kisi.length < 2; // davetle gelen yeni kişi: tek adım, adını yazıp Başla
        c.push(el('p', { textContent: formda ? `${secenek.kisi[0].nick} seni bekliyor. Yukarıya adını yazıp Başla’ya bas.` : `${goster(secenek.k)} odasında ${secenek.kisi.map(x => x.nick).join(' ve ')} var.` }));
        if (formda); else if (secenek.kisi.length < 2) c.push(dug('Rakip olarak katıl', () => yeni(), true)); else c.push(el('p', { className: 'hint', textContent: 'Oda iki kişilik ve dolu.' }));
        for (const x of secenek.kisi) c.push(dug(`Ben zaten ${x.nick}, kaydımı buraya taşı`, () => benim(x.id)));
        c.push(dug('Vazgeç', () => { secenek = null; davet = ''; ciz(); }));
      }
      else {
        if (yer !== 'giris') c.push(dug('Oda kur', kur, true));
        const g = el('input', { value: yazi || (davet ? goster(davet) : ''), autocomplete: 'off', maxLength: 9, autocapitalize: 'characters' });
        g.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); katil(g.value); } };
        c.push(el('label', { textContent: 'Oda kodun varsa' }, g), dug('Kodla katıl', () => katil(g.value)));
      }
      if (soz) c.push(el('p', { className: 'hint', textContent: soz }));
      kap.replaceChildren(...c);
      if (odak) kap.querySelector('input')?.focus();
    }
  }
  const kapEkle = (hedef, yer) => { const kap = el('div', { style: 'display:grid;gap:10px;margin-top:14px;max-width:420px' }); kap.setAttribute('aria-live', 'polite'); hedef.append(kap); kaplar.push({ kap, yer }); };
  window.namazOda = { durum: () => (oda ? 'Bekleniyor' : 'Rakip yok') };

  const inv = document.querySelector('#inv .in');
  inv.querySelector('h2').textContent = 'Yarışa birini çağır';
  inv.querySelector('p').textContent = 'Oda kurup daveti gönder. Karşındaki bağlantıyı açıp adını yazınca yarış başlar, hesap gerekmez.';
  kapEkle(inv, 'inv');
  kapEkle(document.querySelector('#join .in'), 'giris');
  const od = el('details', { style: 'margin-top:12px' }, el('summary', { textContent: 'Oda' }));
  document.querySelector('#ay details').after(od); kapEkle(od, 'ayar');

  // Katılma formu doldurulunca bekleyen odaya girilir.
  const ilkSet = db.doc;
  db.doc = yol => { const d = ilkSet(yol); return { ...d, set: async x => { await d.set(x); if (secenek && secenek.kisi.length < 2) { const k = secenek.k; eski = []; is(() => gir(k))(); } } }; };
  // Yedekteki ya da eski cihazdaki işaretler eklenir; buradaki dolu işaretler korunur.
  function ekle(temiz) {
    yaz(v => {
      const s = v.ben || { ...temiz, days: {} }, gun = { ...s.days };
      for (const g in temiz.days) { gun[g] = { ...gun[g] }; for (const k in temiz.days[g]) gun[g][k] ||= temiz.days[g][k]; }
      return { ...v, ben: { ...s, since: s.since < temiz.since ? s.since : temiz.since, days: gun } };
    });
  }
  ciz();
  if (oda) is(dinle)(); else if (davet) katil(davet);

  // Yedek: ayarların altında kopyala ve geri yükle; ilk girişte de geri yükleme.
  const govde = () => {
    const d = document.createElement('details');
    d.style.marginTop = '12px';
    d.innerHTML = `<summary>Yedek</summary><p class="hint">Odadaysan kaydın odada da durur. Tek başına kullanıyorsan yedeği kopyalayıp kendine mesaj at; başka tarayıcıda ya da telefonda buraya yapıştır.</p>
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
        const temiz = temizle(JSON.parse(kutu.value)?.ben); if (!temiz) throw 0;
        ekle(temiz);
        kutu.value = ''; soz.textContent = 'Yüklendi.';
      } catch { soz.textContent = 'Bu bir yedek değil, tamamını yapıştırdığından emin ol.'; }
    };
    return d;
  };
  document.querySelector('#ay details:last-of-type').after(govde());
  document.querySelector('#jf').after(govde());
}
