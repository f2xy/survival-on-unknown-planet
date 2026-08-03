<template>
  <div class="hud-tray hud-tray--top res-tray">
    <div class="hud-tray__head">
      <span class="ping-dot" :style="{ background: color, boxShadow: '0 0 6px ' + color }" />
      <span class="hud-tray__title">{{ name }}</span>
      <button class="hud-tray__close" @click="ui.close()">✕</button>
    </div>

    <div class="hud-tray__body res-body">
      <!-- Sol: miktar -->
      <div class="qty-col">
        <div class="qty-icon">{{ icon }}</div>
        <div class="qty-num" :style="{ color }">{{ qty }}</div>
        <div class="qty-max hud-label">/ {{ max }} yığın</div>

        <div class="qty-bar">
          <div class="qty-bar__fill" :style="{ width: pct + '%', background: color, boxShadow: '0 0 8px ' + color }" />
        </div>

        <div class="qty-share hud-label">
          Depo payı: <b :style="{ color }">{{ sharePct }}%</b>
        </div>
      </div>

      <!-- Sağ: bilgi -->
      <div class="det-col">
        <div class="det-group">
          <div class="det-group__title hud-label">SAHADA</div>
          <InfoRow label="Aktif yatak" :value="nodeStats.count + ' adet'" />
          <InfoRow label="Kalan cevher" :value="Math.round(nodeStats.remaining) + ' birim'" />
          <InfoRow label="Bulunduğu zemin" :value="terrainNames" />
        </div>

        <div class="det-group">
          <div class="det-group__title hud-label">KULLANIM ALANLARI</div>
          <div v-if="usages.length" class="usage-list">
            <div v-for="u in usages" :key="u.label" class="usage-row">
              <span class="usage-icon">{{ u.icon }}</span>
              <span class="usage-label hud-label">{{ u.label }}</span>
              <span class="usage-qty hud-label" :style="{ color: qty >= u.qty ? 'var(--green)' : 'var(--red)' }">
                {{ u.qty }}
              </span>
            </div>
          </div>
          <div v-else class="hud-label empty-note">Bilinen bir üretim girdisi yok.</div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useUiStore }        from '@/stores/uiStore.js'
import { useWorldStore }     from '@/stores/worldStore.js'
import { useBaseStore }      from '@/stores/baseStore.js'
import { useInventoryStore } from '@/stores/inventoryStore.js'
import { BUILDING_TYPES }    from '@/data/buildings.js'
import { ROVER_DEF }         from '@/data/balance.js'
import { RESOURCE_TYPES }    from '@/game/world/ResourceNodes.js'
import { getItemIcon, getItemName, getItemColor, getItemMaxStack } from '@/data/items.js'
import InfoRow from '@/components/hud/InfoRow.vue'

const ui        = useUiStore()
const world     = useWorldStore()
const base      = useBaseStore()
const inventory = useInventoryStore()

const TILE_LABEL = {
  0: 'Boşluk', 1: 'Kristal Duvar', 2: 'Kaya', 3: 'Alien Çimen', 4: 'Toz',
  5: 'Kristal Zemin', 6: 'Metal Plaka', 7: 'Su', 8: 'Lav', 9: 'Toksik Havuz', 10: 'Kaza Alanı',
}

const id    = computed(() => ui.resourceFocus)
const name  = computed(() => getItemName(id.value))
const icon  = computed(() => getItemIcon(id.value))
const color = computed(() => getItemColor(id.value))
const max   = computed(() => getItemMaxStack(id.value))
const qty   = computed(() => Math.floor(inventory.items[id.value] ?? 0))
const pct   = computed(() => Math.max(0, Math.min(100, (qty.value / max.value) * 100)))

const sharePct = computed(() => {
  const cap = base.storageCapacity
  return cap ? ((qty.value / cap) * 100).toFixed(1) : '0.0'
})

const nodeStats = computed(() => {
  let count = 0, remaining = 0
  for (const n of world.getNodeList()) {
    if (n.type !== id.value || n.remaining <= 0) continue
    count++
    remaining += n.remaining
  }
  return { count, remaining }
})

const terrainNames = computed(() => {
  const aff = RESOURCE_TYPES[id.value]?.tileAffinity
  if (!aff?.length) return '—'
  return aff.map(t => TILE_LABEL[t] ?? t).join(', ')
})

const usages = computed(() => {
  const out = []
  for (const def of Object.values(BUILDING_TYPES)) {
    const q = def.buildCost?.[id.value]
    if (q) out.push({ icon: def.icon, label: def.name, qty: q })
    const r = def.repairCost?.[id.value]
    if (r) out.push({ icon: '🔧', label: def.name + ' tamiri', qty: r })
    for (const up of def.upgrades ?? []) {
      const u = up.cost?.[id.value]
      if (u) out.push({ icon: '⬆', label: `${def.name} Sv.${up.level}`, qty: u })
    }
  }
  const rov = ROVER_DEF.buildCost?.[id.value]
  if (rov) out.push({ icon: ROVER_DEF.icon, label: 'Rover üretimi', qty: rov })
  for (const lv of ROVER_DEF.levels ?? []) {
    const u = lv.upgradeCost?.[id.value]
    if (u) out.push({ icon: '⬆', label: `Rover Sv.${lv.level}`, qty: u })
  }
  return out
})
</script>

<style scoped>
.res-tray {
  right: 12px;
  width: 460px;
}

.res-body { display: flex; gap: 16px; }

.qty-col {
  flex: 0 0 140px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  padding: 6px 0;
  border-right: 1px solid var(--border);
}
.qty-icon { font-size: 42px; line-height: 1; filter: drop-shadow(0 0 10px rgba(0,229,255,0.25)); }
.qty-num  { font-family: var(--font-hud); font-size: 30px; font-weight: 900; line-height: 1.1; }
.qty-max  { font-size: 7px; color: var(--text-dim); }

.qty-bar {
  width: 108px; height: 5px;
  background: rgba(0,0,0,0.6);
  margin: 6px 0 4px;
  overflow: hidden;
}
.qty-bar__fill { height: 100%; transition: width 0.35s ease; }

.qty-share { font-size: 7px; color: var(--text-dim); }

.det-col { flex: 1; display: flex; flex-direction: column; gap: 12px; min-width: 0; }

.det-group__title {
  font-size: 6.5px;
  color: var(--cyan-dim);
  letter-spacing: 2px;
  margin-bottom: 3px;
  padding-bottom: 2px;
  border-bottom: 1px solid var(--border);
}

.usage-list { display: flex; flex-direction: column; gap: 2px; max-height: 148px; overflow-y: auto; }
.usage-row { display: flex; align-items: center; gap: 7px; padding: 2px 0; }
.usage-icon  { font-size: 11px; width: 15px; }
.usage-label { flex: 1; font-size: 7.5px; color: var(--text-secondary); }
.usage-qty   { font-size: 9px; }

.empty-note { font-size: 7.5px; color: var(--text-dim); padding: 4px 0; }
</style>
