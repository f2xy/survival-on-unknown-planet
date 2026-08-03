/**
 * Bina render sistemi
 * Dome, flat ve özel binalar (Kurtarma Kapsülü) için izometrik çizim
 */

import { ISO } from '../../utils/IsometricUtils.js'
import { BUILDING_TYPES } from '@/data/buildings.js'
import { darken, lerpColor, drawGlow, rgbStr, toRGB, mixRGB, scaleRGB } from './ColorUtils.js'
import { tileElevAt } from './TerrainBaker.js'

const hw = ISO.TILE_W / 2
const hh = ISO.TILE_H / 2

// Sahnenin soğuk paletine çekmek için sprite'a uygulanan çarpan
const SPRITE_TINT = [176, 194, 214]

// Platformun karıştırıldığı nötr beton tonu
const PAD_NEUTRAL = [58, 66, 78]
const WHITE       = [255, 255, 255]

/**
 * Sprite'ı sahne paletine çeker.
 * Kare başına maliyet olmaması için bir kez üretilip canvas olarak saklanır.
 */
function tintSprite(img, mul) {
  const c = document.createElement('canvas')
  c.width  = img.naturalWidth
  c.height = img.naturalHeight
  const x = c.getContext('2d')
  x.drawImage(img, 0, 0)
  x.globalCompositeOperation = 'multiply'
  x.fillStyle = rgbStr(mul)
  x.fillRect(0, 0, c.width, c.height)
  x.globalCompositeOperation = 'destination-in'
  x.drawImage(img, 0, 0)
  return c
}

// Bina sprite görselleri — modül yüklenince ön belleğe al
const _imgs = {}
;(function preloadBuildingImages() {
  const img = new Image()
  img.onload = () => { _imgs.rescueCapsule = tintSprite(img, SPRITE_TINT) }
  img.src = '/assets/rescue_capsule.png'
})()

/** İzometrik bina footprint köşelerini hesapla */
function isoFootprint(sc, W, H) {
  return {
    back:  { x: sc.x,                  y: sc.y - hh },
    right: { x: sc.x + W * hw,         y: sc.y + (W - 1) * hh },
    front: { x: sc.x + (W - H) * hw,   y: sc.y + (W + H - 1) * hh },
    left:  { x: sc.x - H * hw,         y: sc.y + (H - 1) * hh },
    cx:    sc.x + (W - H) * hw / 2,
  }
}

export { isoFootprint }

const SHAPE_DRAW = {
  capsule:    '_drawRescueCapsule',
  tower:      '_drawTower',
  reactor:    '_drawReactor',
  crates:     '_drawCrates',
  greenhouse: '_drawGreenhouse',
  lab:        '_drawLab',
  wreck:      '_drawWreck',
  solar:      '_drawFlat',
}

export class BuildingRenderer {
  constructor(ctx) {
    this.ctx = ctx
  }

  /** Bağlantı çizgilerini çizer */
  drawConnections(buildings, connections, camera, animTick = 0, map = null) {
    const { ctx } = this
    ctx.save()
    ctx.strokeStyle    = 'rgba(0,229,255,0.18)'
    ctx.lineWidth      = 1.5
    ctx.setLineDash([5, 5])
    ctx.lineDashOffset = -(animTick * 0.3) % 10
    for (const conn of connections) {
      const b1 = buildings.find(b => b.id === conn.from)
      const b2 = buildings.find(b => b.id === conn.to)
      if (!b1 || !b2) continue
      const def1 = BUILDING_TYPES[b1.type], def2 = BUILDING_TYPES[b2.type]
      const c1 = ISO.toScreen(b1.tx + (def1?.tileW ?? 1)/2, b1.ty + (def1?.tileH ?? 1)/2, camera.x, camera.y)
      const c2 = ISO.toScreen(b2.tx + (def2?.tileW ?? 1)/2, b2.ty + (def2?.tileH ?? 1)/2, camera.x, camera.y)
      c1.y -= tileElevAt(map, b1.tx, b1.ty)
      c2.y -= tileElevAt(map, b2.tx, b2.ty)
      ctx.beginPath(); ctx.moveTo(c1.x, c1.y); ctx.lineTo(c2.x, c2.y); ctx.stroke()
    }
    ctx.setLineDash([]); ctx.restore()
  }

  /** Tüm binaları derinlik sırasıyla çizer */
  drawAll(buildings, connectedIds, camera, animTick = 0, selectedId = null, hoveredId = null, map = null) {
    const sorted = [...buildings].sort((a, b) => ISO.depthSort(a, b))
    for (const b of sorted) {
      this._drawBuilding(b, connectedIds.has(b.id), camera, animTick, b.id === selectedId, b.id === hoveredId, map)
    }
  }

  _drawBuilding(building, isConnected, camera, animTick, isSelected, isHovered, map) {
    const { ctx } = this
    const def = BUILDING_TYPES[building.type]
    if (!def) return

    const W  = def.tileW, H = def.tileH
    const sc = ISO.toScreen(building.tx, building.ty, camera.x, camera.y)
    sc.y -= tileElevAt(map, building.tx, building.ty)
    const fp = isoFootprint(sc, W, H)
    const bh = def.drawH ?? 24
    const cp = building.constructProgress / 100
    ctx.globalAlpha = isConnected ? cp : cp * 0.45

    this._drawShadow(ctx, fp, bh)

    const shapeFn = SHAPE_DRAW[def.shape]
    if (shapeFn && this[shapeFn]) {
      this[shapeFn](ctx, fp, def, building, bh, isSelected, animTick)
    } else if (def.flat || def.isDecoration) {
      this._drawFlat(ctx, fp, def, building, bh, isSelected, animTick)
    } else {
      this._drawDome(ctx, fp, def, building, bh, isSelected, animTick)
    }

    if (isHovered && !isSelected) this._drawHover(ctx, fp, def, building, bh, animTick)

    // İnşa ilerleme çubuğu
    if (building.constructProgress < 100) {
      ctx.globalAlpha = 1
      const barY = fp.back.y - bh - 18
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(fp.cx - 22, barY, 44, 5)
      ctx.fillStyle = '#00e5ff';         ctx.fillRect(fp.cx - 22, barY, 44 * cp, 5)
      ctx.fillStyle = '#00e5ff'; ctx.font = '8px Orbitron,monospace'
      ctx.fillText(Math.round(cp * 100) + '%', fp.cx - 8, barY - 3)
    }

    ctx.globalAlpha = 1
  }

  /**
   * Sol-üstteki ışık kaynağına göre sağ-alta düşen yumuşak gölge.
   * Üst üste binen kopyalar tabana doğru koyulaşarak yumuşak geçiş üretir.
   */
  _drawShadow(ctx, fp, bh) {
    const ox = bh * 0.58, oy = bh * 0.32
    for (const k of [1.65, 1.32, 1.0, 0.68, 0.34]) {
      ctx.fillStyle = 'rgba(0,0,0,0.085)'
      ctx.beginPath()
      ctx.moveTo(fp.back.x  + ox * k, fp.back.y  + oy * k)
      ctx.lineTo(fp.right.x + ox * k, fp.right.y + oy * k)
      ctx.lineTo(fp.front.x + ox * k, fp.front.y + oy * k)
      ctx.lineTo(fp.left.x  + ox * k, fp.left.y  + oy * k)
      ctx.closePath(); ctx.fill()
    }
  }

  // ── Prosedürel siluet yapı taşları ──

  /** Footprint elmasının merkezi ve yarı-eksenleri */
  _metrics(fp) {
    return {
      cx: fp.cx,
      cy: (fp.back.y + fp.front.y) / 2,
      rw: (fp.right.x - fp.left.x) / 2,
      rh: (fp.front.y - fp.back.y) / 2,
    }
  }

  /**
   * Bina renklerinden yüz paleti. lift yüzeyleri açar; mute doygun renkleri
   * nötr metale çeker — geniş yüzeyler plastik gibi parlamasın diye.
   */
  _faces(def, lift = 0, mute = 0) {
    const face = (hex, l) => {
      let c = toRGB(hex)
      if (mute) c = mixRGB(c, PAD_NEUTRAL, mute)
      if (l)    c = mixRGB(c, WHITE, l)
      return rgbStr(c)
    }
    return {
      top: face(def.color.top,   lift),
      l:   face(def.color.sideL, lift * 0.45),
      r:   face(def.color.sideR, lift * 0.30),
    }
  }

  /**
   * Binanın oturduğu zemin platformu ve kenar duvarları.
   * Koyu paletli binalarda siyah lekeye düşmemesi için taban rengi nötr
   * beton tonuna doğru çekilir.
   */
  _platform(ctx, fp, def) {
    const { back, right, front, left } = fp
    const padL = mixRGB(toRGB(def.color.sideL ?? def.color.top), PAD_NEUTRAL, 0.58)
    const padR = mixRGB(toRGB(def.color.sideR ?? def.color.top), PAD_NEUTRAL, 0.58)

    ctx.fillStyle = rgbStr(scaleRGB(padL, 0.92))
    ctx.beginPath()
    ctx.moveTo(back.x, back.y); ctx.lineTo(right.x, right.y)
    ctx.lineTo(front.x, front.y); ctx.lineTo(left.x, left.y)
    ctx.closePath(); ctx.fill()

    ctx.fillStyle = rgbStr(scaleRGB(padL, 0.66))
    ctx.beginPath()
    ctx.moveTo(left.x, left.y); ctx.lineTo(front.x, front.y)
    ctx.lineTo(front.x, front.y + 10); ctx.lineTo(left.x, left.y + 10)
    ctx.closePath(); ctx.fill()

    ctx.fillStyle = rgbStr(scaleRGB(padR, 0.48))
    ctx.beginPath()
    ctx.moveTo(front.x, front.y); ctx.lineTo(right.x, right.y)
    ctx.lineTo(right.x, right.y + 10); ctx.lineTo(front.x, front.y + 10)
    ctx.closePath(); ctx.fill()
  }

  /**
   * Taban dörtgeninden h yüksekliğinde prizma. Yan yüzler arkadan öne
   * sıralanır; merkeze göre solda kalanlar ışığı alan yüz rengini kullanır.
   */
  _quadPrism(ctx, c, h, f) {
    const gx = (c[0].x + c[1].x + c[2].x + c[3].x) / 4
    const sides = []
    for (let i = 0; i < 4; i++) {
      const p = c[i], q = c[(i + 1) % 4]
      sides.push({ p, q, my: (p.y + q.y) / 2, mx: (p.x + q.x) / 2 })
    }
    sides.sort((a, b) => a.my - b.my)

    for (const s of sides) {
      ctx.fillStyle = s.mx < gx ? f.l : f.r
      ctx.beginPath()
      ctx.moveTo(s.p.x, s.p.y - h); ctx.lineTo(s.q.x, s.q.y - h)
      ctx.lineTo(s.q.x, s.q.y);     ctx.lineTo(s.p.x, s.p.y)
      ctx.closePath(); ctx.fill()
    }

    ctx.fillStyle = f.top
    ctx.beginPath()
    ctx.moveTo(c[0].x, c[0].y - h)
    for (let i = 1; i < 4; i++) ctx.lineTo(c[i].x, c[i].y - h)
    ctx.closePath(); ctx.fill()
  }

  /** Eksen-hizalı izometrik prizma; üst yüzün köşelerini döndürür */
  _prism(ctx, cx, cy, rw, rh, h, f) {
    this._quadPrism(ctx, [
      { x: cx,      y: cy - rh },
      { x: cx + rw, y: cy      },
      { x: cx,      y: cy + rh },
      { x: cx - rw, y: cy      },
    ], h, f)
    return {
      n: { x: cx,      y: cy - rh - h },
      e: { x: cx + rw, y: cy - h      },
      s: { x: cx,      y: cy + rh - h },
      w: { x: cx - rw, y: cy - h      },
    }
  }

  /** Dikey silindir — üst elips kapak, gövdede soldan sağa ışık gradyanı */
  _cylinder(ctx, cx, cy, rw, rh, h, f) {
    const grd = ctx.createLinearGradient(cx - rw, 0, cx + rw, 0)
    grd.addColorStop(0,    f.l)
    grd.addColorStop(0.42, f.top)
    grd.addColorStop(1,    f.r)
    ctx.fillStyle = grd
    ctx.beginPath()
    ctx.moveTo(cx - rw, cy - h)
    ctx.lineTo(cx - rw, cy)
    ctx.ellipse(cx, cy, rw, rh, 0, Math.PI, 0)
    ctx.lineTo(cx + rw, cy - h)
    ctx.closePath(); ctx.fill()

    ctx.fillStyle = f.top
    ctx.beginPath()
    ctx.ellipse(cx, cy - h, rw, rh, 0, 0, Math.PI * 2)
    ctx.fill()
  }

  /** Dikey direk + ucunda yanıp sönen ışık */
  _mast(ctx, x, y, len, color, animTick) {
    ctx.strokeStyle = color
    ctx.lineWidth   = 1.2
    ctx.globalAlpha = Math.min(1, ctx.globalAlpha) * 0.8
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - len); ctx.stroke()
    ctx.globalAlpha = 1

    const blink = 0.45 + Math.sin(animTick * 0.11) * 0.45
    ctx.fillStyle   = color
    ctx.shadowColor = color
    ctx.shadowBlur  = 6 + blink * 8
    ctx.globalAlpha = 0.4 + blink * 0.6
    ctx.beginPath(); ctx.arc(x, y - len, 2, 0, Math.PI * 2); ctx.fill()
    ctx.globalAlpha = 1
    ctx.shadowBlur  = 0
  }

  // ── Bina siluetleri ──

  /** Ana Bilgisayar — kademeli sunucu kulesi, holo ekran ve anten */
  _drawTower(ctx, fp, def, building, bh, isSelected, animTick) {
    const { cx, cy, rw, rh } = this._metrics(fp)
    this._platform(ctx, fp, def)

    const h1 = bh
    const w1 = rw * 0.58, d1 = rh * 0.58
    this._prism(ctx, cx, cy, w1, d1, h1, this._faces(def, 0.26, 0.22))

    const h2 = bh * 0.7
    this._prism(ctx, cx, cy - h1, rw * 0.36, rh * 0.36, h2, this._faces(def, 0.42, 0.22))

    // Sol yüzdeki holo ekran
    const a = { x: cx - w1, y: cy - h1 }
    const b = { x: cx,      y: cy + d1 - h1 }
    const px = (t) => a.x + (b.x - a.x) * t
    const py = (t) => a.y + (b.y - a.y) * t
    const y0 = h1 * 0.20, y1 = h1 * 0.82

    ctx.fillStyle = 'rgba(0,229,255,0.14)'
    ctx.beginPath()
    ctx.moveTo(px(0.16), py(0.16) + y0); ctx.lineTo(px(0.86), py(0.86) + y0)
    ctx.lineTo(px(0.86), py(0.86) + y1); ctx.lineTo(px(0.16), py(0.16) + y1)
    ctx.closePath(); ctx.fill()

    ctx.strokeStyle = def.color.accent
    ctx.lineWidth   = 0.8
    for (let i = 0; i < 3; i++) {
      const k = ((animTick * 0.012 + i / 3) % 1)
      const yy = y0 + (y1 - y0) * k
      ctx.globalAlpha = (1 - k) * 0.5
      ctx.beginPath()
      ctx.moveTo(px(0.18), py(0.18) + yy); ctx.lineTo(px(0.84), py(0.84) + yy)
      ctx.stroke()
    }
    ctx.globalAlpha = 1

    // Tepe anten dizisi
    const topY = cy - h1 - h2 - rh * 0.36
    this._mast(ctx, cx, topY, 16, def.color.accent, animTick)
    ctx.strokeStyle = def.color.accent
    ctx.lineWidth   = 1
    ctx.globalAlpha = 0.55
    ctx.beginPath(); ctx.ellipse(cx, topY - 6, 7, 2.4, 0, 0, Math.PI * 2); ctx.stroke()
    ctx.globalAlpha = 1

    if (isSelected) this._drawSelection(ctx, fp, animTick)
  }

  /** Güç Üreteci — parlayan halkalı reaktör tamburu ve baca çifti */
  _drawReactor(ctx, fp, def, building, bh, isSelected, animTick) {
    const { cx, cy, rw, rh } = this._metrics(fp)
    this._platform(ctx, fp, def)

    const baseH = bh * 0.32
    this._prism(ctx, cx, cy, rw * 0.74, rh * 0.74, baseH, this._faces(def, 0.04, 0.62))

    const drumY = cy - baseH
    const dw = rw * 0.48, dh = rh * 0.48, dH = bh * 1.05
    this._cylinder(ctx, cx, drumY, dw, dh, dH, this._faces(def, 0.10, 0.46))

    // Tamburu saran enerji halkaları
    const pulse = (Math.sin(animTick * 0.06) + 1) / 2
    ctx.strokeStyle = def.color.accent
    ctx.shadowColor = def.color.accent
    for (const [k, w] of [[0.32, 1.4], [0.66, 1.0]]) {
      ctx.lineWidth   = w
      ctx.globalAlpha = 0.35 + pulse * 0.4
      ctx.shadowBlur  = 6 + pulse * 8
      ctx.beginPath()
      ctx.ellipse(cx, drumY - dH * k, dw, dh, 0, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.globalAlpha = 1
    ctx.shadowBlur  = 0

    // Bacalar
    const stackY = drumY - dH
    for (const [sx, sy, sh] of [[-dw * 0.42, -dh * 0.18, 0.95], [dw * 0.36, dh * 0.22, 0.72]]) {
      this._cylinder(ctx, cx + sx, stackY + sy, dw * 0.20, dh * 0.20,
        bh * sh, this._faces(def, 0.20, 0.52))
      drawGlow(ctx, cx + sx, stackY + sy - bh * sh,
        def.color.accent, 0.16 + pulse * 0.14, 18)
    }

    // Taban uyarı bandı
    ctx.strokeStyle = def.color.accent
    ctx.globalAlpha = 0.32
    ctx.lineWidth   = 2
    ctx.setLineDash([5, 4])
    ctx.beginPath()
    ctx.ellipse(cx, drumY - 2, dw * 1.06, dh * 1.06, 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.globalAlpha = 1

    if (isSelected) this._drawSelection(ctx, fp, animTick)
  }

  /** Depolama Modülü — farklı boyda istiflenmiş kargo kasaları */
  _drawCrates(ctx, fp, def, building, bh, isSelected, animTick) {
    const { cx, cy, rw, rh } = this._metrics(fp)
    this._platform(ctx, fp, def)

    const mainH = bh
    const top = this._prism(ctx, cx, cy, rw * 0.56, rh * 0.56, mainH, this._faces(def, 0.16))

    // Ana kasanın kapak çizgileri
    ctx.strokeStyle = darken(def.color.sideR, 0.7)
    ctx.lineWidth   = 1
    ctx.beginPath()
    ctx.moveTo(cx, cy + rh * 0.56 - mainH); ctx.lineTo(cx, cy + rh * 0.56)
    ctx.stroke()

    this._prism(ctx, cx - rw * 0.44, cy + rh * 0.16, rw * 0.26, rh * 0.26,
      bh * 0.55, this._faces(def, 0.06))
    this._prism(ctx, cx + rw * 0.40, cy + rh * 0.22, rw * 0.22, rh * 0.22,
      bh * 0.38, this._faces(def, 0.24))
    this._prism(ctx, cx + rw * 0.10, cy - mainH, rw * 0.26, rh * 0.26,
      bh * 0.42, this._faces(def, 0.30))

    // Durum lambası
    const blink = 0.4 + Math.sin(animTick * 0.07) * 0.4
    ctx.fillStyle   = def.color.accent
    ctx.shadowColor = def.color.accent
    ctx.shadowBlur  = 5 + blink * 5
    ctx.globalAlpha = 0.5 + blink * 0.5
    ctx.beginPath(); ctx.arc(top.s.x + rw * 0.16, top.s.y - 3, 1.8, 0, Math.PI * 2); ctx.fill()
    ctx.globalAlpha = 1
    ctx.shadowBlur  = 0

    if (isSelected) this._drawSelection(ctx, fp, animTick)
  }

  /** Yaşam Desteği — cam kubbe altında parlayan bitki yatağı */
  _drawGreenhouse(ctx, fp, def, building, bh, isSelected, animTick) {
    const { cx, cy, rw, rh } = this._metrics(fp)
    this._platform(ctx, fp, def)

    const baseH = bh * 0.42
    this._prism(ctx, cx, cy, rw * 0.66, rh * 0.66, baseH, this._faces(def, 0.10, 0.34))

    const dY = cy - baseH
    const dw = rw * 0.54, dh = rh * 0.54
    const dHi = bh * 1.55

    const domePath = () => {
      ctx.beginPath()
      ctx.ellipse(cx, dY, dw, dHi, 0, Math.PI, 0)
      ctx.ellipse(cx, dY, dw, dh,  0, 0, Math.PI)
      ctx.closePath()
    }

    // Kubbe içi — bitkiler kubbeye kırpılır
    ctx.save()
    domePath(); ctx.clip()
    ctx.fillStyle = darken(def.color.sideR, 0.8)
    ctx.fillRect(cx - dw, dY - dHi, dw * 2, dHi + dh)
    for (let i = 0; i < 7; i++) {
      const t  = i / 6
      const px = cx - dw * 0.8 + dw * 1.6 * t
      const ph = dHi * (0.30 + ((i * 37) % 11) / 22)
      const sw = Math.sin(animTick * 0.03 + i) * 2
      ctx.fillStyle = i % 2 ? def.color.accent : def.color.top
      ctx.globalAlpha = 0.75
      ctx.beginPath()
      ctx.moveTo(px - 2.4, dY + dh * 0.35)
      ctx.lineTo(px + sw,  dY + dh * 0.35 - ph)
      ctx.lineTo(px + 2.4, dY + dh * 0.35)
      ctx.closePath(); ctx.fill()
    }
    ctx.globalAlpha = 1
    ctx.restore()

    drawGlow(ctx, cx, dY - dHi * 0.35, def.color.accent,
      0.12 + Math.sin(animTick * 0.04) * 0.05, dw * 1.5)

    // Cam kabuk
    ctx.fillStyle = 'rgba(180,255,220,0.13)'
    domePath(); ctx.fill()
    ctx.strokeStyle = def.color.accent
    ctx.globalAlpha = 0.45
    ctx.lineWidth   = 1
    domePath(); ctx.stroke()
    ctx.globalAlpha = 0.22
    ctx.beginPath()
    ctx.moveTo(cx, dY - dHi); ctx.lineTo(cx, dY + dh)
    ctx.moveTo(cx - dw, dY); ctx.lineTo(cx + dw, dY)
    ctx.stroke()
    ctx.globalAlpha = 1

    // Yan filtre tüpleri
    for (const sx of [-rw * 0.60, rw * 0.60]) {
      this._cylinder(ctx, cx + sx, cy + rh * 0.10, rw * 0.10, rh * 0.10,
        bh * 0.7, this._faces(def, 0.20, 0.35))
    }

    if (isSelected) this._drawSelection(ctx, fp, animTick)
  }

  /** Araştırma Laboratuvarı — eğik çatılı blok, çanak anten, holo panel */
  _drawLab(ctx, fp, def, building, bh, isSelected, animTick) {
    const { cx, cy, rw, rh } = this._metrics(fp)
    this._platform(ctx, fp, def)

    const h1 = bh * 0.85
    this._prism(ctx, cx, cy, rw * 0.62, rh * 0.62, h1, this._faces(def, 0.16, 0.34))
    const roof = this._prism(ctx, cx - rw * 0.10, cy - h1, rw * 0.42, rh * 0.42,
      bh * 0.45, this._faces(def, 0.30, 0.30))

    // Çanak anten
    const dishX = cx + rw * 0.34, dishY = cy - h1 + rh * 0.10
    ctx.strokeStyle = darken(def.color.sideL, 0.9)
    ctx.lineWidth   = 1.4
    ctx.beginPath(); ctx.moveTo(dishX, dishY); ctx.lineTo(dishX, dishY - bh * 0.5); ctx.stroke()
    ctx.fillStyle = rgbStr(mixRGB(mixRGB(toRGB(def.color.top), PAD_NEUTRAL, 0.45), WHITE, 0.18))
    ctx.beginPath()
    ctx.ellipse(dishX, dishY - bh * 0.5, rw * 0.20, rh * 0.14, -0.5, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = def.color.accent
    ctx.globalAlpha = 0.5
    ctx.lineWidth   = 0.8
    ctx.stroke()
    ctx.globalAlpha = 1

    // Çatının üstünde süzülen holo veri şeritleri
    const hy = roof.n.y - 10
    for (let i = 0; i < 3; i++) {
      const k = (animTick * 0.02 + i / 3) % 1
      const w = rw * 0.30 * (0.5 + k * 0.5)
      ctx.strokeStyle = def.color.accent
      ctx.globalAlpha = (1 - k) * 0.55
      ctx.lineWidth   = 1.2
      ctx.beginPath()
      ctx.ellipse(cx - rw * 0.10, hy - k * 14, w, w * 0.3, 0, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.globalAlpha = 1

    if (isSelected) this._drawSelection(ctx, fp, animTick)
  }

  /** Gemi Enkazı — kırık gövde, kopmuş burun parçası ve saçılmış moloz */
  _drawWreck(ctx, fp, def, building, bh, isSelected, animTick) {
    const { back, right, front, left } = fp

    // Gövde ekseni footprint'in uzun kenarı boyunca uzanır
    const A = { x: (back.x + left.x) / 2,  y: (back.y + left.y) / 2 }
    const B = { x: (right.x + front.x) / 2, y: (right.y + front.y) / 2 }
    const vx = (left.x - back.x) * 0.50,    vy = (left.y - back.y) * 0.50
    const ux = (B.x - A.x),                 uy = (B.y - A.y)

    const at = (t, s) => ({ x: A.x + ux * t + vx * s, y: A.y + uy * t + vy * s })

    // Zemin yanık lekesi
    drawGlow(ctx, (A.x + B.x) / 2 + vx * 0.2, (A.y + B.y) / 2 + vy * 0.2,
      '#060402', 0.42, Math.abs(ux) * 0.78)

    const TEAR_T = 0.68

    // Ana gövde — kırık ağzı kameraya bakan uçta
    this._quadPrism(ctx, [
      at(0.04, -0.42), at(TEAR_T, -0.40), at(TEAR_T, 0.40), at(0.04, 0.42),
    ], bh, this._faces(def, 0.24, 0.18))

    // Gövde üstündeki panel dikişleri
    ctx.strokeStyle = darken(def.color.accent, 0.55)
    ctx.lineWidth   = 1
    for (const t of [0.20, 0.36, 0.52]) {
      const p1 = at(t, -0.40), p2 = at(t, 0.40)
      ctx.beginPath()
      ctx.moveTo(p1.x, p1.y - bh); ctx.lineTo(p2.x, p2.y - bh)
      ctx.stroke()
    }

    // Yırtılma ağzı — tırtıklı alt sınır ile üst kenar arası boşluk
    const tear = [[-0.40, 0.28], [-0.22, 0.82], [-0.02, 0.44], [0.18, 0.90], [0.40, 0.34]]
    ctx.fillStyle = '#0d0805'
    ctx.beginPath()
    const tStart = at(TEAR_T, tear[0][0])
    ctx.moveTo(tStart.x, tStart.y - bh)
    for (const [s, d] of tear) {
      const p = at(TEAR_T, s)
      ctx.lineTo(p.x, p.y - bh * d)
    }
    const tEnd = at(TEAR_T, tear[tear.length - 1][0])
    ctx.lineTo(tEnd.x, tEnd.y - bh)
    ctx.closePath(); ctx.fill()

    // Ağızdan fırlayan kirişler
    ctx.strokeStyle = def.color.accent
    ctx.globalAlpha = 0.5
    ctx.lineWidth   = 1.2
    for (const [s, lx, ly] of [[-0.28, 9, -6], [0.24, 12, -3]]) {
      const p = at(TEAR_T, s)
      ctx.beginPath()
      ctx.moveTo(p.x, p.y - bh * 0.7); ctx.lineTo(p.x + lx, p.y - bh * 0.7 + ly)
      ctx.stroke()
    }
    ctx.globalAlpha = 1

    // Kopmuş burun parçası — gövdeden ayrı düşmüş ve yana devrilmiş
    this._quadPrism(ctx, [
      at(0.84, -0.16), at(1.04, -0.44), at(1.06, 0.24), at(0.86, 0.52),
    ], bh * 0.55, this._faces(def, 0.06, 0.24))

    // Saçılmış moloz
    for (let i = 0; i < 6; i++) {
      const t = 0.05 + ((i * 173) % 100) / 100 * 1.05
      const s = -0.95 + ((i * 271) % 100) / 100 * 1.9
      const p = at(t, s)
      const r = 2 + ((i * 91) % 30) / 10
      ctx.fillStyle = darken(def.color.sideL, 1.5)
      ctx.beginPath()
      ctx.moveTo(p.x - r, p.y); ctx.lineTo(p.x, p.y - r * 0.6)
      ctx.lineTo(p.x + r, p.y); ctx.lineTo(p.x, p.y + r * 0.5)
      ctx.closePath(); ctx.fill()
    }

    if (isSelected) this._drawSelection(ctx, fp, animTick)
  }

  _drawDome(ctx, fp, def, building, bh, isSelected, animTick) {
    const { back, right, front, left, cx } = fp
    const apex = { x: cx, y: back.y - bh }

    // Zemin taban karosu — tile footprint'i ile tam örtüşen görünür taban
    ctx.fillStyle = darken(def.color.sideL ?? def.color.top, 0.55)
    ctx.beginPath()
    ctx.moveTo(back.x, back.y); ctx.lineTo(right.x, right.y)
    ctx.lineTo(front.x, front.y); ctx.lineTo(left.x, left.y)
    ctx.closePath(); ctx.fill()

    // Sol yan duvar (taban → ön sol, tile.wallH=10)
    ctx.fillStyle = darken(def.color.sideL ?? def.color.top, 0.45)
    ctx.beginPath()
    ctx.moveTo(left.x, left.y); ctx.lineTo(front.x, front.y)
    ctx.lineTo(front.x, front.y + 10); ctx.lineTo(left.x, left.y + 10)
    ctx.closePath(); ctx.fill()

    // Sağ yan duvar (taban → ön sağ, tile.wallH=10)
    ctx.fillStyle = darken(def.color.sideR ?? def.color.top, 0.45)
    ctx.beginPath()
    ctx.moveTo(front.x, front.y); ctx.lineTo(right.x, right.y)
    ctx.lineTo(right.x, right.y + 10); ctx.lineTo(front.x, front.y + 10)
    ctx.closePath(); ctx.fill()

    // Dome gövdesi üstü
    ctx.fillStyle = darken(def.color.top, 0.38)
    ctx.beginPath()
    ctx.moveTo(back.x, back.y); ctx.lineTo(right.x, right.y)
    ctx.lineTo(front.x, front.y); ctx.lineTo(left.x, left.y)
    ctx.closePath(); ctx.fill()

    ctx.fillStyle = def.color.sideL
    ctx.beginPath()
    ctx.moveTo(apex.x, apex.y)
    ctx.quadraticCurveTo(left.x, back.y, left.x, left.y)
    ctx.quadraticCurveTo((left.x + back.x) / 2, (left.y + back.y) / 2 + 4, back.x, back.y)
    ctx.closePath(); ctx.fill()

    ctx.fillStyle = lerpColor(def.color.sideR, def.color.top, 0.4)
    ctx.beginPath()
    ctx.moveTo(apex.x, apex.y)
    ctx.quadraticCurveTo(right.x, back.y, right.x, right.y)
    ctx.quadraticCurveTo((right.x + back.x) / 2, (right.y + back.y) / 2 + 4, back.x, back.y)
    ctx.closePath(); ctx.fill()

    ctx.fillStyle = lerpColor(def.color.sideL, def.color.top, 0.25)
    ctx.beginPath()
    ctx.moveTo(apex.x, apex.y); ctx.lineTo(left.x, left.y)
    ctx.quadraticCurveTo((left.x + front.x) / 2, front.y, front.x, front.y)
    ctx.quadraticCurveTo((front.x + apex.x) / 2, front.y - bh * 0.5, apex.x, apex.y)
    ctx.closePath(); ctx.fill()

    ctx.fillStyle = def.color.top
    ctx.beginPath()
    ctx.moveTo(apex.x, apex.y); ctx.lineTo(right.x, right.y)
    ctx.quadraticCurveTo((right.x + front.x) / 2, front.y, front.x, front.y)
    ctx.quadraticCurveTo((front.x + apex.x) / 2, front.y - bh * 0.5, apex.x, apex.y)
    ctx.closePath(); ctx.fill()

    const coreGlow = BUILDING_TYPES[building.type]?.isCore
    const glowR = coreGlow ? (10 + Math.sin(animTick * 0.04) * 3) : 5
    ctx.strokeStyle = def.color.accent
    ctx.lineWidth   = coreGlow ? 1.5 : 0.8
    ctx.shadowColor = def.color.accent
    ctx.shadowBlur  = coreGlow ? (12 + Math.sin(animTick * 0.04) * 4) : 4
    ctx.beginPath(); ctx.arc(apex.x, apex.y, glowR, 0, Math.PI * 2); ctx.stroke()
    ctx.shadowBlur = 0

    if (isSelected) this._drawSelection(ctx, fp, animTick)
  }

  _drawRescueCapsule(ctx, fp, def, building, bh, isSelected, animTick) {
    const { back, right, front, left, cx } = fp

    // Zemin taban karosu
    ctx.fillStyle = darken(def.color.sideL, 0.55)
    ctx.beginPath()
    ctx.moveTo(back.x, back.y); ctx.lineTo(right.x, right.y)
    ctx.lineTo(front.x, front.y); ctx.lineTo(left.x, left.y)
    ctx.closePath(); ctx.fill()
    ctx.fillStyle = darken(def.color.sideL, 0.45)
    ctx.beginPath()
    ctx.moveTo(left.x, left.y); ctx.lineTo(front.x, front.y)
    ctx.lineTo(front.x, front.y + 10); ctx.lineTo(left.x, left.y + 10)
    ctx.closePath(); ctx.fill()
    ctx.fillStyle = darken(def.color.sideR, 0.45)
    ctx.beginPath()
    ctx.moveTo(front.x, front.y); ctx.lineTo(right.x, right.y)
    ctx.lineTo(right.x, right.y + 10); ctx.lineTo(front.x, front.y + 10)
    ctx.closePath(); ctx.fill()

    const sprite = _imgs.rescueCapsule
    if (!sprite) {
      this._drawDome(ctx, fp, def, building, bh, isSelected, animTick)
      return
    }

    // Sprite tabanı footprint elmasına oturur — genişlik footprint'ten türetilir
    const sw = (right.x - left.x) * 1.08
    const sh = sw * (sprite.height / sprite.width)
    const sX = cx - sw / 2
    const sY = front.y + 4 - sh

    const apex   = { x: cx, y: sY + sh * 0.11 }
    const antTip = { x: cx, y: sY - 22 }

    const gCx = (back.x + front.x) / 2
    const gCy = (back.y + front.y) / 2 + 4
    drawGlow(ctx, gCx, gCy, '#00e5ff', 0.08 + Math.sin(animTick * 0.04) * 0.05, 72)

    ctx.drawImage(sprite, sX, sY, sw, sh)

    // Taban halkası üzerinde dönen parlayan nokta
    const bandPts = [back, right, front, left, back]
    const bPhase  = (animTick * 0.02) % 1
    const bSeg    = Math.floor(bPhase * 4)
    const bT      = (bPhase * 4) % 1
    const bDotX   = bandPts[bSeg].x + (bandPts[bSeg + 1].x - bandPts[bSeg].x) * bT
    const bDotY   = bandPts[bSeg].y + (bandPts[bSeg + 1].y - bandPts[bSeg].y) * bT
    ctx.fillStyle = def.color.accent; ctx.shadowColor = def.color.accent; ctx.shadowBlur = 10
    ctx.beginPath(); ctx.arc(bDotX, bDotY, 2.5, 0, Math.PI * 2); ctx.fill()
    ctx.shadowBlur = 0

    // Gövde üzerinde aşağı süzülen tarama çizgisi
    const scanT = (Math.sin(animTick * 0.025) + 1) / 2
    const scanY = sY + sh * (0.30 + scanT * 0.55)
    const scanW = sw * (0.30 + scanT * 0.20)
    ctx.strokeStyle = `rgba(0,229,255,${(0.26 - scanT * 0.10).toFixed(3)})`
    ctx.lineWidth = 1.5
    ctx.beginPath(); ctx.moveTo(cx - scanW, scanY); ctx.lineTo(cx + scanW, scanY); ctx.stroke()

    // Sağ alt bağlantı portunun nabız gibi yanan ışıkları
    for (const [rx, ry] of [[0.83, 0.86], [0.74, 0.92]]) {
      const px = sX + sw * rx, py = sY + sh * ry
      const wP = Math.sin(animTick * 0.06 + rx * 9) * 0.15
      ctx.shadowColor = def.color.accent; ctx.shadowBlur = 6 + wP * 22
      ctx.strokeStyle = `rgba(0,229,255,${0.3 + wP})`; ctx.lineWidth = 1.2
      ctx.beginPath(); ctx.ellipse(px, py, sw * 0.075, sh * 0.028, -0.47, 0, Math.PI * 2); ctx.stroke()
    }
    ctx.shadowBlur = 0

    const pulse = Math.sin(animTick * 0.05)
    ctx.shadowColor = def.color.accent; ctx.shadowBlur = 24 + pulse * 10
    ctx.strokeStyle = `rgba(128,240,255,${0.3 + pulse * 0.12})`; ctx.lineWidth = 1.6
    ctx.beginPath(); ctx.arc(apex.x, apex.y, 13 + pulse * 2.5, 0, Math.PI * 2); ctx.stroke()
    ctx.shadowBlur = 0

    const blinkA = 0.5 + Math.sin(animTick * 0.12) * 0.5
    ctx.fillStyle = `rgba(128,240,255,${blinkA})`
    ctx.shadowColor = def.color.accent; ctx.shadowBlur = 8 + Math.sin(animTick * 0.12) * 6
    ctx.beginPath(); ctx.arc(antTip.x, antTip.y, 3, 0, Math.PI * 2); ctx.fill()
    ctx.shadowBlur = 0

    for (let i = 0; i < 3; i++) {
      const prog  = ((animTick * 0.022 + i / 3) % 1)
      const ringR = 3 + prog * 28
      const alpha = (1 - prog) * 0.52
      ctx.strokeStyle = `rgba(0,229,255,${alpha})`; ctx.lineWidth = 1
      ctx.beginPath()
      ctx.ellipse(antTip.x, antTip.y, ringR, ringR * 0.3, 0, 0, Math.PI * 2)
      ctx.stroke()
    }

    if (isSelected) this._drawSelection(ctx, fp, animTick)
  }

  _drawFlat(ctx, fp, def, building, bh, isSelected, animTick) {
    const { back, right, front, left } = fp

    ctx.fillStyle = def.color.top
    ctx.beginPath()
    ctx.moveTo(back.x, back.y); ctx.lineTo(right.x, right.y)
    ctx.lineTo(front.x, front.y); ctx.lineTo(left.x, left.y)
    ctx.closePath(); ctx.fill()

    ctx.fillStyle = def.color.sideL
    ctx.beginPath()
    ctx.moveTo(left.x, left.y); ctx.lineTo(front.x, front.y)
    ctx.lineTo(front.x, front.y + bh); ctx.lineTo(left.x, left.y + bh)
    ctx.closePath(); ctx.fill()

    ctx.fillStyle = def.color.sideR
    ctx.beginPath()
    ctx.moveTo(right.x, right.y); ctx.lineTo(front.x, front.y)
    ctx.lineTo(front.x, front.y + bh); ctx.lineTo(right.x, right.y + bh)
    ctx.closePath(); ctx.fill()

    ctx.fillStyle = def.color.top
    ctx.beginPath()
    ctx.moveTo(back.x, back.y - bh); ctx.lineTo(right.x, right.y - bh)
    ctx.lineTo(front.x, front.y - bh); ctx.lineTo(left.x, left.y - bh)
    ctx.closePath(); ctx.fill()

    if (building.type === 'SOLAR_PANEL') {
      ctx.strokeStyle = def.color.accent
      ctx.lineWidth   = 0.6
      ctx.globalAlpha *= 0.6
      const mid1x = (back.x + right.x) / 2, mid1y = (back.y + right.y) / 2 - bh
      const mid2x = (front.x + left.x) / 2, mid2y = (front.y + left.y) / 2 - bh
      const mid3x = (back.x + left.x) / 2,  mid3y = (back.y + left.y) / 2 - bh
      const mid4x = (front.x + right.x) / 2, mid4y = (front.y + right.y) / 2 - bh
      ctx.beginPath()
      ctx.moveTo(mid1x, mid1y); ctx.lineTo(mid2x, mid2y)
      ctx.moveTo(mid3x, mid3y); ctx.lineTo(mid4x, mid4y)
      ctx.stroke()
      ctx.globalAlpha = 1
    }

    if (building.type === 'CRASHED_SHIP') {
      ctx.strokeStyle = '#6a4a2a'; ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(back.x + hw * 0.3, back.y + hh * 0.5 - bh)
      ctx.lineTo(right.x - hw * 0.2, right.y - hh * 0.3 - bh)
      ctx.moveTo(left.x + hw * 0.4, left.y - hh * 0.2 - bh)
      ctx.lineTo(front.x - hw * 0.1, front.y - hh * 0.6 - bh)
      ctx.stroke()
    }

    if (isSelected) {
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5
      ctx.setLineDash([4, 4]); ctx.lineDashOffset = -(animTick * 0.5) % 8
      ctx.beginPath()
      ctx.moveTo(back.x, back.y - bh); ctx.lineTo(right.x, right.y - bh)
      ctx.lineTo(front.x, front.y - bh); ctx.lineTo(left.x, left.y - bh)
      ctx.closePath(); ctx.stroke()
      ctx.setLineDash([])
    }
  }

  _drawSelection(ctx, fp, animTick) {
    const { back, right, front, left } = fp
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth   = 1.5
    ctx.setLineDash([4, 4])
    ctx.lineDashOffset = -(animTick * 0.5) % 8
    ctx.beginPath()
    ctx.moveTo(back.x, back.y); ctx.lineTo(right.x, right.y)
    ctx.lineTo(front.x, front.y); ctx.lineTo(left.x, left.y)
    ctx.closePath(); ctx.stroke()
    ctx.setLineDash([])
  }

  _drawHover(ctx, fp, def, building, bh, animTick) {
    const { back, right, front, left, cx } = fp
    const accent = def.color?.accent ?? '#00e5ff'
    const pulse  = 0.55 + Math.sin(animTick * 0.09) * 0.25

    ctx.globalAlpha = 1

    // Zemin footprint parlaması
    ctx.strokeStyle = `rgba(255,255,255,${pulse})`
    ctx.lineWidth   = 1.5
    ctx.shadowColor = accent
    ctx.shadowBlur  = 16
    ctx.beginPath()
    ctx.moveTo(back.x, back.y)
    ctx.lineTo(right.x, right.y)
    ctx.lineTo(front.x, front.y)
    ctx.lineTo(left.x, left.y)
    ctx.closePath()
    ctx.stroke()
    ctx.shadowBlur = 0

    // Bina adı etiketi
    const labelY = back.y - bh - 10
    ctx.font      = '8px Orbitron, monospace'
    ctx.textAlign = 'center'

    ctx.fillStyle = 'rgba(0,10,20,0.72)'
    const tw = ctx.measureText(def.name).width
    ctx.fillRect(cx - tw / 2 - 5, labelY - 10, tw + 10, 14)

    ctx.fillStyle   = accent
    ctx.shadowColor = accent
    ctx.shadowBlur  = 8
    ctx.fillText(def.name, cx, labelY)
    ctx.shadowBlur  = 0
    ctx.textAlign   = 'left'
  }
}
