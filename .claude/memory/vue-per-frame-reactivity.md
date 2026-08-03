---
name: vue-per-frame-reactivity
description: Oyun döngüsündeki store değerleri HUD'u her karede yeniden render ettirebilir — getter'lar sabit nesne, ekran değerleri computed string döndürmeli
metadata:
  type: project
---

HUD'un kare başına yeniden render olmasının iki sebebi vardı ve ikisi de gözle görülmüyordu:

1. `DayNightCycle.get phase()` her çağrıda **yeni nesne** döndürüyordu. `worldStore.currentPhase` bunu sardığı için Vue her karede değişiklik görüyordu. Çözüm: faz nesneleri modül seviyesinde bir kez üretilip (`PHASE_OBJECTS`, `Object.freeze`) hep aynı referans döndürülüyor.
2. Şablonda doğrudan `Math.round(worldStore.temperature)` çağrılıyordu. Sıcaklık her karede değiştiği için render fonksiyonu ona bağımlı kalıyordu. Çözüm: `tempText` computed'i **string** döndürüyor; Vue 3.4+ computed değer karşılaştırması yaptığından string değişmedikçe render tetiklenmiyor.

**Why:** Oyun döngüsü her karede `worldStore.updateTime()` çağırıyor. Sürekli değişen bir store değerine şablondan doğrudan bağlanmak, o bileşeni ve tüm alt ağacını 60 fps'te yeniden render ettirir.

**How to apply:** HUD'da sürekli değişen bir değeri göstereceksen (sıcaklık, ilerleme, sayaç) şablonda ham değeri kullanma — yuvarlanmış/biçimlenmiş bir `computed` üzerinden geç. Store getter'ları nesne döndürüyorsa referansı sabitle. Panel canvas'ları (`PlanetVisual`, `StarVisual`, `BuildingPreview`) `FRAME_MS` ile 20–30 fps'e kısıtlı; seçili olmayan `BuildingPreview` tek kare çizip rAF'ı durduruyor. Sürekli görünen barlarda `backdrop-filter` kullanma — altındaki canvas her karede değiştiği için blur yeniden hesaplanıyor. İlgili: [[hud-architecture]].
