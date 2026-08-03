<template>
  <div class="hud-tray hud-tray--bottom build-tray">
    <div class="hud-tray__head">
      <span class="ping-dot" />
      <span class="hud-tray__title">İnşa Terminali</span>
      <span class="head-hint hud-label">Bir birim seçin — üsse otomatik yerleştirilir</span>
      <button class="hud-tray__close" @click="ui.close()">✕</button>
    </div>

    <div class="hud-tray__body build-body">
      <button
        v-for="(def, type) in buildable"
        :key="type"
        class="build-card"
        :class="{ 'build-card--ok': afford[type], 'build-card--sel': selected === type }"
        @click="place(type)"
        @mouseenter="selected = type"
      >
        <div class="build-card__stage">
          <BuildingPreview :type="type" :size="84" :animated="selected === type" />
        </div>

        <div class="build-card__name hud-label">{{ def.name }}</div>

        <div class="build-card__cost">
          <span
            v-for="(qty, mat) in def.buildCost"
            :key="mat"
            class="cost-pill"
            :class="inventory.has(mat, qty) ? 'cost-pill--ok' : 'cost-pill--no'"
          >
            {{ getItemIcon(mat) }}{{ qty }}
          </span>
        </div>

        <div class="build-card__stats hud-label">
          <span v-if="def.powerGen" class="st st--gen">⚡+{{ def.powerGen }}</span>
          <span v-if="def.powerUse" class="st st--use">⚡−{{ def.powerUse }}</span>
          <span v-if="def.storageCapacity" class="st">📦+{{ def.storageCapacity }}</span>
        </div>

        <div v-if="!afford[type]" class="build-card__lock hud-label">YETERSİZ KAYNAK</div>
      </button>
    </div>

    <div class="build-desc">
      <span class="hud-label">{{ selectedDef?.name ?? '—' }}</span>
      <span class="build-desc__text">{{ selectedDef?.desc ?? 'Bir birimin üzerine gelin.' }}</span>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useBaseStore }      from '@/stores/baseStore.js'
import { useInventoryStore } from '@/stores/inventoryStore.js'
import { useGameStore }      from '@/stores/gameStore.js'
import { useUiStore }        from '@/stores/uiStore.js'
import { getBuildableTypes, BUILDING_TYPES } from '@/data/buildings.js'
import { getItemIcon } from '@/data/items.js'
import BuildingPreview from '@/components/hud/visuals/BuildingPreview.vue'

const baseStore = useBaseStore()
const inventory = useInventoryStore()
const gameStore = useGameStore()
const ui        = useUiStore()

const buildable = computed(() => getBuildableTypes())
const selected  = ref(Object.keys(getBuildableTypes())[0] ?? null)
const selectedDef = computed(() => (selected.value ? BUILDING_TYPES[selected.value] : null))

const afford = computed(() => {
  const out = {}
  for (const [type, def] of Object.entries(buildable.value)) {
    out[type] = !!def.buildCost &&
      Object.entries(def.buildCost).every(([item, qty]) => inventory.has(item, qty))
  }
  return out
})

/**
 * Çekirdek binanın çevresinde halka halka tarayarak ilk uygun kareyi bulur.
 * canPlace hem çakışmayı hem de güç şebekesine bağlanabilirliği doğrular.
 */
function findSpot(type) {
  const core = baseStore.getCorePosition()
  for (let r = 3; r <= 12; r++) {
    for (let i = 0; i < r * 8; i++) {
      const a  = (i / (r * 8)) * Math.PI * 2
      const tx = Math.round(core.tx + Math.cos(a) * r)
      const ty = Math.round(core.ty + Math.sin(a) * r)
      if (baseStore.canPlace(type, tx, ty)) return { tx, ty }
    }
  }
  return null
}

function place(type) {
  if (!afford.value[type]) {
    gameStore.notify('Yetersiz kaynak.', 'error', 4000, { sound: 'ui.deny' })
    return
  }
  const def = BUILDING_TYPES[type]
  const spot = findSpot(type)
  if (!spot) {
    gameStore.notify('Uygun yerleşim alanı bulunamadı.', 'error', 4000, { sound: 'ui.deny' })
    return
  }

  for (const [item, qty] of Object.entries(def.buildCost)) inventory.remove(item, qty)
  baseStore.placeBuilding(type, spot.tx, spot.ty)
  gameStore.notify(`${def.name} inşası başladı!`, 'success', 4000, { sound: 'build.place' })
}
</script>

<style scoped>
.build-tray {
  left: 12px;
  width: min(760px, calc(100vw - 24px));
}

.head-hint { font-size: 7px; color: var(--text-dim); margin-left: 10px; }

.build-body {
  display: flex;
  gap: 8px;
  padding: 10px;
  overflow-x: auto;
  max-height: none;
}

.build-card {
  position: relative;
  flex: 0 0 118px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 8px 6px 9px;
  background: rgba(0,20,34,0.55);
  border: 1px solid var(--border);
  cursor: pointer;
  opacity: 0.5;
  transition: opacity 0.15s, border-color 0.15s, background 0.15s, transform 0.12s;
}
.build-card--ok { opacity: 1; }
.build-card--ok:hover { transform: translateY(-2px); }
.build-card--sel {
  border-color: var(--cyan);
  background: rgba(0,229,255,0.10);
  box-shadow: 0 0 16px var(--cyan-faint), inset 0 0 18px rgba(0,229,255,0.05);
}

.build-card__stage {
  width: 84px; height: 84px;
  display: flex; align-items: center; justify-content: center;
  background: radial-gradient(ellipse at 50% 62%, rgba(0,229,255,0.10), transparent 65%);
}

.build-card__name { font-size: 7.5px; text-align: center; letter-spacing: 1.2px; color: var(--text-primary); }

.build-card__cost { display: flex; gap: 4px; flex-wrap: wrap; justify-content: center; }
.cost-pill {
  font-family: var(--font-hud);
  font-size: 8px;
  padding: 1px 4px;
  border: 1px solid transparent;
}
.cost-pill--ok { color: var(--green); border-color: rgba(0,230,118,0.25); }
.cost-pill--no { color: var(--red);   border-color: rgba(255,23,68,0.25); }

.build-card__stats { display: flex; gap: 5px; flex-wrap: wrap; justify-content: center; }
.st { font-size: 6.5px; color: var(--text-dim); }
.st--gen { color: var(--green); }
.st--use { color: var(--orange); }

.build-card__lock {
  position: absolute;
  bottom: 0; left: 0; right: 0;
  font-size: 6px;
  text-align: center;
  color: var(--red);
  background: rgba(20,0,6,0.7);
  padding: 2px 0;
  letter-spacing: 1px;
}

.build-desc {
  display: flex;
  align-items: baseline;
  gap: 10px;
  padding: 7px 12px;
  border-top: 1px solid var(--border);
  background: rgba(0,0,0,0.25);
}
.build-desc .hud-label { font-size: 8px; color: var(--cyan); flex-shrink: 0; }
.build-desc__text { font-size: 11px; color: var(--text-secondary); }
</style>
