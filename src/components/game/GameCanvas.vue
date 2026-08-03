<template>
  <div class="game-canvas-wrapper">
    <canvas ref="canvas" class="game-canvas" :style="{ cursor: cursorStyle }" />

    <!-- Deploy modu banner -->
    <transition name="slide-up">
      <div v-if="gameStore.isDeploy" class="deploy-banner">
        <span class="ping-dot ping-dot--orange" />
        <span class="hud-label">HEDEF SEÇ — Bir kaynak noktasına tıklayın</span>
        <button class="hud-btn hud-btn--danger deploy-cancel" @click="gameStore.cancelDeploy">İPTAL</button>
      </div>
    </transition>

    <!-- Zoom göstergesi -->
    <transition name="fade-zoom">
      <div v-if="showZoomHint" class="zoom-indicator hud-label">
        {{ Math.round(zoomLevel * 100) }}%
      </div>
    </transition>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, watch } from 'vue'
import { useGameStore, GAME_STATE } from '@/stores/gameStore.js'
import { useWorldStore }     from '@/stores/worldStore.js'
import { useBaseStore }      from '@/stores/baseStore.js'
import { useRoverStore }     from '@/stores/roverStore.js'
import { useInventoryStore } from '@/stores/inventoryStore.js'
import { GameLoop }    from '@/game/engine/GameLoop.js'
import { Renderer }    from '@/game/engine/Renderer.js'
import { InputHandler } from '@/game/engine/InputHandler.js'
import { cameraState } from '@/game/engine/CameraState.js'
import { ROVER_STATUS } from '@/game/systems/RoverSystem.js'
import { useUiStore, PANEL } from '@/stores/uiStore.js'
import { music } from '@/game/audio/AmbientMusic.js'
import { sfx }   from '@/game/audio/Sfx.js'

const canvas      = ref(null)
const gameStore   = useGameStore()
const worldStore  = useWorldStore()
const baseStore   = useBaseStore()
const roverStore  = useRoverStore()
const inventoryStore = useInventoryStore()
const ui             = useUiStore()

let loop     = null
let renderer = null
let input    = null
let saveInterval = null

// Hover durumu (reaktif değil — her frame güncellenir)
let hoveredBuildingId = null
let hoveredNodeId     = null

const POWER_ALARM_SEC = 12
let alarmTimer = 0

// İmleç ve zoom göstergesi
const cursorStyle = ref('default')
const zoomLevel   = ref(1.0)
const showZoomHint = ref(false)
let zoomHintTimeout = null

function flashZoomHint(zoom) {
  zoomLevel.value = zoom
  showZoomHint.value = true
  clearTimeout(zoomHintTimeout)
  zoomHintTimeout = setTimeout(() => { showZoomHint.value = false }, 1200)
}

// ── Güncelleme mantığı ──
function update(delta) {
  if (gameStore.isInMenu) return

  // ── Kamera — duraklamada da aktif ──

  // Hover tespiti (her frame)
  const mx = input.mouse.x
  const my = input.mouse.y
  if (!gameStore.isPaused && !gameStore.isInMenu) {
    const hNode = renderer.findNodeAtScreen(mx, my, worldStore.getNodeList())
    hoveredNodeId     = hNode?.id ?? null
    const hBuilding   = hoveredNodeId ? null : renderer.findBuildingAtScreen(mx, my, baseStore.buildings)
    hoveredBuildingId = hBuilding?.id ?? null
  } else {
    hoveredNodeId = null; hoveredBuildingId = null
  }

  // İmleç stili
  cursorStyle.value = input.isDragging ? 'grabbing'
    : gameStore.isDeploy             ? 'cell'
    : (hoveredNodeId || hoveredBuildingId) ? 'pointer'
    : 'default'

  // Minimap navigasyon talebi
  if (cameraState.navigateTo) {
    renderer.centerOn(cameraState.navigateTo.tx, cameraState.navigateTo.ty)
    cameraState.navigateTo = null
  }

  // Fare sürükleme pan (sağ/orta tık)
  const { dx: ddx, dy: ddy } = input.consumeDragDelta()
  if (ddx !== 0 || ddy !== 0) renderer.pan(ddx / renderer.zoom, ddy / renderer.zoom)

  // Fare tekerleği zoom
  const wheel = input.consumeWheelDelta()
  if (wheel !== 0) {
    renderer.applyZoom(wheel, input.mouse.x, input.mouse.y)
    flashZoomHint(renderer.zoom)
  }

  // Klavye / kenar kaydırma pan (hız zoom'a göre sabitlenir)
  const { dx, dy } = input.cameraDelta
  if (dx !== 0 || dy !== 0) renderer.pan(dx * delta / renderer.zoom, dy * delta / renderer.zoom)

  if (gameStore.isPaused) return

  // ── Oyun mantığı ──

  // Bina inşaat ilerlemesi
  baseStore.updateConstruction(delta)

  // Rover tick
  roverStore.tick(delta)

  // Gece/gündüz
  worldStore.updateTime(delta)
  music.setDarkness(worldStore.darknessLevel)

  // Güç açığı alarmı — sürekli ötmemesi için aralıklı
  alarmTimer += delta
  if (alarmTimer >= POWER_ALARM_SEC) {
    alarmTimer = 0
    if (baseStore.powerBalance - roverStore.totalPowerDraw < 0) sfx('power.alarm', 0)
  }

  // Deploy modu: tıklamayı kontrol et
  if (gameStore.isDeploy) {
    const click = input.consumeClick()
    if (click) {
      const nodes = worldStore.getNodeList()
      const node  = renderer.findNodeAtScreen(click.x, click.y, nodes)
      if (node) {
        const roverId = gameStore.pendingDeployRoverId
        roverStore.deploy(roverId, node.id)
        gameStore.cancelDeploy()
      }
    }
    return
  }

  // Normal mod: bina tıklaması
  if (gameStore.isPlaying) {
    const click = input.consumeClick()
    if (click) {
      const building = renderer.findBuildingAtScreen(click.x, click.y, baseStore.buildings)
      baseStore.selectedBuilding = building ?? null
    }
  }
}

// ── Rover ekran pozisyonları ──
// Boşta roverlar üste üste binmesin diye küçük ofsetler
const IDLE_OFFSETS = [
  { dx:  0.6, dy: -0.6 }, { dx: -0.6, dy:  0.6 },
  { dx:  0.6, dy:  0.6 }, { dx: -0.6, dy: -0.6 },
  { dx:  0.0, dy: -0.8 }, { dx:  0.0, dy:  0.8 },
]

function computeRoverPositions() {
  const { tx: bx, ty: by } = baseStore.getCorePosition()
  const nodes = worldStore.resourceNodes
  let idleIdx = 0

  return roverStore.rovers.map(rover => {
    if (rover.status === ROVER_STATUS.DESTROYED || rover.status === ROVER_STATUS.BUILDING) {
      return { tx: bx, ty: by }
    }

    // Görev yok veya üste konuşlanmış
    if (!rover.mission ||
        rover.status === ROVER_STATUS.IDLE ||
        rover.status === ROVER_STATUS.DAMAGED) {
      const off = IDLE_OFFSETS[idleIdx++ % IDLE_OFFSETS.length]
      return { tx: bx + off.dx, ty: by + off.dy }
    }

    const node = nodes[rover.mission.nodeId]
    if (!node) return { tx: bx, ty: by }

    const t = rover.mission.travelProgress / 100

    if (rover.status === ROVER_STATUS.DEPLOYING) {
      return { tx: bx + (node.tx - bx) * t, ty: by + (node.ty - by) * t }
    }
    if (rover.status === ROVER_STATUS.COLLECTING) {
      return { tx: node.tx, ty: node.ty }
    }
    if (rover.status === ROVER_STATUS.RETURNING) {
      return { tx: node.tx + (bx - node.tx) * t, ty: node.ty + (by - node.ty) * t }
    }

    return { tx: bx, ty: by }
  })
}

// ── Render mantığı ──
function render(delta, tick) {
  if (!renderer || !worldStore.map) return

  const nodes    = worldStore.getNodeList()
  const darkness = worldStore.darknessLevel
  const phase    = worldStore.currentPhase?.key ?? 'DAY'

  renderer.clear()
  renderer.drawMap(worldStore.map, tick)
  renderer.drawResourceNodes(nodes, tick, gameStore.isDeploy, hoveredNodeId)
  renderer.drawConnections(baseStore.buildings, baseStore.connections, tick)
  renderer.drawBuildings(baseStore.buildings, baseStore.connectedIds, tick, baseStore.selectedBuilding?.id ?? null, hoveredBuildingId)
  renderer.drawRovers(roverStore.rovers, computeRoverPositions(), tick)
  renderer.drawGrade(darkness, phase)
  renderer.drawLights(baseStore.buildings, baseStore.connectedIds, nodes, darkness)
  renderer.drawFog(darkness, phase)
}

// ── Klavye kısayolları ──
function handleKey(e) {
  if (gameStore.isInMenu) return
  if (e.code === 'Escape') {
    if (gameStore.isDeploy)      gameStore.cancelDeploy()
    else if (ui.openPanel)       ui.close()
    else if (gameStore.isPaused) gameStore.resume()
    else gameStore.pause()
  }
  if (e.code === 'KeyB' && gameStore.isPlaying) ui.toggle(PANEL.BUILD)
  if (e.code === 'KeyM' && gameStore.isPlaying) ui.toggle(PANEL.MAP)
  if (e.code === 'KeyR' && gameStore.isPlaying) ui.toggle(PANEL.ROVERS)
  if (e.code === 'F5')  { e.preventDefault(); gameStore.saveGame() }
  if (e.code === 'Home' && renderer) {
    const pos = baseStore.getCorePosition()
    renderer.centerOn(pos.tx, pos.ty)
  }
}

function resizeCanvas() {
  if (!canvas.value || !renderer) return
  renderer.resize(canvas.value.clientWidth, canvas.value.clientHeight)
}

onMounted(() => {
  renderer = new Renderer(canvas.value)
  resizeCanvas()

  const pos = baseStore.getCorePosition()
  renderer.centerOn(pos.tx, pos.ty)

  input = new InputHandler()
  input.attach()
  input.attachCanvas(canvas.value)

  loop = new GameLoop(update, render)
  loop.start()

  window.addEventListener('keydown', handleKey)
  window.addEventListener('resize',  resizeCanvas)

  saveInterval = setInterval(() => {
    if (gameStore.isPlaying) gameStore.saveGame()
  }, 60_000)
})

onUnmounted(() => {
  loop?.stop()
  input?.detach()
  window.removeEventListener('keydown', handleKey)
  window.removeEventListener('resize',  resizeCanvas)
  clearTimeout(zoomHintTimeout)
  if (saveInterval) clearInterval(saveInterval)
})

watch(() => baseStore.buildings.length, (len) => {
  if (len > 0 && renderer) {
    const pos = baseStore.getCorePosition()
    renderer.centerOn(pos.tx, pos.ty)
  }
})

watch(() => gameStore.state, (s) => {
  if (s === GAME_STATE.PLAYING) loop?.start()
  else if (s === GAME_STATE.PAUSED) loop?.stop()
})
</script>

<style scoped>
.game-canvas-wrapper {
  position: absolute;
  inset: 0;
  z-index: 1;
}

.game-canvas {
  display: block;
  width: 100%;
  height: 100%;
}

.deploy-banner {
  position: absolute;
  top: 16px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 20px;
  background: var(--bg-panel);
  border: 1px solid var(--orange-glow);
  backdrop-filter: blur(6px);
  z-index: 200;
  animation: deploy-pulse 1.5s ease-in-out infinite;
}

@keyframes deploy-pulse {
  0%, 100% { border-color: var(--orange-glow); }
  50%       { border-color: var(--orange); }
}

.deploy-cancel {
  padding: 4px 12px;
  font-size: 9px;
}

/* Zoom göstergesi */
.zoom-indicator {
  position: absolute;
  bottom: 80px;
  left: 50%;
  transform: translateX(-50%);
  padding: 4px 12px;
  background: rgba(0,10,20,0.75);
  border: 1px solid var(--border);
  font-size: 11px;
  letter-spacing: 2px;
  pointer-events: none;
}

.fade-zoom-enter-active,
.fade-zoom-leave-active { transition: opacity 0.2s; }
.fade-zoom-enter-from,
.fade-zoom-leave-to     { opacity: 0; }
</style>
