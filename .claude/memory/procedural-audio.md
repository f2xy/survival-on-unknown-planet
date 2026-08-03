---
name: procedural-audio
description: Tüm sesler Web Audio ile sentezlenir; müzik gezegen parametrelerinden üretilir, anonslar tarayıcı konuşma sentezini kullanır
metadata:
  type: project
---

`src/game/audio/` — projede ses **dosyası yok**, her şey çalışma anında sentezleniyor:

- `AudioEngine.js` — context ve otobüsler (master / musicBus / sfxBus), prosedürel üretilen yankı darbesi, ses seviyeleri.
- `Synth.js` — ilkeller: `tone` (ADSR + isteğe bağlı filtre), `noiseBurst`, `click`, `chord`.
- `Sfx.js` — 18 adlandırılmış efekt; `sfx('build.place')` şeklinde çağrılır, aynı efekt için throttle içerir.
- `AmbientMusic.js` — üretken müzik: yıldız sınıfı → mod (frigyen…lidyen), yüzey sıcaklığı → kök nota, gün uzunluğu → tempo, atmosfer kalınlığı → filtre kesimi, yerçekimi → bas oktavı, gece/gündüz → yoğunluk ve parlaklık. Sürekli drone pad + zamanlayıcıyla planlanan seyrek arpej.
- `Voice.js` — `speechSynthesis` ile Türkçe üs bilgisayarı anonsu; yalnız kritik olaylarda konuşur, Türkçe ses yoksa sessizce devre dışı kalır.
- `stores/audioStore.js` — ayarlar (`sup_audio_v1` anahtarıyla localStorage'da), kilit açma, müzik başlat/durdur.

Olaylar tek noktadan bağlanır: `gameStore.notify(msg, type, ttl, { sound, speak })`. Varsayılan olarak `notify.<type>` sesi çalar; çağıran taraf `sound` ile özel efekt verebilir veya `null` ile susturabilir.

**Why:** [[art-direction-procedural]] ve [[procedural-celestial-visuals]] ile aynı gerekçe — gezegen rastgele üretildiği için ona ait bir müzik parçası önceden hazırlanamaz.

**How to apply:** Yeni bir olay sesi gerekiyorsa `Sfx.js` içine ekle, çağrı yerinde `notify(..., { sound: 'ad' })` kullan. **Tuzak:** `AudioContext.resume()` asenkrondur; kilit açılır açılmaz müzik başlatılamaz — `audioStore` bekleyen gezegeni `pendingPlanet` içinde tutup resume çözülünce başlatır. Doğrulama tuzağı: tarayıcıda `import('/src/...')` uygulamanın modül örneğini değil **kopyasını** verir; canlı sesi ölçmek için sayfaya initScript ile `AudioContext` sarmalayıp `destination`'a bağlanan düğümü analizöre de bağla ([[dev-preview-workflow]]).
