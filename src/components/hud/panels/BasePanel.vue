<template>
  <div class="hud-tray hud-tray--bottom base-tray">
    <div class="hud-tray__head">
      <span class="ping-dot" :class="baseStore.computerRepaired ? '' : 'ping-dot--orange'" />
      <span class="hud-tray__title">Üs Kontrol</span>
      <span class="head-hint hud-label">{{ baseStore.buildings.length }} yapı · {{ baseStore.connectedIds.size }} bağlı</span>
      <button class="hud-tray__close" @click="ui.close()">✕</button>
    </div>

    <div class="hud-tray__body base-body">
      <section class="col">
        <div class="col__title hud-label">GÜÇ ŞEBEKESİ</div>
        <PowerPanel />
      </section>

      <section class="col">
        <div class="col__title hud-label">DEPOLAMA</div>
        <div class="store-row">
          <div class="store-bar">
            <div class="store-bar__fill" :style="{ width: storagePct + '%', background: storageColor }" />
          </div>
          <span class="store-num hud-label">{{ Math.floor(inventoryStore.totalCount) }}/{{ baseStore.storageCapacity }}</span>
        </div>
        <div class="mini-list">
          <div v-for="s in storageSources" :key="s.id" class="mini-row">
            <span>{{ getBuildingIcon(s.type) }}</span>
            <span class="hud-label mini-name">{{ getBuildingName(s.type) }}</span>
            <span class="hud-label mini-val">+{{ s.cap }}</span>
          </div>
          <div v-if="!storageSources.length" class="hud-label empty-note">Depolama modülü yok</div>
        </div>

        <div class="col__title hud-label" style="margin-top:10px">YAPILAR</div>
        <div class="mini-list">
          <div v-for="b in buildingList" :key="b.id" class="mini-row">
            <span>{{ getBuildingIcon(b.type) }}</span>
            <span class="hud-label mini-name">{{ getBuildingName(b.type) }}</span>
            <span class="hud-label mini-val" :style="{ color: b.connected ? 'var(--green)' : 'var(--red)' }">
              {{ b.progress < 100 ? Math.round(b.progress) + '%' : (b.connected ? '●' : '○') }}
            </span>
          </div>
        </div>
      </section>

      <section class="col col--wide">
        <div class="col__title hud-label">ANA BİLGİSAYAR</div>
        <ComputerPanel />
      </section>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useBaseStore }      from '@/stores/baseStore.js'
import { useInventoryStore } from '@/stores/inventoryStore.js'
import { useUiStore }        from '@/stores/uiStore.js'
import { BUILDING_TYPES, getBuildingIcon, getBuildingName } from '@/data/buildings.js'
import PowerPanel    from '@/components/hud/PowerPanel.vue'
import ComputerPanel from '@/components/hud/ComputerPanel.vue'

const baseStore      = useBaseStore()
const inventoryStore = useInventoryStore()
const ui             = useUiStore()

const storagePct = computed(() =>
  baseStore.storageCapacity
    ? Math.min(100, (inventoryStore.totalCount / baseStore.storageCapacity) * 100)
    : 0
)
const storageColor = computed(() => {
  if (storagePct.value > 92) return 'var(--red)'
  if (storagePct.value > 75) return 'var(--yellow)'
  return 'var(--cyan)'
})

const storageSources = computed(() =>
  baseStore.buildings
    .filter(b => baseStore.connectedIds.has(b.id) && (BUILDING_TYPES[b.type]?.storageCapacity ?? 0) > 0)
    .map(b => ({ ...b, cap: (BUILDING_TYPES[b.type].storageCapacity ?? 0) * b.level }))
)

const buildingList = computed(() =>
  baseStore.buildings.map(b => ({
    id: b.id,
    type: b.type,
    progress: b.constructProgress ?? 100,
    connected: baseStore.connectedIds.has(b.id),
  }))
)
</script>

<style scoped>
.base-tray {
  left: 12px;
  width: min(700px, calc(100vw - 24px));
}

.head-hint { font-size: 7px; color: var(--text-dim); margin-left: 10px; }

.base-body { display: flex; gap: 14px; align-items: flex-start; }

.col { flex: 1; min-width: 0; }
.col--wide { flex: 1.25; }

.col__title {
  font-size: 6.5px;
  color: var(--cyan-dim);
  letter-spacing: 2px;
  margin-bottom: 6px;
  padding-bottom: 2px;
  border-bottom: 1px solid var(--border);
}

.store-row { display: flex; align-items: center; gap: 7px; margin-bottom: 7px; }
.store-bar { flex: 1; height: 5px; background: rgba(0,0,0,0.6); overflow: hidden; }
.store-bar__fill { height: 100%; transition: width 0.35s ease; }
.store-num { font-size: 8px; color: var(--text-primary); }

.mini-list { display: flex; flex-direction: column; gap: 2px; max-height: 116px; overflow-y: auto; }
.mini-row { display: flex; align-items: center; gap: 6px; font-size: 11px; }
.mini-name { flex: 1; font-size: 7px; color: var(--text-secondary); }
.mini-val  { font-size: 7.5px; color: var(--cyan); }

.empty-note { font-size: 7px; color: var(--text-dim); }
</style>
