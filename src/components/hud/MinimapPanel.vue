<template>
  <div class="hud-tray hud-tray--bottom map-tray">
    <div class="hud-tray__head">
      <span class="ping-dot" />
      <span class="hud-tray__title">Saha Haritası</span>
      <span class="head-hint hud-label">Tıkla → kamerayı taşı</span>
      <button class="hud-tray__close" @click="ui.close()">✕</button>
    </div>

    <div class="hud-tray__body map-body">
      <canvas
        ref="mapCanvas"
        class="map-canvas"
        :width="CANVAS_SIZE"
        :height="CANVAS_SIZE"
        @click="onMinimapClick"
      />

      <div class="map-side">
        <div class="legend">
          <span class="legend__item"><span class="dot dot--cyan" />Bina</span>
          <span class="legend__item"><span class="dot dot--gold" />Kaynak</span>
          <span class="legend__item"><span class="dot dot--view" />Görüş</span>
        </div>

        <button class="hud-btn map-btn" @click="goHome">◎ ÜSSE DÖN</button>

        <div class="map-stats">
          <div class="map-stat hud-label">
            <span>YAPI</span><b>{{ baseStore.buildings.length }}</b>
          </div>
          <div class="map-stat hud-label">
            <span>YATAK</span><b>{{ activeNodes }}</b>
          </div>
          <div class="map-stat hud-label">
            <span>HARİTA</span><b>{{ mapW }}×{{ mapH }}</b>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useWorldStore } from '@/stores/worldStore.js'
import { useBaseStore }  from '@/stores/baseStore.js'
import { useUiStore }    from '@/stores/uiStore.js'
import { tileById }      from '@/game/world/TileTypes.js'
import { ISO }           from '@/game/utils/IsometricUtils.js'
import { cameraState }   from '@/game/engine/CameraState.js'

const CANVAS_SIZE = 236

const worldStore = useWorldStore()
const baseStore  = useBaseStore()
const ui         = useUiStore()
const mapCanvas  = ref(null)

const mapW = computed(() => worldStore.map?.width ?? 64)
const mapH = computed(() => worldStore.map?.height ?? 64)
const scale = computed(() => CANVAS_SIZE / mapW.value)

const activeNodes = computed(() => worldStore.getNodeList().filter(n => n.remaining > 0).length)

let tileCache = null
let rafId     = null

function buildTileCache() {
  if (!worldStore.map) { tileCache = null; return }
  const { tiles, width, height } = worldStore.map
  const s = CANVAS_SIZE / width
  const off = document.createElement('canvas')
  off.width = off.height = CANVAS_SIZE
  const octx = off.getContext('2d')
  for (let ty = 0; ty < height; ty++) {
    for (let tx = 0; tx < width; tx++) {
      octx.fillStyle = tileById(tiles[ty][tx]).color
      octx.fillRect(tx * s, ty * s, s + 0.5, s + 0.5)
    }
  }
  tileCache = off
}

watch(() => worldStore.map, buildTileCache, { immediate: true })

function renderMinimap() {
  rafId = requestAnimationFrame(renderMinimap)
  if (!mapCanvas.value || !tileCache) return

  const ctx = mapCanvas.value.getContext('2d')
  const s = scale.value
  ctx.drawImage(tileCache, 0, 0)

  ctx.fillStyle = '#ffd700'
  for (const n of worldStore.getNodeList()) {
    if (n.remaining <= 0) continue
    ctx.fillRect(n.tx * s - 1, n.ty * s - 1, 2.5, 2.5)
  }

  ctx.fillStyle = '#00e5ff'
  ctx.shadowColor = '#00e5ff'
  ctx.shadowBlur = 4
  for (const b of baseStore.buildings) {
    ctx.fillRect(b.tx * s - 1.5, b.ty * s - 1.5, 4, 4)
  }
  ctx.shadowBlur = 0

  if (cameraState.canvasWidth > 0) {
    const cw = cameraState.canvasWidth, ch = cameraState.canvasHeight
    const cx = cw / 2, cy = ch / 2, z = cameraState.zoom
    const pts = [[0, 0], [cw, 0], [cw, ch], [0, ch]].map(([sx, sy]) => {
      const t = ISO.toTile((sx - cx) / z + cx, (sy - cy) / z + cy, cameraState.x, cameraState.y)
      return [
        Math.max(0, Math.min(CANVAS_SIZE, t.tx * s)),
        Math.max(0, Math.min(CANVAS_SIZE, t.ty * s)),
      ]
    })
    ctx.beginPath()
    ctx.moveTo(pts[0][0], pts[0][1])
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1])
    ctx.closePath()
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.fillStyle = 'rgba(255,255,255,0.07)'
    ctx.fill()
  }
}

function onMinimapClick(e) {
  const rect = mapCanvas.value.getBoundingClientRect()
  const px = (e.clientX - rect.left) * (CANVAS_SIZE / rect.width)
  const py = (e.clientY - rect.top) * (CANVAS_SIZE / rect.height)
  cameraState.navigateTo = { tx: px / scale.value, ty: py / scale.value }
}

function goHome() {
  cameraState.navigateTo = baseStore.getCorePosition()
}

onMounted(() => { rafId = requestAnimationFrame(renderMinimap) })
onUnmounted(() => { if (rafId) cancelAnimationFrame(rafId) })
</script>

<style scoped>
.map-tray {
  left: 12px;
  width: 400px;
}

.head-hint { font-size: 7px; color: var(--text-dim); margin-left: 10px; }

.map-body { display: flex; gap: 14px; }

.map-canvas {
  display: block;
  width: 236px; height: 236px;
  border: 1px solid var(--border);
  cursor: crosshair;
  image-rendering: pixelated;
  flex-shrink: 0;
}

.map-side { flex: 1; display: flex; flex-direction: column; gap: 10px; }

.legend { display: flex; flex-direction: column; gap: 5px; }
.legend__item {
  display: flex; align-items: center; gap: 6px;
  font-family: var(--font-hud);
  font-size: 7px;
  color: var(--text-dim);
  letter-spacing: 1px;
}
.dot { width: 7px; height: 7px; border-radius: 50%; }
.dot--cyan { background: #00e5ff; box-shadow: 0 0 5px #00e5ff; }
.dot--gold { background: #ffd700; }
.dot--view { background: transparent; border: 1px solid rgba(255,255,255,0.85); border-radius: 0; }

.map-btn { width: 100%; padding: 7px; font-size: 8px; }

.map-stats { display: flex; flex-direction: column; gap: 3px; margin-top: auto; }
.map-stat {
  display: flex; justify-content: space-between;
  font-size: 7px; color: var(--text-dim);
  border-bottom: 1px solid rgba(0,229,255,0.08);
  padding-bottom: 2px;
}
.map-stat b { color: var(--cyan); font-size: 8px; }
</style>
