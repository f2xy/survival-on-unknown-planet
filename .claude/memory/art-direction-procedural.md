---
name: art-direction-procedural
description: Görsel yön kararı — sprite/tileset pipeline yerine prosedürel canvas render güçlendirilecek
metadata:
  type: project
---

2026-08-02'de alınan karar: oyunun görselliği **prosedürel canvas render'ı güçlendirerek** iyileştirilecek; AI ile üretilen sprite/tileset pipeline'ına gidilmeyecek.

**Why:** Sahnedeki en büyük görsel sorun stil kırılmasıydı — tek bir elle çizilmiş asset (`rescue_capsule.png`, içinde beyaz stüdyo zemini + grid gömülüydü) düz poligonlarla çizilmiş her şeyin yanında yamalı duruyordu. 30 asset üretmek bu riski 30'a katlardı; asset kesimi, ışık yönü ve palet tutarlılığını elde tutmak zor. Kod içinde ışık/fog/AO/gölge üretmek tutarlılığı garanti eder ve asset bakımı gerektirmez.

**How to apply:** Yeni görsel iş geldiğinde önce `TerrainBaker` / `Atmosphere` / renderer katmanında çözülüp çözülemeyeceğine bak. Yeni bir raster asset eklemeden önce: alfa ile kesilmiş mi, ışık yönü sol-üst mü, sahne paletine tint uygulanıyor mu — üçü de sağlanmıyorsa ekleme. `IMAGE_PROMPTS.md` bu karardan önce yazıldı; bağlayıcı değil.
