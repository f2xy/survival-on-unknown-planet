---
name: procedural-celestial-visuals
description: Yıldız ve gezegen görselleri PlanetGenerator parametrelerinden canvas ile üretilir; hazır görsel yok
metadata:
  type: project
---

`src/game/engine/renderers/CelestialRenderer.js` — yıldız ve gezegen görselleri **tamamen parametreden** türetilir:

- **Yıldız:** `surfaceTemp` → kara cisim renk rampası (`starColorRGB`), `luminosity` → yarıçap ve korona şiddeti, seed'li granülasyon dokusu, limbde yumuşak protuberans parlamaları.
- **Gezegen:** `thermal.baseTemp` + `atmosphere.oxygenRatio` → iklim paleti (`climateOf`, 7 iklim), `seed` → eşdikdörtgen yüzey şeridi (periyodik fbm, dikişsiz), sıcaklık → kutup buzulu genişliği, `atmosphere` → bulut katmanı + hale + limb parlaması, `axialTiltDeg` → dönüş ekseni eğikliği, yıldız rengi → aydınlık yüz tonu.
- Şerit 256×128 üretilip `tile2x` ile iki kez yan yana çizilir; `wrapSphere` asin ile sütun sütun küreye sarar (kaynak dikdörtgeni taşmasın diye).

**Why:** [[art-direction-procedural]] kararının devamı — tek bir elle çizilmiş görsel, prosedürel üretilen gezegenlerin çeşitliliğiyle çelişirdi. 60'tan fazla gezegen kombinasyonu için görsel üretmek mümkün değil.

**How to apply:** Yeni bir gezegen özelliği görselleştirilecekse `climateOf`/`planetStrips` içine ekle, yeni asset ekleme. Dokular gezegen nesnesine göre `WeakMap`'te önbelleklenir — gezegen değişmedikçe yeniden üretilmez. Bina önizlemeleri de aynı mantıkla `BuildingPreview.vue` üzerinden gerçek `BuildingRenderer` siluetini çizer. HUD bağlamı: [[hud-architecture]].
