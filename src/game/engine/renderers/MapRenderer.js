/**
 * Harita (tile) render sistemi
 * Ön-pişirilmiş arazi katmanını çizer, üstüne canlı sıvı animasyonlarını bindirir
 */

import { ISO } from '../../utils/IsometricUtils.js'
import { TILE } from '../../world/TileTypes.js'
import { lerpColor, drawGlow } from './ColorUtils.js'
import { bakeTerrain, tileElevAt } from './TerrainBaker.js'

const hw = ISO.TILE_W / 2
const hh = ISO.TILE_H / 2

export class MapRenderer {
  constructor(ctx) {
    this.ctx     = ctx
    this._baked  = null
    this._bakeId = null
  }

  _terrain(map) {
    if (this._bakeId !== map) {
      this._baked  = bakeTerrain(map)
      this._bakeId = map
    }
    return this._baked
  }

  draw(map, camera, visibleRange, animTick = 0, view = null) {
    const { ctx } = this
    const t = this._terrain(map)

    const dx = camera.x - t.ox
    const dy = camera.y - t.oy

    // Yalnız ekranda görünen dilimi kopyala — dev bake canvas'ı her kare taşınmasın
    let sx0, sy0, sx1, sy1
    if (view) {
      sx0 = view.x0 - dx; sy0 = view.y0 - dy
      sx1 = view.x1 - dx; sy1 = view.y1 - dy
    } else {
      const { x0, y0, x1, y1 } = visibleRange
      sx0 = (x0 - y1) * hw + t.ox - hw
      sy0 = (x0 + y0) * hh + t.oy - hh - t.maxElev
      sx1 = (x1 - y0) * hw + t.ox + hw
      sy1 = (x1 + y1) * hh + t.oy + hh + t.skirt
    }

    sx0 = Math.max(0, Math.floor(sx0)); sy0 = Math.max(0, Math.floor(sy0))
    sx1 = Math.min(t.canvas.width,  Math.ceil(sx1))
    sy1 = Math.min(t.canvas.height, Math.ceil(sy1))

    const sw = sx1 - sx0, sh = sy1 - sy0
    if (sw > 0 && sh > 0) {
      ctx.drawImage(t.canvas, sx0, sy0, sw, sh, sx0 + dx, sy0 + dy, sw, sh)
    }

    this._drawLiquids(map, camera, visibleRange, animTick)
  }

  /** Su / lav / toksik havuz — bake edilemeyen animasyonlu yüzeyler */
  _drawLiquids(map, camera, visibleRange, animTick) {
    const { ctx } = this

    for (let y = visibleRange.y0; y <= visibleRange.y1; y++) {
      for (let x = visibleRange.x0; x <= visibleRange.x1; x++) {
        const id = map.tiles[y][x]
        if (id !== TILE.WATER.id && id !== TILE.LAVA.id && id !== TILE.TOXIC_POOL.id) continue

        const sc = ISO.toScreen(x, y, camera.x, camera.y)
        const cy = sc.y - tileElevAt(map, x, y)

        const wave = (Math.sin(animTick * 0.045 + (x + y) * 0.7) + 1) / 2
        let color, alpha
        if (id === TILE.WATER.id) {
          color = lerpColor('#16293a', '#27506e', wave); alpha = 0.55
        } else if (id === TILE.LAVA.id) {
          color = lerpColor('#4a2118', '#9c3a10', wave); alpha = 0.75
        } else {
          color = lerpColor('#2b3b25', '#456b2c', wave); alpha = 0.5
        }

        ctx.globalAlpha = alpha
        ctx.fillStyle   = color
        ctx.beginPath()
        ctx.moveTo(sc.x,      cy - hh)
        ctx.lineTo(sc.x + hw, cy)
        ctx.lineTo(sc.x,      cy + hh)
        ctx.lineTo(sc.x - hw, cy)
        ctx.closePath(); ctx.fill()
        ctx.globalAlpha = 1

        if (id === TILE.LAVA.id) {
          drawGlow(ctx, sc.x, cy, '#ff5a1e', 0.30 + wave * 0.20, 34)
        } else if (id === TILE.TOXIC_POOL.id) {
          drawGlow(ctx, sc.x, cy, '#6bff44', 0.14 + wave * 0.08, 26)
        }
      }
    }
  }
}
