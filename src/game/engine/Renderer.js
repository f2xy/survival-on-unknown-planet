/**
 * Ana Renderer — alt renderer modüllerini koordine eder
 *
 * Sorumluluklar:
 *  - Canvas yönetimi (boyutlandırma, temizleme, kamera)
 *  - Zoom desteği (fare tekerleği ile, imlece doğru)
 *  - Alt rendererlara delege (MapRenderer, BuildingRenderer, ResourceRenderer)
 *  - Tıklama tespiti (PickingSystem) — zoom hesaba katılır
 *  - Atmosfer (gün/gece derecelendirmesi, ışık geçişi, ufuk sisi)
 *  - cameraState senkronizasyonu (MinimapPanel için)
 */

import { ISO } from '../utils/IsometricUtils.js'
import { MapRenderer }      from './renderers/MapRenderer.js'
import { BuildingRenderer, isoFootprint } from './renderers/BuildingRenderer.js'
import { ResourceRenderer }  from './renderers/ResourceRenderer.js'
import { RoverRenderer }     from './renderers/RoverRenderer.js'
import { PickingSystem }     from './renderers/PickingSystem.js'
import { cameraState }       from './CameraState.js'
import { grade, lightPass, fog } from './renderers/Atmosphere.js'
import { BUILDING_TYPES }    from '@/data/buildings.js'
import { RESOURCE_TYPES }    from '../world/ResourceNodes.js'

const MIN_ZOOM = 0.35
const MAX_ZOOM = 2.5

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas
    this.ctx    = canvas.getContext('2d')
    this.camera = { x: 0, y: 0 }
    this.zoom   = 1.0
    this._map   = null

    this.mapRenderer      = new MapRenderer(this.ctx)
    this.buildingRenderer = new BuildingRenderer(this.ctx)
    this.resourceRenderer = new ResourceRenderer(this.ctx)
    this.roverRenderer    = new RoverRenderer(this.ctx)
    this.pickingSystem    = new PickingSystem()
  }

  resize(w, h) {
    this.canvas.width  = w
    this.canvas.height = h
    this._sync()
  }

  centerOn(tx, ty) {
    const sc = ISO.toScreen(tx, ty)
    this.camera.x = this.canvas.width  / 2 - sc.x
    this.camera.y = this.canvas.height / 2 - sc.y
    this._sync()
  }

  pan(dx, dy) {
    this.camera.x += dx
    this.camera.y += dy
    this._sync()
  }

  /**
   * Fare tekerleği ile zoom — imlecin altındaki dünya noktası sabit kalır
   * @param {number} wheelDelta - pozitif → zoom out, negatif → zoom in
   * @param {number} mouseX     - ekran koordinatı
   * @param {number} mouseY     - ekran koordinatı
   */
  applyZoom(wheelDelta, mouseX, mouseY) {
    if (wheelDelta === 0) return
    const factor  = wheelDelta < 0 ? 1.12 : 0.9
    const newZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, this.zoom * factor))
    if (newZoom === this.zoom) return

    const cx = this.canvas.width  / 2
    const cy = this.canvas.height / 2
    const mx = mouseX ?? cx
    const my = mouseY ?? cy

    // İmleç altındaki nokta sabit kalsın:
    // new_cam = cam + (mouse - center) * (1/newZoom - 1/oldZoom)
    const ratio = 1 / newZoom - 1 / this.zoom
    this.camera.x += (mx - cx) * ratio
    this.camera.y += (my - cy) * ratio

    this.zoom = newZoom
    this._sync()
  }

  // ── Özel: cameraState senkronu (MinimapPanel için) ──
  _sync() {
    cameraState.x            = this.camera.x
    cameraState.y            = this.camera.y
    cameraState.zoom         = this.zoom
    cameraState.canvasWidth  = this.canvas.width
    cameraState.canvasHeight = this.canvas.height
  }

  // ── Zoom dönüşümü (ctx save/restore arasında kullan) ──
  _applyZoom() {
    const cx = this.canvas.width  / 2
    const cy = this.canvas.height / 2
    this.ctx.translate(cx, cy)
    this.ctx.scale(this.zoom, this.zoom)
    this.ctx.translate(-cx, -cy)
  }

  /**
   * Ekran koordinatını alt-renderer koordinatına çevir (zoom düzeltmesi)
   * Alt rendererlar camera offset'li "dünya ekranı" koordinatı kullanır.
   */
  _toDrawCoord(sx, sy) {
    const cx = this.canvas.width  / 2
    const cy = this.canvas.height / 2
    return {
      x: (sx - cx) / this.zoom + cx,
      y: (sy - cy) / this.zoom + cy,
    }
  }

  /**
   * Ekranda görünen alanın alt-renderer ("dünya ekranı") koordinatlarındaki
   * dikdörtgeni. Tile aralığı iso'da eksen-hizalı kutu olduğu için gereğinden
   * geniş kalır; kırpma bu dikdörtgenden yapılır.
   */
  _viewRect() {
    const cw = this.canvas.width, ch = this.canvas.height
    const cx = cw / 2, cy = ch / 2
    return {
      x0: (0  - cx) / this.zoom + cx,
      y0: (0  - cy) / this.zoom + cy,
      x1: (cw - cx) / this.zoom + cx,
      y1: (ch - cy) / this.zoom + cy,
    }
  }

  // ── Görünür tile aralığı (zoom hesaba katılır) ──
  _visibleRange(map) {
    const cw = this.canvas.width, ch = this.canvas.height
    const cx = cw / 2, cy = ch / 2
    const mg = 3
    const corners = [[0,0],[cw,0],[0,ch],[cw,ch]].map(([sx,sy]) => {
      const wx = (sx - cx) / this.zoom + cx
      const wy = (sy - cy) / this.zoom + cy
      return ISO.toTile(wx, wy, this.camera.x, this.camera.y)
    })
    const txs = corners.map(c => c.tx)
    const tys = corners.map(c => c.ty)
    return {
      x0: Math.max(0,            Math.min(...txs) - mg),
      y0: Math.max(0,            Math.min(...tys) - mg),
      x1: Math.min(map.width  - 1, Math.max(...txs) + mg),
      y1: Math.min(map.height - 1, Math.max(...tys) + mg),
    }
  }

  clear() {
    this.ctx.fillStyle = '#070c15'
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height)
  }

  // ── Harita ──
  drawMap(map, animTick = 0) {
    this._map   = map
    this._range = this._visibleRange(map)
    this._view  = this._viewRect()
    this.ctx.save()
    this._applyZoom()
    // Zoom yokken kopya 1:1 — filtreleme kapalıyken hızlı blit yoluna düşer
    this.ctx.imageSmoothingEnabled = this.zoom !== 1
    this.ctx.imageSmoothingQuality = 'medium'
    this.mapRenderer.draw(map, this.camera, this._range, animTick, this._view)
    this.ctx.restore()
  }

  // ── Kaynak düğümleri ──
  drawResourceNodes(nodes, animTick = 0, deployMode = false, hoveredId = null) {
    this.ctx.save()
    this._applyZoom()
    this.resourceRenderer.draw(nodes, this.camera, animTick, deployMode, hoveredId, this._map, this._view)
    this.ctx.restore()
  }

  // ── Bağlantılar ──
  drawConnections(buildings, connections, animTick = 0) {
    this.ctx.save()
    this._applyZoom()
    this.buildingRenderer.drawConnections(buildings, connections, this.camera, animTick, this._map)
    this.ctx.restore()
  }

  // ── Binalar ──
  drawBuildings(buildings, connectedIds, animTick = 0, selectedId = null, hoveredId = null) {
    this.ctx.save()
    this._applyZoom()
    this.buildingRenderer.drawAll(buildings, connectedIds, this.camera, animTick, selectedId, hoveredId, this._map)
    this.ctx.restore()
  }

  // ── Roverlar ──
  drawRovers(rovers, positions, animTick = 0) {
    this.ctx.save()
    this._applyZoom()
    this.roverRenderer.draw(rovers, positions, this.camera, animTick, this._map)
    this.ctx.restore()
  }

  // ── Atmosfer (zoom uygulanmaz — tüm canvas'ı kaplar) ──

  /** Gün/gece renk derecelendirmesi — katı geometri çizildikten sonra */
  drawGrade(darkness = 0, phaseKey = 'DAY') {
    grade(this.ctx, this.canvas.width, this.canvas.height, darkness, phaseKey)
  }

  /** Bina ve kaynak ışıkları — derecelendirmenin üstüne additive olarak biner */
  drawLights(buildings, connectedIds, nodes, darkness = 0) {
    const cw = this.canvas.width, ch = this.canvas.height
    const lights = []

    for (const b of buildings) {
      const def = BUILDING_TYPES[b.type]
      if (!def || def.isDecoration) continue
      if (b.constructProgress < 100) continue
      if (!connectedIds.has(b.id)) continue

      const sc = ISO.toScreen(b.tx, b.ty, this.camera.x, this.camera.y)
      const fp = isoFootprint(sc, def.tileW, def.tileH)
      const bh = def.drawH ?? 24
      const p  = this._toScreenFromDraw(fp.cx, fp.back.y - bh * 0.45)
      if (p.x < -200 || p.y < -200 || p.x > cw + 200 || p.y > ch + 200) continue

      lights.push({
        x: p.x, y: p.y,
        color: def.color.accent ?? '#00e5ff',
        radius: (def.isCore ? 150 : 88) * this.zoom,
        strength: def.isCore ? 0.34 : 0.20,
      })
    }

    for (const n of nodes) {
      if (n.remaining <= 0) continue
      const def = RESOURCE_TYPES[n.type]
      if (!def) continue
      const sc = ISO.toScreen(n.tx, n.ty, this.camera.x, this.camera.y)
      const p  = this._toScreenFromDraw(sc.x, sc.y)
      if (p.x < -120 || p.y < -120 || p.x > cw + 120 || p.y > ch + 120) continue
      lights.push({ x: p.x, y: p.y, color: def.color, radius: 46 * this.zoom, strength: 0.14 })
    }

    lightPass(this.ctx, lights, darkness)
  }

  /** Ufuk sisi + zemin oturtma — en son çizilir */
  drawFog(darkness = 0, phaseKey = 'DAY') {
    fog(this.ctx, this.canvas.width, this.canvas.height, darkness, phaseKey)
  }

  /** Alt-renderer ("dünya ekranı") koordinatını gerçek ekran koordinatına çevir */
  _toScreenFromDraw(dx, dy) {
    const cx = this.canvas.width  / 2
    const cy = this.canvas.height / 2
    return { x: (dx - cx) * this.zoom + cx, y: (dy - cy) * this.zoom + cy }
  }

  // ── Tıklama tespiti (zoom düzeltmeli) ──
  findNodeAtScreen(sx, sy, nodes, threshold = 18) {
    const dc = this._toDrawCoord(sx, sy)
    return this.pickingSystem.findNodeAtScreen(dc.x, dc.y, nodes, this.camera, threshold / this.zoom, this._map)
  }

  findBuildingAtScreen(sx, sy, buildings) {
    const dc = this._toDrawCoord(sx, sy)
    return this.pickingSystem.findBuildingAtScreen(dc.x, dc.y, buildings, this.camera)
  }
}
