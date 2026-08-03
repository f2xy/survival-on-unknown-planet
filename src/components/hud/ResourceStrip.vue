<template>
  <div class="res-strip">
    <button
      v-for="r in resources"
      :key="r.id"
      class="res-cell"
      :class="{ 'res-cell--empty': r.qty <= 0, 'res-cell--active': ui.resourceFocus === r.id && ui.isOpen(PANEL.RESOURCE) }"
      @click="ui.openResource(r.id)"
      @mouseenter="showTip($event, r)"
      @mouseleave="tip = null"
    >
      <span class="res-cell__icon">{{ r.icon }}</span>
      <span class="res-cell__bar">
        <span
          class="res-cell__fill"
          :style="{ width: r.pct + '%', background: r.color, boxShadow: '0 0 6px ' + r.color }"
        />
      </span>
    </button>

    <teleport to="body">
      <div v-if="tip" class="hud-tip" :style="{ left: tip.x + 'px', top: tip.y + 'px' }">
        <div class="hud-tip__title" :style="{ color: tip.color }">{{ tip.name }}</div>
        <div class="hud-tip__row">{{ tip.qty }} <span style="opacity:.45">/ {{ tip.max }}</span></div>
        <div class="hud-tip__hint">Tıkla → detay</div>
      </div>
    </teleport>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useInventoryStore } from '@/stores/inventoryStore.js'
import { useUiStore, PANEL } from '@/stores/uiStore.js'
import { ALL_RESOURCE_TYPES } from '@/data/balance.js'
import { getItemIcon, getItemName, getItemColor, getItemMaxStack } from '@/data/items.js'

const inventory = useInventoryStore()
const ui        = useUiStore()

const tip = ref(null)

const resources = computed(() => {
  const inv   = inventory.items
  const extra = Object.keys(inv).filter(id => !ALL_RESOURCE_TYPES.includes(id))
  return [...ALL_RESOURCE_TYPES, ...extra].map(id => {
    const qty = Math.floor(inv[id] ?? 0)
    const max = getItemMaxStack(id)
    return {
      id,
      qty,
      max,
      icon:  getItemIcon(id),
      name:  getItemName(id),
      color: getItemColor(id),
      pct:   Math.max(0, Math.min(100, (qty / max) * 100)),
    }
  })
})

function showTip(e, r) {
  const rect = e.currentTarget.getBoundingClientRect()
  tip.value = { x: rect.left, y: rect.bottom + 6, name: r.name, qty: r.qty, max: r.max, color: r.color }
}
</script>

<style scoped>
.res-strip {
  display: flex;
  align-items: center;
  gap: 3px;
}

.res-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  width: 38px;
  padding: 4px 2px 3px;
  background: transparent;
  border: 1px solid transparent;
  cursor: pointer;
  transition: background 0.15s, border-color 0.15s;
}
.res-cell:hover {
  background: var(--cyan-faint);
  border-color: var(--border);
}
.res-cell--active {
  background: rgba(0,229,255,0.12);
  border-color: var(--cyan);
}
.res-cell--empty { opacity: 0.38; }

.res-cell__icon {
  font-size: 14px;
  line-height: 1;
}

.res-cell__bar {
  width: 100%;
  height: 3px;
  background: rgba(0,0,0,0.6);
  overflow: hidden;
}

.res-cell__fill {
  display: block;
  height: 100%;
  transition: width 0.35s ease;
}
</style>
