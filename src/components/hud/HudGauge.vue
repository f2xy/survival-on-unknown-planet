<template>
  <div
    class="gauge"
    :class="{ 'gauge--danger': danger }"
    @mouseenter="showTip"
    @mouseleave="tip = null"
  >
    <span class="gauge__icon">{{ icon }}</span>
    <span class="gauge__bar">
      <span class="gauge__fill" :style="{ width: pct + '%', background: color, boxShadow: '0 0 6px ' + color }" />
    </span>

    <teleport to="body">
      <div v-if="tip" class="hud-tip" :style="{ left: tip.x + 'px', top: tip.y + 'px' }">
        <div class="hud-tip__title" :style="{ color }">{{ label }}</div>
        <div class="hud-tip__row">{{ text }}</div>
        <div v-if="hint" class="hud-tip__hint">{{ hint }}</div>
      </div>
    </teleport>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'

const props = defineProps({
  icon:  { type: String, default: '◆' },
  label: { type: String, default: '' },
  text:  { type: String, default: '' },
  hint:  { type: String, default: '' },
  value: { type: Number, default: 0 },
  max:   { type: Number, default: 100 },
  color: { type: String, default: 'var(--cyan)' },
  danger: { type: Boolean, default: false },
})

const tip = ref(null)

const pct = computed(() => {
  if (!props.max) return 0
  return Math.max(0, Math.min(100, (props.value / props.max) * 100))
})

function showTip(e) {
  const rect = e.currentTarget.getBoundingClientRect()
  tip.value = { x: rect.left, y: rect.bottom + 6 }
}
</script>

<style scoped>
.gauge {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 4px 7px;
  border: 1px solid transparent;
  cursor: default;
}
.gauge:hover { border-color: var(--border); background: var(--cyan-faint); }

.gauge__icon { font-size: 12px; line-height: 1; }

.gauge__bar {
  width: 46px;
  height: 4px;
  background: rgba(0,0,0,0.6);
  overflow: hidden;
}

.gauge__fill { display: block; height: 100%; transition: width 0.35s ease; }

.gauge--danger { animation: bar-pulse 1.2s ease-in-out infinite; }
</style>
