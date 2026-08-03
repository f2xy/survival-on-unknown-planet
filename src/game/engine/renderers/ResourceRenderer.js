/**
 * Kaynak düğümü render sistemi
 * Her kaynak türü kendi siluetine sahip küçük bir küme olarak çizilir —
 * tile'ı tamamen kaplayan tek elmas yerine araziye oturan prop
 */

import { ISO } from '../../utils/IsometricUtils.js'
import { RESOURCE_TYPES } from '../../world/ResourceNodes.js'
import { darken, hash2, toRGB, rgbStr, scaleRGB, drawGlow } from './ColorUtils.js'
import { tileElevAt } from './TerrainBaker.js'

const hw = ISO.TILE_W / 2
const hh = ISO.TILE_H / 2

/**
 * Küme siluet parametreleri
 *   count  — parça sayısı
 *   h      — en uzun parçanın yüksekliği (px)
 *   w      — parça yarı-genişliği (tile yarı-genişliğine oran)
 *   sharp  — 1: sivri kristal, 0: düz tepeli blok
 *   spread — parçaların tile içine yayılımı
 */
const SHAPE = {
  crystal_shard: { count: 4, h: 24, w: 0.30, sharp: 1.00, spread: 0.48 },
  alien_crystal: { count: 3, h: 30, w: 0.26, sharp: 1.00, spread: 0.40 },
  alien_plant:   { count: 5, h: 18, w: 0.22, sharp: 0.80, spread: 0.55 },
  scrap_metal:   { count: 5, h: 11, w: 0.42, sharp: 0.20, spread: 0.52 },
  rock:          { count: 4, h: 13, w: 0.48, sharp: 0.12, spread: 0.50 },
}

const DEFAULT_SHAPE = SHAPE.rock

export class ResourceRenderer {
  constructor(ctx) {
    this.ctx = ctx
  }

  draw(nodes, camera, animTick = 0, deployMode = false, hoveredId = null, map = null, view = null) {
    const { ctx } = this

    for (const node of nodes) {
      if (node.remaining <= 0) continue
      const def = RESOURCE_TYPES[node.type]
      if (!def) continue

      const sc   = ISO.toScreen(node.tx, node.ty, camera.x, camera.y)
      if (view && (sc.x < view.x0 - 56 || sc.x > view.x1 + 56 ||
                   sc.y < view.y0 - 72 || sc.y > view.y1 + 72)) continue
      const baseY = sc.y - tileElevAt(map, node.tx, node.ty)
      const shape = SHAPE[node.type] ?? DEFAULT_SHAPE

      const isHovered = node.id === hoveredId
      const pulse     = Math.sin(animTick * 0.06 + node.tx * 0.3)
      const rgb       = toRGB(def.color)

      // Düğüm başına siluet varyasyonu — aynı tür kümeler tek tip görünmesin
      const vs    = 0.74 + hash2(node.tx * 91 + 5, node.ty * 47 + 11) * 0.62
      const extra = hash2(node.tx * 13 + 3, node.ty * 29 + 7)
      const count = Math.max(2, shape.count + (extra > 0.66 ? 1 : extra < 0.22 ? -1 : 0))

      // Zemin lekesi — kümeyi araziye bağlar
      ctx.fillStyle = 'rgba(0,0,0,0.28)'
      ctx.beginPath()
      ctx.ellipse(sc.x, baseY + 2, hw * 0.62 * vs, hh * 0.62 * vs, 0, 0, Math.PI * 2)
      ctx.fill()

      // Kümenin eteğine saçılmış küçük döküntü
      for (let i = 0; i < 3; i++) {
        const rx = (hash2(node.tx * 53 + i, node.ty * 37 + i * 3) - 0.5) * hw * 1.2
        const ry = (hash2(node.tx * 19 + i, node.ty * 61 + i * 5) - 0.5) * hh * 1.1
        const rr = 1.4 + hash2(node.tx + i * 11, node.ty + i * 13) * 1.6
        ctx.fillStyle = rgbStr(scaleRGB(rgb, 0.34))
        ctx.beginPath()
        ctx.moveTo(sc.x + rx - rr, baseY + ry)
        ctx.lineTo(sc.x + rx, baseY + ry - rr * 0.55)
        ctx.lineTo(sc.x + rx + rr, baseY + ry)
        ctx.lineTo(sc.x + rx, baseY + ry + rr * 0.4)
        ctx.closePath(); ctx.fill()
      }

      drawGlow(ctx, sc.x, baseY, def.color,
        (isHovered ? 0.34 : deployMode ? 0.26 : 0.15) + pulse * 0.05,
        isHovered ? 46 : 34)

      // Parçalar arkadan öne — kendi aralarında doğru sıralanır
      const pieces = []
      for (let i = 0; i < count; i++) {
        const a = hash2(node.tx * 31 + i * 7, node.ty * 17 + i * 13) * 2 - 1
        const b = hash2(node.tx * 11 + i * 23, node.ty * 41 + i * 5) * 2 - 1
        const s = 0.55 + hash2(node.tx + i * 3, node.ty + i * 9) * 0.55
        pieces.push({
          x: sc.x + a * hw * shape.spread,
          y: baseY + b * hh * shape.spread,
          w: hw * shape.w * s * vs,
          h: shape.h * s * vs,
          lean: (hash2(node.tx * 3 + i, node.ty * 7 + i) - 0.5) * shape.sharp * 0.5,
        })
      }
      pieces.sort((p, q) => p.y - q.y)

      for (const p of pieces) {
        const apexX = p.x + p.lean * p.w * 2
        const apexY = p.y - p.h
        const tipW  = p.w * (1 - shape.sharp) * 0.9

        // Sağ yüz (ışıktan uzak)
        ctx.fillStyle = rgbStr(scaleRGB(rgb, 0.42))
        ctx.beginPath()
        ctx.moveTo(p.x, p.y + p.w * 0.5)
        ctx.lineTo(p.x + p.w, p.y)
        ctx.lineTo(apexX + tipW, apexY)
        ctx.lineTo(apexX, apexY + tipW * 0.5)
        ctx.closePath(); ctx.fill()

        // Sol yüz (sol-üstten gelen ışığı alır)
        ctx.fillStyle = rgbStr(scaleRGB(rgb, 0.78))
        ctx.beginPath()
        ctx.moveTo(p.x, p.y + p.w * 0.5)
        ctx.lineTo(p.x - p.w, p.y)
        ctx.lineTo(apexX - tipW, apexY)
        ctx.lineTo(apexX, apexY + tipW * 0.5)
        ctx.closePath(); ctx.fill()

        // Sırt / tepe parlaması
        ctx.strokeStyle = rgbStr(scaleRGB(rgb, 1.35))
        ctx.lineWidth   = 1
        ctx.beginPath()
        ctx.moveTo(p.x, p.y + p.w * 0.5)
        ctx.lineTo(apexX, apexY + tipW * 0.5)
        ctx.stroke()

        // Sivri kümelerde uçtan sızan iç ışık
        if (shape.sharp > 0.6) {
          ctx.fillStyle = rgbStr(scaleRGB(rgb, 1.7))
          ctx.beginPath()
          ctx.arc(apexX, apexY + 1, Math.max(1, p.w * 0.28), 0, Math.PI * 2)
          ctx.fill()
        }
      }

      if (deployMode || isHovered) {
        const pad = 3 + pulse * 1.5
        ctx.strokeStyle = def.color
        ctx.lineWidth   = isHovered ? 1.5 : 1.2
        ctx.shadowColor = def.glowColor
        ctx.shadowBlur  = isHovered ? 14 : 10
        ctx.beginPath()
        ctx.moveTo(sc.x,            baseY - hh - pad)
        ctx.lineTo(sc.x + hw + pad, baseY)
        ctx.lineTo(sc.x,            baseY + hh + pad)
        ctx.lineTo(sc.x - hw - pad, baseY)
        ctx.closePath(); ctx.stroke()
        ctx.shadowBlur = 0
      }

      if (isHovered) {
        const label  = def.name
        const remPct = Math.round((node.remaining / node.totalAmount) * 100)
        const labelY = baseY - shape.h * vs - 16

        ctx.font      = '8px Orbitron, monospace'
        ctx.textAlign = 'center'
        const tw = ctx.measureText(label).width
        ctx.fillStyle = 'rgba(0,10,20,0.75)'
        ctx.fillRect(sc.x - tw / 2 - 5, labelY - 10, tw + 10, 14)
        ctx.fillStyle   = def.color
        ctx.shadowColor = def.glowColor
        ctx.shadowBlur  = 8
        ctx.fillText(label, sc.x, labelY)
        ctx.shadowBlur  = 0
        ctx.fillStyle   = 'rgba(255,255,255,0.55)'
        ctx.font        = '7px Orbitron, monospace'
        ctx.fillText(remPct + '%', sc.x, labelY + 10)
        ctx.textAlign   = 'left'
      }

      // Tükenme çubuğu
      const pct  = node.remaining / node.totalAmount
      const barW = hw * 1.1
      const barY = baseY + hh * 0.7
      ctx.fillStyle = 'rgba(0,0,0,0.55)'
      ctx.fillRect(sc.x - barW / 2, barY, barW, 2)
      ctx.fillStyle = darken(def.color, 1)
      ctx.fillRect(sc.x - barW / 2, barY, barW * pct, 2)
    }
  }
}
