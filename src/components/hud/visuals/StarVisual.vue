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
import { drawStar } from '@/game/engine/renderers/CelestialRenderer.js'

const props = defineProps({
  star: { type: Object, default: null },
  size: { type: Number, default: 132 },
  animated: { type: Boolean, default: true },
})

const cv  = ref(null)
const dpr = Math.min(2, window.devicePixelRatio || 1)

const FRAME_MS = 33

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
  drawStar(ctx, props.size, props.size, props.star, props.animated ? (ts - t0) / 1000 : 0)
  if (!props.animated) { cancelAnimationFrame(rafId); rafId = null }
}

onMounted(() => { rafId = requestAnimationFrame(frame) })
onUnmounted(() => { if (rafId) cancelAnimationFrame(rafId) })
watch(() => props.star, () => { t0 = 0 })
</script>

<style scoped>
.celestial { display: block; }
</style>
