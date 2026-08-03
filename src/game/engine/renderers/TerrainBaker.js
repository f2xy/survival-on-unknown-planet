/**
 * Arazi ön-pişirme (bake) sistemi
 *
 * Tüm harita bir kez offscreen canvas'a çizilir; her karede sadece drawImage yapılır.
 * Bu sayede kare başına maliyet olmadan tile başına doku, yönlü ışık, yükseklik
 * duvarları ve komşuluk gölgesi (AO) çizilebilir.
 */

import { ISO } from '../../utils/IsometricUtils.js'
import { hash2, toRGB, rgbStr, mixRGB, scaleRGB } from './ColorUtils.js'

const hw = ISO.TILE_W / 2
const hh = ISO.TILE_H / 2

/** Tek hue ailesinden türetilmiş, dar değer aralıklı zemin paleti */
export const TILE_TOP = {
  0:  '#080d16',   // void
  1:  '#3d5670',   // crystal_wall
  2:  '#4d5763',   // rock
  3:  '#32493c',   // alien_grass
  4:  '#57493a',   // dust
  5:  '#27374a',   // crystal_floor
  6:  '#464e57',   // metal_plate
  7:  '#1d374d',   // water
  8:  '#5e2a1d',   // lava
  9:  '#384c31',   // toxic_pool
  10: '#4a3e37',   // crash_site
}

/** Tile türünün kendi yüksekliği (px) — arazi rölyefinin üstüne biner */
export const TILE_ELEV = {
  0: -12, 1: 16, 2: 11, 3: 1, 4: 0, 5: 0, 6: 2, 7: -5, 8: -4, 9: -4, 10: 0,
}

const SKIRT = 48

const AMBIENT  = [18, 30, 48]   // gölgeli yüzeylere düşen gökyüzü yansıması
const LIGHT_SW = 0.70           // sol-üstten gelen ışık → SW duvarı
const LIGHT_SE = 0.46           // SE duvarı daha koyu

const LIQUID_IDS = new Set([7, 8, 9])

// ── Arazi rölyefi ──
const STEP_H     = 5   // teras basamağı yüksekliği (px)
const STEP_COUNT = 4   // basamak sayısı
const FLAT_R     = 6   // üs çevresinde tamamen düz kalan yarıçap (tile)
const FLAT_FADE  = 8   // düzlüğün doğal araziye karıştığı bant (tile)

/** Hücre boyutlu bilineer value-noise — geniş renk lekeleri üretir */
function patchNoise(x, y, cell) {
  const gx = Math.floor(x / cell), gy = Math.floor(y / cell)
  const fx = x / cell - gx,        fy = y / cell - gy
  const sx = fx * fx * (3 - 2 * fx)
  const sy = fy * fy * (3 - 2 * fy)
  const a = hash2(gx,     gy),     b = hash2(gx + 1, gy)
  const c = hash2(gx, gy + 1),     d = hash2(gx + 1, gy + 1)
  const top = a + (b - a) * sx
  const bot = c + (d - c) * sx
  return top + (bot - top) * sy
}

/** Tile türünden bağımsız, geniş ölçekli arazi yüksekliği alanı — 0..1 */
function landform(map, x, y) {
  const s = (map.seed ?? 0) & 1023
  return patchNoise(x + s, y + s * 2, 13) * 0.68 +
         patchNoise(x + s * 3, y + s, 6) * 0.32
}

/**
 * Rölyefi basamaklara böler — izometrik duvarların temiz okunması için.
 * Üs çevresi spawn noktasının kendi seviyesine düzleştirilir; binalar
 * eğimli araziye oturmaz.
 */
function terraceElev(map, x, y) {
  const sx = map.spawnX ?? (map.width  / 2 | 0)
  const sy = map.spawnY ?? (map.height / 2 | 0)
  const d  = Math.sqrt((x - sx) * (x - sx) + (y - sy) * (y - sy))
  const w  = Math.min(1, Math.max(0, (d - FLAT_R) / FLAT_FADE))

  const nSpawn = landform(map, sx, sy)
  const v      = nSpawn + (landform(map, x, y) - nSpawn) * w

  return Math.min(STEP_COUNT - 1, Math.max(0, Math.floor(v * STEP_COUNT))) * STEP_H
}

const _fields = new WeakMap()

/** Harita başına bir kez hesaplanan yükseklik alanı */
function elevField(map) {
  let f = _fields.get(map)
  if (f) return f

  const W = map.width, H = map.height
  const data = new Int16Array(W * H)
  let max = 0, min = 0

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const e = (TILE_ELEV[map.tiles[y][x]] ?? 0) + terraceElev(map, x, y)
      data[y * W + x] = e
      if (e > max) max = e
      if (e < min) min = e
    }
  }

  f = { data, max, min }
  _fields.set(map, f)
  return f
}

/** Bir tile'ın yüksekliği — nesnelerin araziye oturması için */
export function tileElevAt(map, tx, ty) {
  if (!map) return 0
  const x = Math.round(tx), y = Math.round(ty)
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) return 0
  return elevField(map).data[y * map.width + x]
}

function tileElev(map, x, y) {
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) return 0
  return elevField(map).data[y * map.width + x]
}

/** Kenardan merkeze doğru daralan gölge bandı — komşuluk AO'su */
function aoBand(ctx, p1, p2, cx, cy, alpha) {
  for (const [t, a] of [[0.42, alpha * 0.45], [0.20, alpha]]) {
    const q1x = p1.x + (cx - p1.x) * t, q1y = p1.y + (cy - p1.y) * t
    const q2x = p2.x + (cx - p2.x) * t, q2y = p2.y + (cy - p2.y) * t
    ctx.fillStyle = 'rgba(0,0,0,' + a + ')'
    ctx.beginPath()
    ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y)
    ctx.lineTo(q2x, q2y);   ctx.lineTo(q1x, q1y)
    ctx.closePath(); ctx.fill()
  }
}

/**
 * Aynı seviyedeki farklı tür sınırına komşunun renginden tırtıklı bir bant
 * çizer — düz sınır çizgisinin ürettiği testere kenarını kırar.
 */
function edgeBlend(ctx, p1, p2, cx, cy, color, x, y, salt) {
  const N = 4
  ctx.globalAlpha = 0.6
  ctx.fillStyle   = rgbStr(color)
  ctx.beginPath()
  ctx.moveTo(p1.x, p1.y)
  ctx.lineTo(p2.x, p2.y)
  for (let i = N; i >= 0; i--) {
    const t  = i / N
    const ex = p1.x + (p2.x - p1.x) * t
    const ey = p1.y + (p2.y - p1.y) * t
    const d  = 0.08 + hash2(x * 17 + i * 7 + salt, y * 23 + i * 13 + salt) * 0.40
    ctx.lineTo(ex + (cx - ex) * d, ey + (cy - ey) * d)
  }
  ctx.closePath(); ctx.fill()
  ctx.globalAlpha = 1
}

// ── Dekoratif propler ──
const PROP_CHANCE = { 2: 0.18, 3: 0.16, 4: 0.11, 5: 0.09, 6: 0.08, 10: 0.12 }
const PROP_SAFE_R2 = 36   // üs çevresinde prop üretilmeyen yarıçapın karesi

/** Zemine oturan küçük izometrik blok */
function isoBlock(ctx, px, py, rx, ry, h, c) {
  ctx.fillStyle = rgbStr(scaleRGB(c, 0.62))
  ctx.beginPath()
  ctx.moveTo(px - rx, py - h); ctx.lineTo(px, py + ry - h)
  ctx.lineTo(px, py + ry);     ctx.lineTo(px - rx, py)
  ctx.closePath(); ctx.fill()

  ctx.fillStyle = rgbStr(scaleRGB(c, 0.44))
  ctx.beginPath()
  ctx.moveTo(px, py + ry - h); ctx.lineTo(px + rx, py - h)
  ctx.lineTo(px + rx, py);     ctx.lineTo(px, py + ry)
  ctx.closePath(); ctx.fill()

  ctx.fillStyle = rgbStr(scaleRGB(c, 1.20))
  ctx.beginPath()
  ctx.moveTo(px, py - ry - h);  ctx.lineTo(px + rx, py - h)
  ctx.lineTo(px, py + ry - h);  ctx.lineTo(px - rx, py - h)
  ctx.closePath(); ctx.fill()
}

/** Dikey ince parça — bitki sapı veya kristal dikeni */
function isoSpike(ctx, px, py, w, h, lean, cL, cR) {
  ctx.fillStyle = cL
  ctx.beginPath()
  ctx.moveTo(px, py); ctx.lineTo(px - w, py - w * 0.5)
  ctx.lineTo(px + lean, py - h)
  ctx.closePath(); ctx.fill()

  ctx.fillStyle = cR
  ctx.beginPath()
  ctx.moveTo(px, py); ctx.lineTo(px + w, py - w * 0.5)
  ctx.lineTo(px + lean, py - h)
  ctx.closePath(); ctx.fill()
}

/**
 * Tile türüne uygun küçük dekoratif nesne — arazinin boş kalmasını engeller.
 * Tümü sabit hash'ten türetilir, bake'e gömülür ve kare maliyeti yoktur.
 */
function bakeProp(ctx, map, x, y, id, sx, sy, base) {
  const chance = PROP_CHANCE[id]
  if (!chance) return
  if (hash2(x * 61 + 7, y * 53 + 3) > chance) return

  const dsx = x - (map.spawnX ?? 0), dsy = y - (map.spawnY ?? 0)
  if (dsx * dsx + dsy * dsy < PROP_SAFE_R2) return

  const px = sx + (hash2(x * 13 + 1, y * 29 + 5) - 0.5) * hw * 0.85
  const py = sy + (hash2(x * 17 + 3, y * 23 + 9) - 0.5) * hh * 0.85
  const s  = 0.72 + hash2(x * 5 + 2, y * 7 + 6) * 0.75

  ctx.fillStyle = 'rgba(0,0,0,0.24)'
  ctx.beginPath()
  ctx.ellipse(px, py + 1, 5.5 * s, 2.6 * s, 0, 0, Math.PI * 2)
  ctx.fill()

  if (id === 2 || id === 4) {
    const rock = scaleRGB(base, 1.16)
    isoBlock(ctx, px, py, 5.2 * s, 2.6 * s, 5 * s, rock)
    if (hash2(x * 3, y * 11) > 0.45) {
      isoBlock(ctx, px + 5 * s, py + 1.6 * s, 3.0 * s, 1.5 * s, 3 * s, scaleRGB(base, 0.94))
    }
  } else if (id === 3) {
    const n = 3 + (hash2(x * 3, y * 5) * 3 | 0)
    for (let i = 0; i < n; i++) {
      const a = (hash2(x * 11 + i, y * 7 + i * 3) - 0.5) * 11 * s
      const h = (6 + hash2(x * 19 + i, y * 13 + i) * 8) * s
      isoSpike(ctx, px + a, py, 1.9 * s, h, h * 0.10, '#3d6b48', '#27462f')
    }
    ctx.fillStyle = 'rgba(120,255,170,0.30)'
    ctx.beginPath(); ctx.arc(px, py - 8 * s, 1.6 * s, 0, Math.PI * 2); ctx.fill()
  } else if (id === 5) {
    // Kırık kristal blokları — hasat edilebilir kristal kümelerinden ayrışsın
    // diye alçak, mat ve köşeli tutulur
    const slab = scaleRGB(base, 1.22)
    isoBlock(ctx, px, py, 5.6 * s, 2.8 * s, 4 * s, slab)
    isoBlock(ctx, px - 4.6 * s, py + 2.0 * s, 3.2 * s, 1.6 * s, 6 * s, scaleRGB(base, 1.02))
  } else {
    const shard = scaleRGB(base, 1.28)
    for (let i = 0; i < 3; i++) {
      const a = (hash2(x * 37 + i, y * 41 + i) - 0.5) * 13 * s
      const b = (hash2(x * 43 + i, y * 19 + i) - 0.5) * 6 * s
      const r = (2 + hash2(x * 11 + i, y * 5 + i) * 2.6) * s
      ctx.fillStyle = rgbStr(scaleRGB(shard, i === 0 ? 1 : 0.7))
      ctx.beginPath()
      ctx.moveTo(px + a - r, py + b); ctx.lineTo(px + a, py + b - r * 0.9)
      ctx.lineTo(px + a + r, py + b); ctx.lineTo(px + a, py + b + r * 0.45)
      ctx.closePath(); ctx.fill()
    }
  }
}

/**
 * Haritayı offscreen canvas'a çizer.
 * @returns {{canvas: HTMLCanvasElement, ox: number, oy: number}}
 *   ox/oy — tile (0,0)'ın bake canvas'ındaki ekran ofseti
 */
export function bakeTerrain(map) {
  const W = map.width, H = map.height
  const field  = elevField(map)
  const topPad = Math.max(0, field.max)
  const botPad = SKIRT + Math.max(0, -field.min)

  const canvas = document.createElement('canvas')
  canvas.width  = (W + H) * hw
  canvas.height = (W + H) * hh + topPad + botPad
  const ox = H * hw
  const oy = hh + topPad

  const ctx = canvas.getContext('2d')

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const id = map.tiles[y][x]
      const e  = field.data[y * W + x]
      const sx = (x - y) * hw + ox
      const sy = (x + y) * hh + oy - e

      const base   = toRGB(TILE_TOP[id] ?? '#2a2f36')
      const grain  = (hash2(x, y) - 0.5) * 0.11
      const patch  = (patchNoise(x, y, 5) - 0.5) * 0.18
      const region = (patchNoise(x + 101, y + 57, 19) - 0.5) * 0.16
      const shade  = 1 + grain + patch + region
      const top    = scaleRGB(base, shade)

      const n = { x: sx,      y: sy - hh }
      const eC= { x: sx + hw, y: sy }
      const s = { x: sx,      y: sy + hh }
      const w = { x: sx - hw, y: sy }

      const eSW = tileElev(map, x,     y + 1)
      const eSE = tileElev(map, x + 1, y)
      const eNW = tileElev(map, x - 1, y)
      const eNE = tileElev(map, x,     y - 1)

      const dropSW = Math.max(0, e - eSW) + (y === H - 1 ? SKIRT : 0)
      const dropSE = Math.max(0, e - eSE) + (x === W - 1 ? SKIRT : 0)

      if (dropSW > 0) {
        ctx.fillStyle = rgbStr(mixRGB(scaleRGB(base, LIGHT_SW), AMBIENT, 0.24))
        ctx.beginPath()
        ctx.moveTo(w.x, w.y); ctx.lineTo(s.x, s.y)
        ctx.lineTo(s.x, s.y + dropSW); ctx.lineTo(w.x, w.y + dropSW)
        ctx.closePath(); ctx.fill()
      }
      if (dropSE > 0) {
        ctx.fillStyle = rgbStr(mixRGB(scaleRGB(base, LIGHT_SE), AMBIENT, 0.32))
        ctx.beginPath()
        ctx.moveTo(s.x, s.y); ctx.lineTo(eC.x, eC.y)
        ctx.lineTo(eC.x, eC.y + dropSE); ctx.lineTo(s.x, s.y + dropSE)
        ctx.closePath(); ctx.fill()
      }

      // Duvar dibine doğru koyulaşma — duvarların düz görünmesini engeller
      if (dropSW > 6 || dropSE > 6) {
        const d = Math.max(dropSW, dropSE)
        ctx.fillStyle = 'rgba(0,0,0,0.22)'
        ctx.beginPath()
        ctx.moveTo(w.x, w.y + dropSW); ctx.lineTo(s.x, s.y + dropSW)
        ctx.lineTo(eC.x, eC.y + dropSE)
        ctx.lineTo(eC.x, eC.y + dropSE - d * 0.35)
        ctx.lineTo(s.x, s.y + dropSW - d * 0.35)
        ctx.lineTo(w.x, w.y + dropSW - d * 0.35)
        ctx.closePath(); ctx.fill()
      }

      ctx.fillStyle = rgbStr(top)
      ctx.beginPath()
      ctx.moveTo(n.x, n.y); ctx.lineTo(eC.x, eC.y)
      ctx.lineTo(s.x, s.y); ctx.lineTo(w.x, w.y)
      ctx.closePath(); ctx.fill()

      // Aynı seviyedeki farklı tür sınırlarını tırtıklı bantla karıştır
      if (id !== 0 && !LIQUID_IDS.has(id)) {
        const blend = [
          [x - 1, y, eNW, w,  n,  1],
          [x, y - 1, eNE, n,  eC, 2],
          [x, y + 1, eSW, w,  s,  3],
          [x + 1, y, eSE, s,  eC, 4],
        ]
        for (const [nx, ny, ne, p1, p2, salt] of blend) {
          if (ne !== e) continue
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue
          const nid = map.tiles[ny][nx]
          if (nid === id || nid === 0 || LIQUID_IDS.has(nid)) continue
          edgeBlend(ctx, p1, p2, sx, sy,
            scaleRGB(toRGB(TILE_TOP[nid] ?? '#2a2f36'), shade), x, y, salt)
        }
      }

      // Yüzey dokusu — sabit hash ile üretilen benekler
      const speckles = LIQUID_IDS.has(id) ? 2 : 5
      for (let i = 0; i < speckles; i++) {
        const u = hash2(x * 7 + i * 31, y * 13 + i * 17) * 2 - 1
        const v = hash2(x * 3 + i * 47, y * 11 + i * 23) * 2 - 1
        if (Math.abs(u) + Math.abs(v) > 0.88) continue
        const lighten = hash2(x * 5 + i, y * 19 + i * 7) > 0.5
        const k  = lighten ? 1.22 : 0.80
        const rr = 1.2 + hash2(x + i * 3, y + i * 9) * 2.2
        ctx.fillStyle = rgbStr(scaleRGB(top, k))
        ctx.globalAlpha = 0.42
        ctx.beginPath()
        ctx.ellipse(sx + u * hw * 0.86, sy + v * hh * 0.86, rr, rr * 0.5, 0, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1

      // Komşuluk gölgesi — yalnız daha yüksek komşuların baktığı kenarlarda
      if (eNW > e) aoBand(ctx, n, w,  sx, sy, Math.min(0.34, (eNW - e) * 0.030))
      if (eNE > e) aoBand(ctx, n, eC, sx, sy, Math.min(0.30, (eNE - e) * 0.026))
      if (eSW > e) aoBand(ctx, w, s,  sx, sy, Math.min(0.22, (eSW - e) * 0.020))
      if (eSE > e) aoBand(ctx, s, eC, sx, sy, Math.min(0.22, (eSE - e) * 0.020))

      // Sol-üstten gelen ışığın yakaladığı sırt çizgisi
      if (e > eNW || e > eNE) {
        ctx.strokeStyle = 'rgba(255,255,255,0.10)'
        ctx.lineWidth = 1
        ctx.beginPath()
        if (e > eNW) { ctx.moveTo(w.x, w.y); ctx.lineTo(n.x, n.y) }
        if (e > eNE) { ctx.moveTo(n.x, n.y); ctx.lineTo(eC.x, eC.y) }
        ctx.stroke()
      }

      bakeProp(ctx, map, x, y, id, sx, sy, top)
    }
  }

  return { canvas, ox, oy, maxElev: topPad, skirt: botPad }
}
