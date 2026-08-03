---
name: hud-architecture
description: HUD ikon-bar + tek-panel mimarisi; paneller uiStore üzerinden açılır, sabit panel yok
metadata:
  type: project
---

2026-08-03'te HUD web-sayfası düzeninden **oyun-tarzı ikon bar** düzenine geçirildi:

- `src/stores/uiStore.js` tek kaynak: aynı anda **yalnızca bir panel** açık (`PANEL.PLANET | BASE | RESOURCE | BUILD | ROVERS | MAP`).
- **Üst bar** (`TopBar.vue`) bilgi/durum: gün, faz, sıcaklık, `ResourceStrip`, güç/depo `HudGauge`'ları, Gezegen/Yıldız/Kaydet/Menü ikonları. Panelleri aşağı açar (`hud-tray--top`).
- **Alt bar** (`BottomBar.vue`) eylem: İnşa / Rover / Üs / Harita ikonları (rozetli). Tepsileri yukarı açar (`hud-tray--bottom`).
- Ortak kabuk CSS'i `main.css` içinde: `.hud-bar`, `.hud-icon-btn`, `.hud-tray`, `.hud-tip`.
- Rakamlar varsayılan olarak **gizli**; `hud-tip` ile hover'da, tıklamada detay panelinde gösterilir.

**Why:** Sabit paneller ekranın üçte birini kaplıyor, izometrik sahneyi boğuyordu. Tek-panel kuralı üst üste binmeyi ve z-index savaşını tamamen ortadan kaldırıyor.

**How to apply:** Yeni bir panel eklerken `PANEL` sabitine bir anahtar ekle, bileşeni `components/hud/panels/` altına koy, `GameHUD.vue` içinde `transition` ile bağla — kendi konumlandırmasını yazma, `hud-tray--top/bottom` sınıflarını kullan. Gök cismi ve bina görselleri için [[procedural-celestial-visuals]]. Reaktivite tuzağı: [[vue-per-frame-reactivity]].
