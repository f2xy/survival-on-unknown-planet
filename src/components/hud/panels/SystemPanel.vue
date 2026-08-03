<template>
  <div class="hud-tray hud-tray--top system-tray">
    <div class="hud-tray__head">
      <span class="ping-dot" :style="{ background: starColor, boxShadow: '0 0 6px ' + starColor }" />
      <span class="hud-tray__title">{{ worldStore.planetName }}</span>

      <div class="tabs">
        <button class="tab" :class="{ 'tab--on': tab === 'planet' }" @click="tab = 'planet'">GEZEGEN</button>
        <button class="tab" :class="{ 'tab--on': tab === 'star' }"   @click="tab = 'star'">YILDIZ</button>
      </div>

      <button class="hud-tray__close" @click="ui.close()">✕</button>
    </div>

    <div class="hud-tray__body system-body">
      <!-- ── Gezegen ── -->
      <template v-if="tab === 'planet'">
        <div class="visual-col">
          <PlanetVisual :planet="worldStore.planet" :size="196" />
          <div class="visual-caption hud-label" :style="{ color: climateColor }">{{ climate.label }}</div>
          <div class="visual-sub hud-label">{{ atmos?.name ?? 'ATMOSFERSİZ' }}</div>
        </div>

        <div class="stat-col">
          <div class="stat-group">
            <div class="stat-group__title hud-label">FİZİKSEL</div>
            <InfoRow label="Çap"       :value="fmtKm(physical?.diameterKm) + '  (' + (physical?.diameterEarth ?? '?') + '× Dünya)'" />
            <InfoRow label="Yoğunluk"  :value="(physical?.densityGcm3 ?? '?') + ' g/cm³'" />
            <InfoRow label="Yerçekimi" :value="(physical?.gravity ?? '?') + ' m/s²'" :color="gravColor" />
            <InfoRow label="Eksen Eğ." :value="(physical?.axialTiltDeg ?? '?') + '°'" />
            <InfoRow label="Gün Süresi" :value="fmtDayLen(thermal?.dayLengthSec)" />
          </div>

          <div class="stat-group">
            <div class="stat-group__title hud-label">ATMOSFER</div>
            <InfoRow label="Tip"      :value="atmos?.name ?? '—'" :color="atmos?.color ?? 'var(--text-dim)'" />
            <InfoRow label="Kalınlık" :value="(atmos?.thickness ?? 0) + '×'" />
            <InfoRow label="Oksijen"  :value="((atmos?.oxygenRatio ?? 0) * 100).toFixed(1) + '%'" :color="oxyColor" />
            <InfoRow label="Basınç"   :value="(atmos?.pressureAtm ?? 0) + ' atm'" />
            <div v-if="atmos?.toxicDamage" class="warn-box hud-label">☣ TOKSİK ATMOSFER</div>
          </div>

          <div class="stat-group">
            <div class="stat-group__title hud-label">SICAKLIK</div>
            <div class="temp-scale">
              <div class="temp-scale__track">
                <div class="temp-scale__span" :style="tempSpanStyle" />
                <div class="temp-scale__now" :style="{ left: tempPct(worldStore.temperature) + '%' }" />
              </div>
              <div class="temp-scale__ends hud-label">
                <span style="color:#90caf9">{{ Math.round(thermal?.tempNightMin ?? 0) }}°</span>
                <span style="color:#ff5722">{{ Math.round(thermal?.tempDayMax ?? 0) }}°</span>
              </div>
            </div>
            <InfoRow label="Taban"   :value="(thermal?.baseTemp ?? 0) + '°C'" />
            <InfoRow label="Salınım" :value="'±' + ((thermal?.tempSwing ?? 0) / 2).toFixed(0) + '°C'" />
          </div>

          <div class="stat-group">
            <div class="stat-group__title hud-label">RADYASYON</div>
            <InfoRow label="Seviye" :value="rad?.label ?? '—'" :color="radColor" />
            <InfoRow label="Doz"    :value="(rad?.svPerDay ?? 0).toFixed(3) + ' Sv/gün'" />
          </div>
        </div>
      </template>

      <!-- ── Yıldız ── -->
      <template v-else>
        <div class="visual-col">
          <StarVisual :star="star" :size="196" />
          <div class="visual-caption hud-label" :style="{ color: starColor }">{{ star?.name ?? '—' }}</div>
          <div class="visual-sub hud-label">SINIF {{ star?.spectral ?? '?' }}</div>
        </div>

        <div class="stat-col">
          <div class="stat-group">
            <div class="stat-group__title hud-label">YILDIZ</div>
            <InfoRow label="Tip"       :value="star?.name ?? '—'" :color="starColor" />
            <InfoRow label="Sınıf"     :value="star?.spectral ?? '?'" />
            <InfoRow label="Parlaklık" :value="(star?.luminosity ?? 0) + ' L☉'" />
            <InfoRow label="Yüz. Sıc." :value="(star?.surfaceTemp ?? 0) + ' K'" />
          </div>

          <div class="stat-group">
            <div class="stat-group__title hud-label">YÖRÜNGE</div>
            <InfoRow label="Mesafe" :value="(orbit?.distanceAU ?? 0) + ' AU'" />
            <InfoRow label="Yıl"    :value="(orbit?.orbitalYears ?? 0) + ' Dünya yılı'" />
            <InfoRow label="Konum"  :value="hz.inside ? 'YAŞANABİLİR KUŞAK' : (hz.tooClose ? 'KUŞAĞA ÇOK YAKIN' : 'KUŞAĞIN DIŞINDA')"
              :color="hz.inside ? 'var(--green)' : 'var(--orange)'" />
          </div>

          <div class="stat-group">
            <div class="stat-group__title hud-label">YAŞANABİLİR KUŞAK</div>
            <div class="hz-bar">
              <div class="hz-bar__band" :style="{ left: hz.bandLeft + '%', width: hz.bandWidth + '%' }" />
              <div class="hz-bar__star" />
              <div class="hz-bar__planet" :style="{ left: hz.markerLeft + '%' }" :title="orbit?.distanceAU + ' AU'" />
            </div>
            <div class="hz-legend hud-label">
              <span>★ yıldız</span>
              <span style="color:var(--green)">■ kuşak</span>
              <span style="color:var(--cyan)">● gezegen</span>
            </div>
          </div>

          <div class="stat-group">
            <div class="stat-group__title hud-label">ETKİ</div>
            <InfoRow label="Radyasyon" :value="rad?.label ?? '—'" :color="radColor" />
            <InfoRow label="O₂ Tüketim" :value="'×' + (worldStore.planetEffects?.oxygenDrainMult ?? 1)" />
            <InfoRow label="Enerji"     :value="'×' + (worldStore.planetEffects?.gravityEnergyMult ?? 1)" />
          </div>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useWorldStore } from '@/stores/worldStore.js'
import { useUiStore }    from '@/stores/uiStore.js'
import { STAR_TYPES }    from '@/game/world/PlanetGenerator.js'
import { climateOf }     from '@/game/engine/renderers/CelestialRenderer.js'
import PlanetVisual from '@/components/hud/visuals/PlanetVisual.vue'
import StarVisual   from '@/components/hud/visuals/StarVisual.vue'
import InfoRow      from '@/components/hud/InfoRow.vue'

const worldStore = useWorldStore()
const ui         = useUiStore()

const tab = defineModel('tab', { default: 'planet' })

const star     = computed(() => worldStore.starType)
const physical = computed(() => worldStore.planetPhysical)
const atmos    = computed(() => worldStore.planetAtmos)
const orbit    = computed(() => worldStore.planetOrbit)
const thermal  = computed(() => worldStore.planetThermal)
const rad      = computed(() => worldStore.planetRad)

const starColor = computed(() => star.value?.color ?? 'var(--cyan)')
const climate   = computed(() => climateOf(worldStore.planet))

const CLIMATE_COLOR = {
  MOLTEN: '#ff6a22', SCORCHED: '#ff9040', DESERT: '#d8a45c',
  TEMPERATE: '#6fcf7f', ARID: '#c0a070', TUNDRA: '#9fc4dd', GLACIAL: '#dff0ff',
}
const climateColor = computed(() => CLIMATE_COLOR[climate.value.key] ?? 'var(--cyan)')

const gravColor = computed(() => {
  const g = physical.value?.gravityEarth ?? 1
  if (g > 1.5) return '#ff5722'
  if (g > 1.1) return 'var(--yellow)'
  if (g < 0.6) return '#90caf9'
  return 'var(--cyan)'
})

const oxyColor = computed(() => {
  const o = atmos.value?.oxygenRatio ?? 0
  if (o >= 0.18) return '#4caf50'
  if (o >= 0.08) return 'var(--yellow)'
  return '#ff5722'
})

const radColor = computed(() => {
  const l = rad.value?.label
  if (l === 'ÖLÜMCÜL')   return '#ff1744'
  if (l === 'TEHLİKELİ') return '#ff5722'
  if (l === 'YÜKSEK')    return 'var(--yellow)'
  if (l === 'ORTA')      return 'var(--cyan)'
  return '#4caf50'
})

// Yaşanabilir kuşak şeridi — ölçek kuşağın 2.6 katına kadar uzanır
const hz = computed(() => {
  const def = STAR_TYPES[star.value?.type]
  const d   = orbit.value?.distanceAU ?? 0
  if (!def) return { bandLeft: 0, bandWidth: 0, markerLeft: 0, inside: false, tooClose: false }

  const [lo, hi] = def.habitableZone
  const scale = Math.max(hi * 2.6, d * 1.15)
  const pct = (v) => Math.max(0, Math.min(100, (v / scale) * 100))

  return {
    bandLeft:   pct(lo),
    bandWidth:  Math.max(2, pct(hi) - pct(lo)),
    markerLeft: pct(d),
    inside:     d >= lo && d <= hi,
    tooClose:   d < lo,
  }
})

const tempSpanStyle = computed(() => ({
  left:  tempPct(thermal.value?.tempNightMin ?? 0) + '%',
  width: Math.max(2, tempPct(thermal.value?.tempDayMax ?? 0) - tempPct(thermal.value?.tempNightMin ?? 0)) + '%',
}))

/** -150°C … +250°C aralığını yüzdeye eşler */
function tempPct(v) {
  return Math.max(0, Math.min(100, ((v + 150) / 400) * 100))
}

function fmtKm(km) {
  if (!km) return '—'
  return km >= 10000 ? (km / 1000).toFixed(1) + ' bin km' : km.toLocaleString('tr') + ' km'
}

function fmtDayLen(secs) {
  if (!secs) return '—'
  const mins = secs / 60
  return mins < 60 ? mins.toFixed(0) + ' dk' : (mins / 60).toFixed(1) + ' sa'
}
</script>

<style scoped>
.system-tray {
  right: 12px;
  width: 520px;
}

.tabs { display: flex; gap: 4px; margin-left: 14px; }
.tab {
  font-family: var(--font-hud);
  font-size: 7.5px;
  letter-spacing: 1.6px;
  padding: 4px 10px;
  background: transparent;
  border: 1px solid var(--border);
  color: var(--text-dim);
  cursor: pointer;
}
.tab:hover { color: var(--cyan); }
.tab--on {
  color: var(--cyan);
  border-color: var(--cyan);
  background: rgba(0,229,255,0.10);
}

.system-body { display: flex; gap: 16px; }

.visual-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  flex-shrink: 0;
  padding-top: 4px;
}
.visual-caption { font-size: 10px; letter-spacing: 2.4px; margin-top: 4px; }
.visual-sub     { font-size: 7px; color: var(--text-dim); letter-spacing: 1.6px; }

.stat-col { flex: 1; display: flex; flex-direction: column; gap: 10px; min-width: 0; }

.stat-group__title {
  font-size: 6.5px;
  color: var(--cyan-dim);
  letter-spacing: 2px;
  margin-bottom: 3px;
  padding-bottom: 2px;
  border-bottom: 1px solid var(--border);
}

.warn-box {
  font-size: 7.5px;
  color: #aacc00;
  border: 1px solid rgba(170,204,0,0.4);
  padding: 3px 6px;
  margin-top: 4px;
  text-align: center;
}

/* Sıcaklık ölçeği */
.temp-scale { margin: 2px 0 5px; }
.temp-scale__track {
  position: relative;
  height: 5px;
  background: linear-gradient(90deg, #1d3a5c, #2b6e9e, #3f7f5a, #b08a3a, #b04a20);
  overflow: hidden;
}
.temp-scale__span {
  position: absolute; top: 0; bottom: 0;
  background: rgba(255,255,255,0.28);
  border-left: 1px solid rgba(255,255,255,0.5);
  border-right: 1px solid rgba(255,255,255,0.5);
}
.temp-scale__now {
  position: absolute; top: -2px;
  width: 2px; height: 9px;
  background: var(--cyan);
  box-shadow: 0 0 6px var(--cyan);
  transform: translateX(-1px);
}
.temp-scale__ends {
  display: flex; justify-content: space-between;
  font-size: 6.5px; margin-top: 2px;
}

/* Yaşanabilir kuşak */
.hz-bar {
  position: relative;
  height: 12px;
  margin: 4px 0 4px;
  background: linear-gradient(90deg, rgba(255,255,255,0.06), transparent);
  border-bottom: 1px solid var(--border);
}
.hz-bar__band {
  position: absolute; top: 3px; bottom: 3px;
  background: rgba(0,230,118,0.30);
  border-left: 1px solid var(--green);
  border-right: 1px solid var(--green);
}
.hz-bar__star {
  position: absolute; left: 0; top: 1px;
  width: 5px; height: 10px;
  background: radial-gradient(circle, #fff, rgba(255,220,120,0.2));
  border-radius: 50%;
}
.hz-bar__planet {
  position: absolute; top: 3px;
  width: 6px; height: 6px;
  margin-left: -3px;
  border-radius: 50%;
  background: var(--cyan);
  box-shadow: 0 0 8px var(--cyan);
}
.hz-legend {
  display: flex; gap: 10px;
  font-size: 6px; color: var(--text-dim); letter-spacing: 0.8px;
}
</style>
