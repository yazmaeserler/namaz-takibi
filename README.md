# İkimizin namaz takibi

İki kişilik, hafif rekabetli namaz takip sayfası. Beş vakit piksel sanat manzaralarla çizildi; Bay Güllaç vakte göre selam verir, fıstıklı ve güllü lokum iki oyuncuyu temsil eder.

## Özellikler

- Vaktinde 2, kaza 1 puan; haftalık yüzde, günlük seri ve hafta kupası
- Seriyi ve yüzdeyi bozmayan muaf gün
- 37 şehir için hesaplanan vakitler
- 7 Şubat 2027 akşamı yatsıyla açılan teravih bölümü (+2 bonus)
- Canlı saat ve sıradaki vakte kalan süre
- Açılıp kapatılabilen, özgün 16 bit tarzı tema müziği
- 5 haftalık takvim ve son 30 günün vakit karşılaştırması

## Çalıştırma

`index.html` dosyasını tarayıcıda aç. Kurulum ya da derleme adımı yok.

| Nerede | Kayıtlar | İki kişilik yarış |
| --- | --- | --- |
| Claude artifact'i | Artifact'in ortak veritabanı | Var |
| Tarayıcı (bu repo) | O tarayıcının `localStorage` alanı | Yok, tek kişi |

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
- `yerel.js`: Claude dışında açılınca devreye giren yerel kayıt ve yedekleme

## Not

Vakitler astronomik hesapla bulunur ve birkaç dakika sapabilir. Kesin vakit için Diyanet takvimi esas alınmalıdır.
