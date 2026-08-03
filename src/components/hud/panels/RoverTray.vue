<template>
  <div class="hud-tray hud-tray--bottom rover-tray">
    <div class="hud-tray__head">
      <span class="ping-dot" :class="roverStore.activeRovers.length ? '' : 'ping-dot--orange'" />
      <span class="hud-tray__title">Rover Filosu</span>
      <span class="head-hint hud-label">
        <template v-if="baseStore.computerRepaired">
          {{ aliveCount }}/{{ baseStore.maxRovers }} · <span style="color:var(--green)">OTONOM</span>
        </template>
        <template v-else>{{ aliveCount }} ROVER · MANUEL</template>
      </span>
      <button class="hud-tray__close" @click="ui.close()">✕</button>
    </div>

    <div class="hud-tray__body rover-body">
      <div
        v-for="rover in roverStore.rovers"
        :key="rover.id"
        class="rover-card"
        :class="[`rover-card--${rover.status}`, selectedRover?.id === rover.id ? 'rover-card--sel' : '']"
        @click="toggle(rover)"
      >
        <div class="rover-card__top">
          <span class="rover-card__icon">{{ ROVER_DEF.icon }}</span>
          <span class="hud-label rover-card__name">{{ rover.name }}</span>
        </div>

        <div class="rover-card__badge hud-label">{{ getRoverStatusLabel(rover.status) }}</div>

        <div v-if="showProgress(rover)" class="bar bar--progress">
          <div class="bar__fill" :style="{ width: roverProgress(rover) + '%' }" />
        </div>

        <div class="bar bar--health">
          <div
            class="bar__fill"
            :class="rover.health / rover.maxHealth < 0.3 ? 'fill-red' : 'fill-green'"
            :style="{ width: (rover.health / rover.maxHealth * 100) + '%' }"
          />
        </div>

        <div class="rover-card__foot hud-label">
          <span>Sv.{{ rover.level ?? 1 }}</span>
          <span v-if="onMission(rover)" style="color:var(--red)">⚡−{{ powerUse(rover) }}</span>
        </div>
      </div>

      <button class="rover-add" @click="$emit('openBuildRover')">
        <span class="rover-add__plus">＋</span>
        <span class="hud-label">ROVER ÜRET</span>
        <span class="rover-add__cost hud-label">
          <span v-for="(q, m) in ROVER_DEF.buildCost" :key="m">{{ getItemIcon(m) }}{{ q }}</span>
        </span>
      </button>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useBaseStore }  from '@/stores/baseStore.js'
import { useRoverStore } from '@/stores/roverStore.js'
import { useUiStore }    from '@/stores/uiStore.js'
import { ROVER_DEF }     from '@/data/balance.js'
import { getRoverStatusLabel } from '@/data/ui-labels.js'
import { getItemIcon }   from '@/data/items.js'

defineEmits(['openBuildRover'])

const baseStore  = useBaseStore()
const roverStore = useRoverStore()
const ui         = useUiStore()

const selectedRover = defineModel('selectedRover', { default: null })

const aliveCount = computed(() => roverStore.rovers.filter(r => r.status !== 'destroyed').length)

function toggle(rover) {
  selectedRover.value = selectedRover.value?.id === rover.id ? null : rover
}

function onMission(rover) {
  return ['deploying', 'collecting', 'returning'].includes(rover.status)
}

function powerUse(rover) {
  const levels = ROVER_DEF.levels
  return levels[Math.min(rover.level ?? 1, levels.length) - 1]?.powerUse ?? 4
}

function showProgress(rover) {
  return ['deploying', 'collecting', 'returning', 'building'].includes(rover.status)
}

function roverProgress(rover) {
  if (rover.status === 'building') return rover.buildProgress ?? 0
  if (!rover.mission) return 0
  if (rover.status === 'collecting') return rover.mission.collectProgress ?? 0
  return rover.mission.travelProgress ?? 0
}
</script>

<style scoped>
.rover-tray {
  left: 12px;
  width: min(720px, calc(100vw - 24px));
}

.head-hint { font-size: 7px; color: var(--text-dim); margin-left: 10px; }

.rover-body {
  display: flex;
  gap: 8px;
  padding: 10px;
  overflow-x: auto;
  max-height: none;
}

.rover-card {
  flex: 0 0 122px;
  padding: 8px;
  border: 1px solid var(--border);
  border-left: 2px solid var(--border);
  background: rgba(0,20,34,0.55);
  cursor: pointer;
  transition: background 0.15s, border-color 0.15s;
}
.rover-card:hover { background: rgba(0,229,255,0.08); }

.rover-card--idle      { border-left-color: var(--cyan-dim); }
.rover-card--deploying,
.rover-card--collecting,
.rover-card--returning { border-left-color: var(--green); }
.rover-card--damaged   { border-left-color: var(--orange); border-color: var(--orange-glow); }
.rover-card--destroyed { border-left-color: var(--red); opacity: 0.55; }
.rover-card--building  { border-left-color: rgba(0,229,255,0.3); }
.rover-card--sel {
  border-color: var(--cyan) !important;
  border-left-color: var(--cyan) !important;
  background: rgba(0,229,255,0.10) !important;
}

.rover-card__top { display: flex; align-items: center; gap: 6px; margin-bottom: 5px; }
.rover-card__icon { font-size: 15px; line-height: 1; }
.rover-card__name { font-size: 8px; color: var(--text-primary); }

.rover-card__badge {
  font-size: 6.5px;
  color: var(--cyan-dim);
  padding: 1px 4px;
  border: 1px solid rgba(0,229,255,0.15);
  display: inline-block;
  margin-bottom: 6px;
}

.bar { height: 4px; background: rgba(0,0,0,0.6); margin-bottom: 4px; overflow: hidden; }
.bar__fill { height: 100%; transition: width 0.3s; }
.bar--progress .bar__fill { background: var(--cyan); }
.fill-green { background: var(--green); }
.fill-red   { background: var(--red); }

.rover-card__foot {
  display: flex; justify-content: space-between;
  font-size: 6.5px; color: var(--text-dim);
}

.rover-add {
  flex: 0 0 108px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 5px;
  border: 1px dashed var(--border);
  background: transparent;
  color: var(--cyan-dim);
  cursor: pointer;
  transition: all 0.15s;
}
.rover-add:hover { border-color: var(--cyan); color: var(--cyan); background: var(--cyan-faint); }
.rover-add__plus { font-size: 20px; line-height: 1; }
.rover-add .hud-label { font-size: 7px; }
.rover-add__cost { display: flex; gap: 5px; color: var(--text-dim); font-size: 7px; }
</style>
