<template>
  <canvas
    ref="cv"
    class="celestial"
    :width="size * dpr"
    :height="size * dpr"
    :style="{ width: size + 'px', height: size + 'px' }"
  />
</template>

<script setup>
import { ref, onMounted, onUnmounted, watch } from 'vue'
import { drawPlanet } from '@/game/engine/renderers/CelestialRenderer.js'

const props = defineProps({
  planet: { type: Object, default: null },
  size: { type: Number, default: 148 },
  animated: { type: Boolean, default: true },
})

const cv  = ref(null)
const dpr = Math.min(2, window.devicePixelRatio || 1)

const FRAME_MS = 50   // küre eşlemesi pahalı, dönüş çok yavaş — 20 fps yeterli

let rafId = null
let t0    = 0
let last  = 0

function frame(ts) {
  rafId = requestAnimationFrame(frame)
  if (!cv.value) return
  if (!t0) t0 = ts
  if (props.animated && ts - last < FRAME_MS) return
  last = ts
  const ctx = cv.value.getContext('2d')
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  drawPlanet(ctx, props.size, props.size, props.planet, props.animated ? (ts - t0) / 1000 : 0)
  if (!props.animated) { cancelAnimationFrame(rafId); rafId = null }
}

onMounted(() => { rafId = requestAnimationFrame(frame) })
onUnmounted(() => { if (rafId) cancelAnimationFrame(rafId) })
watch(() => props.planet, () => { t0 = 0 })
</script>

<style scoped>
.celestial { display: block; }
</style>
