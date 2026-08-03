---
name: dev-preview-workflow
description: Oyunu tarayıcıda görmek için dev server'ı sandbox dışında başlat ve chrome-devtools MCP ile aç
metadata:
  type: project
---

Görsel değişiklikleri tarayıcıda doğrulamak için işleyen tek yol:

1. Dev server'ı **PowerShell + `dangerouslyDisableSandbox`** ile başlat (`Start-Process node ./node_modules/vite/bin/vite.js --host --port 5199`). Bash aracıyla başlatılan sunucu sandbox ağında kalır.
2. Sayfayı **chrome-devtools MCP** (`new_page`) ile aç. `claude-in-chrome` uzantısı bu sunucuya `ERR_CONNECTION_REFUSED` veriyor — farklı ağ bağlamında.
3. **5173 kullanma**, başka bir uygulama orada. 5199 boş.
4. Menü/oyun etkileşimi için `evaluate_script` ile butonu bul-tıkla; kamera zoom'u için canvas'a `WheelEvent` gönder.

**Why:** Bash sandbox'ı, PowerShell host'u ve kullanıcının Chrome'u üç ayrı ağ bağlamında; `curl` 200 dönerken tarayıcı aynı adrese bağlanamıyor. Bu üç kez tuzağa düşürdü.

**How to apply:** FPS ölçümünü screenshot/trace ile aynı anda yapma — o yük ölçümü 60→27 FPS'e düşürüp yanlış "performans regresyonu" izlenimi veriyor. Önce sakin bir `requestAnimationFrame` örneklemesi al. İlgili görsel kararlar: [[art-direction-procedural]].
