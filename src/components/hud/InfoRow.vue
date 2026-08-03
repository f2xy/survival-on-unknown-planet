<template>
  <div class="info-row">
    <span class="info-row__label hud-label">{{ label }}</span>
    <span class="info-row__value hud-label" :style="color ? { color } : {}">
      <slot>{{ value }}</slot>
    </span>
  </div>
</template>

<script setup>
defineProps({
  label: { type: String, default: '' },
  value: { type: [String, Number], default: '' },
  color: { type: String, default: '' },
})
</script>

<style scoped>
.info-row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 8px;
  padding: 2px 0;
  border-bottom: 1px solid rgba(0,229,255,0.06);
}
.info-row__label { font-size: 7px; color: var(--text-dim); flex-shrink: 0; }
.info-row__value { font-size: 8.5px; color: var(--text-primary); text-align: right; }
</style>
