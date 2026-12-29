# İkimizin namaz takibi

İki kişilik, hafif rekabetli namaz takip sayfası. Beş vakit piksel sanat manzaralarla çizildi; Bay Güllaç vakte göre selam verir, fıstıklı ve güllü lokum iki oyuncuyu temsil eder.

## Özellikler

- Vaktinde 2, kaza 1 puan; haftalık yüzde, günlük seri ve hafta kupası
- Muaf gün: seri bozulmaz, rakibin o günkü puanı muaf olana da yazılır
- 37 şehir için hesaplanan vakitler
- 7 Şubat 2027 akşamı yatsıyla açılan teravih bölümü (+2 bonus)
- Canlı saat ve sıradaki vakte kalan süre
- Açılıp kapatılabilen, özgün 16 bit tarzı tema müziği
- Rakibe çay gönderme: ekranında belirir, yudumlayınca gönderen görür
- 15 rozet ve her rozetin açtığı parçalarla lokum dolabı
- 5 haftalık takvim ve son 30 günün vakit karşılaştırması

## Çalıştırma

`index.html` dosyasını tarayıcıda aç. Kurulum ya da derleme adımı yok.

| Nerede | Kayıtlar | İki kişilik yarış |
| --- | --- | --- |
| Claude artifact'i | Artifact'in ortak veritabanı | Var |
| Site (bu repo) | Tarayıcının `localStorage` alanı; odadaysan ayrıca Firestore | Oda koduyla var |

### Oda

Bir kişi "Oda kur"a basar ve daveti gönderir, diğeri bağlantıyı açıp adını yazar. Hesap gerekmez; Firebase'in anonim girişi kullanılır. Kendi Firebase projeni kullanmak için `yerel.js` içindeki `AYAR` bölümünü değiştir, Anonymous girişi aç ve şu Firestore kurallarını yayınla:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /odalar/{kod}/marks/{uid} {
      allow read: if request.auth != null && kod.size() >= 8;
      allow write: if request.auth != null && request.auth.uid == uid && kod.size() >= 8;
    }
  }
}
```

Artifact olarak kullanmak için `db` ve `user` yetenekleri gerekir. Herkesin yalnızca kendi kaydını yazması için kurallar:

```json
{
  "db": { "rules": [
    { "path": "marks", "read": "view", "write": "owner" },
    { "path": "marks/{self}", "read": "view", "write": "interact" }
  ] },
  "user": {}
}
```

## Dosyalar

- `index.html`: arayüz, puanlama, vakit hesabı ve piksel sanat motoru (`PX`)
- `tema.mp3`: tema müziği, dikişsiz döngü
- `yerel.js`: Claude dışında açılınca devreye giren yerel kayıt, oda ve yedekleme

## Not

Vakitler astronomik hesapla bulunur ve birkaç dakika sapabilir. Kesin vakit için Diyanet takvimi esas alınmalıdır.
