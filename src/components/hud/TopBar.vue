<template>
  <div class="hud-bar hud-bar--top">
    <!-- Zaman / iklim -->
    <div class="hud-bar__group">
      <div class="day-chip">
        <span class="day-chip__num">{{ worldStore.dayNumber }}</span>
        <span class="day-chip__lbl hud-label">GÜN</span>
      </div>
      <div class="phase-badge hud-label" :class="'phase--' + phaseKey">
        {{ worldStore.currentPhase.name }}
      </div>
      <div class="temp-chip hud-label" :class="tempClass">{{ tempText }}</div>
    </div>

    <div class="hud-bar__sep" />

    <!-- Kaynaklar -->
    <ResourceStrip />

    <div class="hud-bar__sep" />

    <!-- Güç ve depo -->
    <div class="hud-bar__group">
      <HudGauge
        icon="⚡" label="Güç Dengesi"
        :value="Math.abs(netPower)" :max="Math.max(1, baseStore.totalPowerGen)"
        :color="netPower >= 0 ? 'var(--green)' : 'var(--red)'"
        :danger="netPower < 0"
        :text="(netPower >= 0 ? '+' : '') + Math.round(netPower) + '  ( ↑' + Math.round(baseStore.totalPowerGen) + ' ↓' + Math.round(totalUse) + ' )'"
        hint="Üretim eksi tüketim"
      />
      <HudGauge
        icon="📦" label="Depo"
        :value="inventoryStore.totalCount" :max="baseStore.storageCapacity"
        :color="storageColor"
        :danger="storagePct > 92"
        :text="Math.floor(inventoryStore.totalCount) + ' / ' + baseStore.storageCapacity"
        hint="Toplam kaynak kapasitesi"
      />
    </div>

    <div class="hud-bar__spacer" />

    <!-- Gezegen kimliği -->
    <div class="planet-tag" :style="{ borderColor: starColor + '55' }" @click="ui.open(PANEL.PLANET)">
      <span class="planet-tag__dot" :style="{ background: starColor, boxShadow: '0 0 8px ' + starColor }" />
      <span class="planet-tag__name hud-label">{{ worldStore.planetName }}</span>
    </div>

    <!-- Bilgi panelleri -->
    <div class="hud-bar__group">
      <button
        class="hud-icon-btn"
        :class="{ 'hud-icon-btn--active': ui.isOpen(PANEL.PLANET) && tab === 'planet' }"
        @click="openSystem('planet')"
      >
        <span class="hud-icon-btn__glyph">🪐</span>
        <span class="hud-icon-btn__label">Gezegen</span>
      </button>
      <button
        class="hud-icon-btn"
        :class="{ 'hud-icon-btn--active': ui.isOpen(PANEL.PLANET) && tab === 'star' }"
        @click="openSystem('star')"
      >
        <span class="hud-icon-btn__glyph">☀️</span>
        <span class="hud-icon-btn__label">Yıldız</span>
      </button>

      <button
        class="hud-icon-btn"
        :class="{ 'hud-icon-btn--active': ui.isOpen(PANEL.AUDIO) }"
        @click="ui.toggle(PANEL.AUDIO)"
      >
        <span class="hud-icon-btn__glyph">{{ audioStore.muted ? '🔇' : '🔊' }}</span>
        <span class="hud-icon-btn__label">Ses</span>
      </button>

      <div class="hud-bar__sep" />

      <button class="hud-icon-btn" @click="gameStore.saveGame()">
        <span class="hud-icon-btn__glyph">💾</span>
        <span class="hud-icon-btn__label">Kaydet</span>
      </button>
      <button class="hud-icon-btn" @click="gameStore.pause()">
        <span class="hud-icon-btn__glyph">⏸</span>
        <span class="hud-icon-btn__label">Menü</span>
      </button>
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
import { useAudioStore }     from '@/stores/audioStore.js'
import { useUiStore, PANEL } from '@/stores/uiStore.js'
import ResourceStrip from '@/components/hud/ResourceStrip.vue'
import HudGauge      from '@/components/hud/HudGauge.vue'

const worldStore     = useWorldStore()
const baseStore      = useBaseStore()
const roverStore     = useRoverStore()
const inventoryStore = useInventoryStore()
const gameStore      = useGameStore()
const audioStore     = useAudioStore()
const ui             = useUiStore()

const tab = defineModel('tab', { default: 'planet' })

function openSystem(which) {
  if (ui.isOpen(PANEL.PLANET) && tab.value === which) { ui.close(); return }
  tab.value = which
  ui.open(PANEL.PLANET)
}

const phaseKey = computed(() => (worldStore.currentPhase?.key ?? 'day').toLowerCase())

// Sıcaklık her karede değişiyor; metne indirgeyip Vue'nun değer karşılaştırması
// sayesinde üst barın kare başına yeniden render olmasını engelliyoruz.
const tempText = computed(() => {
  const t = Math.round(worldStore.temperature)
  return (t < 0 ? '-' : '+') + Math.abs(t) + '°C'
})

const tempClass = computed(() => {
  const t = worldStore.temperature
  if (t >= 35) return 'temp--hot'
  if (t >= 15) return 'temp--warm'
  if (t >= 0)  return 'temp--cool'
  return 'temp--cold'
})

const totalUse  = computed(() => baseStore.totalPowerUse + roverStore.totalPowerDraw)
const netPower  = computed(() => baseStore.powerBalance - roverStore.totalPowerDraw)

const storagePct = computed(() =>
  baseStore.storageCapacity ? (inventoryStore.totalCount / baseStore.storageCapacity) * 100 : 0
)
const storageColor = computed(() => {
  if (storagePct.value > 92) return 'var(--red)'
  if (storagePct.value > 75) return 'var(--yellow)'
  return 'var(--cyan)'
})

const starColor = computed(() => worldStore.starType?.color ?? '#00e5ff')
</script>

<style scoped>
.day-chip {
  display: flex;
  align-items: baseline;
  gap: 4px;
  padding: 0 4px;
}
.day-chip__num {
  font-family: var(--font-hud);
  font-size: 17px;
  font-weight: 900;
  color: var(--cyan);
  text-shadow: 0 0 10px var(--cyan-glow);
  line-height: 1;
}
.day-chip__lbl { font-size: 6.5px; color: var(--text-dim); }

.phase-badge {
  font-size: 7.5px;
  padding: 3px 6px;
  border: 1px solid var(--border);
}
.phase--day   { color: var(--yellow); border-color: rgba(255,214,0,0.3); }
.phase--dawn  { color: #ff8a65; }
.phase--dusk  { color: #ff7043; }
.phase--night { color: var(--cyan-dim); }
.phase--late  { color: var(--text-dim); }

.temp-chip {
  font-size: 9px;
  padding: 3px 7px;
  border: 1px solid var(--border);
  min-width: 48px;
  text-align: center;
}
.temp--hot  { color: #ff5722; border-color: rgba(255,87,34,0.4); }
.temp--warm { color: var(--yellow); border-color: rgba(255,214,0,0.3); }
.temp--cool { color: var(--cyan); }
.temp--cold { color: #90caf9; border-color: rgba(144,202,249,0.3); }

.planet-tag {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 9px;
  border: 1px solid var(--border);
  cursor: pointer;
}
.planet-tag:hover { background: var(--cyan-faint); }
.planet-tag__dot { width: 7px; height: 7px; border-radius: 50%; }
.planet-tag__name { font-size: 8px; color: var(--text-primary); letter-spacing: 1.4px; }
</style>
