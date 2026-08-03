<template>
  <canvas
    ref="cv"
    class="building-preview"
    :width="size * dpr"
    :height="size * dpr"
    :style="{ width: size + 'px', height: size + 'px' }"
  />
</template>

<script setup>
import { ref, onMounted, onUnmounted, watch } from 'vue'
import { BuildingRenderer } from '@/game/engine/renderers/BuildingRenderer.js'
import { BUILDING_TYPES }   from '@/data/buildings.js'

const props = defineProps({
  type: { type: String, required: true },
  size: { type: Number, default: 78 },
  animated: { type: Boolean, default: true },
})

const cv  = ref(null)
const dpr = Math.min(2, window.devicePixelRatio || 1)

const TOP_MARGIN = 26   // anten / bacaların bina gövdesinin üstüne taşan payı
const FRAME_MS   = 33

let renderer = null
let rafId    = null
let t0       = 0
let last     = 0

function frame(ts) {
  rafId = requestAnimationFrame(frame)
  const el = cv.value
  if (!el) return
  const def = BUILDING_TYPES[props.type]
  if (!def) return
  if (!t0) t0 = ts
  if (props.animated && ts - last < FRAME_MS) return
  last = ts

  const ctx = el.getContext('2d')
  if (!renderer) renderer = new BuildingRenderer(ctx)
  renderer.ctx = ctx

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, props.size, props.size)

  const W = def.tileW, H = def.tileH
  const bh = def.drawH ?? 24

  const top    = -16 - bh - TOP_MARGIN
  const bottom = (W + H - 1) * 16 + 14
  const spanW  = (W + H) * 32
  const spanH  = bottom - top

  const s = Math.min(1.25, (props.size * 0.9) / spanW, (props.size * 0.9) / spanH)
  ctx.setTransform(dpr * s, 0, 0, dpr * s, 0, 0)

  const vw = props.size / s
  const camX = vw / 2 - (W - H) * 16
  const camY = vw / 2 - (top + bottom) / 2

  const building = { id: 'preview', type: props.type, tx: 0, ty: 0, constructProgress: 100, level: 1 }
  const tick = props.animated ? (ts - t0) / 16.7 : 40

  renderer.drawAll([building], new Set(['preview']), { x: camX, y: camY }, tick, null, null, null)

  // Seçili olmayan kartlar tek kare çizilip durur — tepside 5+ canvas döner
  if (!props.animated) { cancelAnimationFrame(rafId); rafId = null }
}

function start() { if (!rafId) rafId = requestAnimationFrame(frame) }

onMounted(start)
onUnmounted(() => { if (rafId) cancelAnimationFrame(rafId) })
watch(() => props.type, () => { t0 = 0; start() })
watch(() => props.animated, start)
</script>

<style scoped>
.building-preview { display: block; }
</style>
