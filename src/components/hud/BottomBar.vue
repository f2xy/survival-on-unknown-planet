<template>
  <div class="hud-bar hud-bar--bottom">
    <!-- Eylem ikonları -->
    <div class="hud-bar__group">
      <button
        class="hud-icon-btn action-btn"
        :class="{ 'hud-icon-btn--active': ui.isOpen(PANEL.BUILD) }"
        @click="toggleBuild"
      >
        <span class="hud-icon-btn__glyph">🏗</span>
        <span class="hud-icon-btn__label">İnşa</span>
        <span v-if="affordableCount" class="hud-icon-btn__badge">{{ affordableCount }}</span>
      </button>

      <button
        class="hud-icon-btn action-btn"
        :class="{ 'hud-icon-btn--active': ui.isOpen(PANEL.ROVERS) }"
        @click="ui.toggle(PANEL.ROVERS)"
      >
        <span class="hud-icon-btn__glyph">🤖</span>
        <span class="hud-icon-btn__label">Rover</span>
        <span v-if="roverCount" class="hud-icon-btn__badge">{{ roverCount }}</span>
      </button>

      <button
        class="hud-icon-btn action-btn"
        :class="{
          'hud-icon-btn--active': ui.isOpen(PANEL.BASE),
          'hud-icon-btn--alert': !baseStore.computerRepaired && !ui.isOpen(PANEL.BASE),
        }"
        @click="ui.toggle(PANEL.BASE)"
      >
        <span class="hud-icon-btn__glyph">🖥</span>
        <span class="hud-icon-btn__label">Üs</span>
        <span v-if="!baseStore.computerRepaired" class="hud-icon-btn__badge hud-icon-btn__badge--warn">!</span>
      </button>

      <button
        class="hud-icon-btn action-btn"
        :class="{ 'hud-icon-btn--active': ui.isOpen(PANEL.MAP) }"
        @click="ui.toggle(PANEL.MAP)"
      >
        <span class="hud-icon-btn__glyph">🗺</span>
        <span class="hud-icon-btn__label">Harita</span>
      </button>
    </div>

    <div class="hud-bar__sep" />

    <!-- Bağlamsal durum -->
    <div class="context-line">
      <template v-if="gameStore.isDeploy">
        <span class="ping-dot ping-dot--orange" />
        <span class="hud-label ctx--action">Haritada bir kaynak noktasına tıklayın</span>
      </template>
      <template v-else-if="!baseStore.computerRepaired">
        <span class="ping-dot ping-dot--orange" />
        <span class="hud-label ctx--warn">Ana Bilgisayar hasarlı — ÜS panelinden tamir edin</span>
      </template>
      <template v-else>
        <span class="hud-label ctx--idle">
          WASD kamera · Sağ tık pan · Tekerlek zoom · B inşa · HOME üs · F5 kaydet
        </span>
      </template>
    </div>

    <div class="hud-bar__spacer" />

    <!-- Çevre uyarıları -->
    <div class="hud-bar__group env-group">
      <div v-if="gravityEarth !== null" class="env-chip hud-label" :class="gravClass" title="Yerçekimi">
        ↓ {{ gravityEarth }}g
      </div>
      <div v-if="radLabel" class="env-chip hud-label" :class="radClass" title="Radyasyon">
        ☢ {{ radLabel }}
      </div>
      <div v-if="worldStore.planetAtmos?.toxicDamage" class="env-chip hud-label env--toxic" title="Toksik atmosfer">
        ☣ TOKSİK
      </div>
      <div v-if="dayLenStr" class="env-chip hud-label env--dim" title="Gün uzunluğu">
        ⏱ {{ dayLenStr }}
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useWorldStore }     from '@/stores/worldStore.js'
import { useBaseStore }      from '@/stores/baseStore.js'
import { useRoverStore }     from '@/stores/roverStore.js'
import { useInventoryStore } from '@/stores/inventoryStore.js'
import { useGameStore }      from '@/stores/gameStore.js'
import { useUiStore, PANEL } from '@/stores/uiStore.js'
import { getBuildableTypes } from '@/data/buildings.js'

const worldStore     = useWorldStore()
const baseStore      = useBaseStore()
const roverStore     = useRoverStore()
const inventoryStore = useInventoryStore()
const gameStore      = useGameStore()
const ui             = useUiStore()

function toggleBuild() {
  ui.toggle(PANEL.BUILD)
}

const affordableCount = computed(() =>
  Object.values(getBuildableTypes()).filter(def =>
    def.buildCost && Object.entries(def.buildCost).every(([i, q]) => inventoryStore.has(i, q))
  ).length
)

const roverCount = computed(() => roverStore.rovers.filter(r => r.status !== 'destroyed').length)

const gravityEarth = computed(() => worldStore.planetPhysical?.gravityEarth ?? null)
const gravClass = computed(() => {
  const g = gravityEarth.value
  if (g === null) return ''
  if (g > 1.5) return 'env--danger'
  if (g > 1.1) return 'env--warn'
  if (g < 0.6) return 'env--low'
  return 'env--ok'
})

const radLabel = computed(() => worldStore.planetRad?.label ?? null)
const radClass = computed(() => {
  const l = radLabel.value
  if (l === 'ÖLÜMCÜL')   return 'env--critical'
  if (l === 'TEHLİKELİ') return 'env--danger'
  if (l === 'YÜKSEK')    return 'env--warn'
  if (l === 'ORTA')      return 'env--ok'
  return 'env--low'
})

const dayLenStr = computed(() => {
  const secs = worldStore.planetThermal?.dayLengthSec
  if (!secs) return null
  const mins = secs / 60
  return mins < 60 ? mins.toFixed(0) + ' dk' : (mins / 60).toFixed(1) + ' sa'
})
</script>

<style scoped>
.action-btn { min-width: 54px; height: 46px; }

.context-line {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  overflow: hidden;
}
.ctx--action { color: var(--orange); font-size: 8px; }
.ctx--warn   { color: var(--orange); font-size: 8px; }
.ctx--idle   { color: var(--text-dim); font-size: 7px; letter-spacing: 1.2px; }

.env-group { gap: 4px; }

.env-chip {
  font-size: 7.5px;
  padding: 3px 6px;
  border: 1px solid var(--border);
  white-space: nowrap;
}
.env--critical { color: #ff1744; border-color: rgba(255,23,68,0.5); animation: alert-blink 1.2s infinite; }
.env--danger   { color: #ff5722; border-color: rgba(255,87,34,0.4); }
.env--warn     { color: var(--yellow); border-color: rgba(255,214,0,0.3); }
.env--ok       { color: var(--cyan); }
.env--low      { color: #4caf50; border-color: rgba(76,175,80,0.3); }
.env--toxic    { color: #aacc00; border-color: rgba(170,204,0,0.4); }
.env--dim      { color: var(--text-dim); }
</style>
