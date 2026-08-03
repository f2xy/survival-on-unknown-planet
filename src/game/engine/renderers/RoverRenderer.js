/**
 * Rover render sistemi
 * Roverları haritada izometrik küçük araç olarak çizer
 */

import { ISO } from '../../utils/IsometricUtils.js'
import { ROVER_STATUS } from '../../systems/RoverSystem.js'
import { darken } from './ColorUtils.js'
import { tileElevAt } from './TerrainBaker.js'

const hw = ISO.TILE_W / 2   // 32
const hh = ISO.TILE_H / 2   // 16

// Gövde boyutu (tile'ın yarısı)
const S   = 0.42
const B_H = 5    // gövde 3D yüksekliği (tile wallH ile uyumlu)
const C_H = 8    // kabin yüksekliği

// Durum renkleri
const STATUS_COLOR = {
  [ROVER_STATUS.IDLE]:       '#006688',
  [ROVER_STATUS.DEPLOYING]:  '#00e5ff',
  [ROVER_STATUS.COLLECTING]: '#44ff88',
  [ROVER_STATUS.RETURNING]:  '#ffc400',
  [ROVER_STATUS.DAMAGED]:    '#ff6600',
}

export class RoverRenderer {
  constructor(ctx) { this.ctx = ctx }

  /**
   * @param {object[]} rovers     - roverStore.rovers
   * @param {object[]} positions  - { tx, ty } dizisi (rovers ile aynı sıra)
   * @param {object}   camera     - { x, y }
   * @param {number}   animTick
   */
  draw(rovers, positions, camera, animTick = 0, map = null) {
    // Yalnızca haritada görünmesi gerekenler
    const visible = rovers
      .map((r, i) => ({ rover: r, pos: positions[i] }))
      .filter(({ rover: r }) =>
        r.status !== ROVER_STATUS.DESTROYED &&
        r.status !== ROVER_STATUS.BUILDING
      )
      // Derinlik sırası
      .sort((a, b) => (a.pos.tx + a.pos.ty) - (b.pos.tx + b.pos.ty))

    for (const { rover, pos } of visible) {
      this._drawRover(rover, pos, camera, animTick, map)
    }
  }

  _drawRover(rover, pos, camera, animTick, map) {
    const { ctx } = this
    const sc     = ISO.toScreen(pos.tx, pos.ty, camera.x, camera.y)
    sc.y -= tileElevAt(map, pos.tx, pos.ty)
    const color  = STATUS_COLOR[rover.status] ?? '#00e5ff'
    const isIdle = rover.status === ROVER_STATUS.IDLE
    const pulse  = Math.sin(animTick * 0.08 + pos.tx * 0.4 + pos.ty * 0.3)

    const rw = hw * S
    const rh = hh * S

    // Gövde köşeleri (tile oranlarında ama küçük ölçek)
    const bTop   = { x: sc.x,      y: sc.y - rh }
    const bRight = { x: sc.x + rw, y: sc.y }
    const bFront = { x: sc.x,      y: sc.y + rh }
    const bLeft  = { x: sc.x - rw, y: sc.y }

    ctx.shadowColor = color
    ctx.shadowBlur  = isIdle ? 6 : 16 + pulse * 5

    // Sol yan yüz
    ctx.fillStyle = darken(color, 0.32)
    ctx.beginPath()
    ctx.moveTo(bLeft.x,  bLeft.y)
    ctx.lineTo(bFront.x, bFront.y)
    ctx.lineTo(bFront.x, bFront.y + B_H)
    ctx.lineTo(bLeft.x,  bLeft.y  + B_H)
    ctx.closePath(); ctx.fill()

    // Sağ yan yüz
    ctx.fillStyle = darken(color, 0.22)
    ctx.beginPath()
    ctx.moveTo(bFront.x, bFront.y)
    ctx.lineTo(bRight.x, bRight.y)
    ctx.lineTo(bRight.x, bRight.y + B_H)
    ctx.lineTo(bFront.x, bFront.y + B_H)
    ctx.closePath(); ctx.fill()

    // Üst yüz (gövde)
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.moveTo(bTop.x,   bTop.y)
    ctx.lineTo(bRight.x, bRight.y)
    ctx.lineTo(bFront.x, bFront.y)
    ctx.lineTo(bLeft.x,  bLeft.y)
    ctx.closePath(); ctx.fill()

    // Kabin (gövdenin üstünde küçük yükseltilmiş bölüm)
    const cr = 0.48
    ctx.fillStyle = darken(color, 0.52)
    ctx.beginPath()
    ctx.moveTo(sc.x,           sc.y - rh * cr - C_H)
    ctx.lineTo(sc.x + rw * cr, sc.y            - C_H)
    ctx.lineTo(sc.x,           sc.y + rh * cr  - C_H)
    ctx.lineTo(sc.x - rw * cr, sc.y            - C_H)
    ctx.closePath(); ctx.fill()

    ctx.shadowBlur = 0

    // Durum lambası (kabin tepesinde parlayan nokta)
    const lightY = sc.y - rh * cr - C_H - 4
    ctx.globalAlpha = isIdle ? 0.45 + pulse * 0.1 : 0.85 + pulse * 0.15
    ctx.fillStyle   = color
    ctx.shadowColor = color
    ctx.shadowBlur  = isIdle ? 6 : 12 + pulse * 5
    ctx.beginPath()
    ctx.arc(sc.x, lightY, 2.5, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalAlpha = 1
    ctx.shadowBlur  = 0

    // Rover adı etiketi
    const labelY = lightY - 7
    ctx.font      = '7px Orbitron, monospace'
    ctx.textAlign = 'center'
    const tw = ctx.measureText(rover.name).width
    ctx.fillStyle = 'rgba(0,5,15,0.75)'
    ctx.fillRect(sc.x - tw / 2 - 3, labelY - 9, tw + 6, 10)
    ctx.fillStyle = color
    ctx.fillText(rover.name, sc.x, labelY)
    ctx.textAlign = 'left'

    // Hasar göstergesi
    if (rover.status === ROVER_STATUS.DAMAGED) {
      const pct  = rover.health / rover.maxHealth
      const barW = rw * 2
      ctx.fillStyle = 'rgba(0,0,0,0.6)'
      ctx.fillRect(sc.x - barW / 2, sc.y + B_H + 2, barW, 2)
      ctx.fillStyle = '#ff6600'
      ctx.fillRect(sc.x - barW / 2, sc.y + B_H + 2, barW * pct, 2)
    }

    // Seyahat ilerleme halkası (gönderiliyor / dönüyor)
    if (rover.mission &&
        (rover.status === ROVER_STATUS.DEPLOYING ||
         rover.status === ROVER_STATUS.RETURNING)) {
      const pct      = rover.mission.travelProgress / 100
      const arcR     = rw + 4
      const startAng = -Math.PI / 2
      ctx.lineWidth  = 1
      ctx.strokeStyle = 'rgba(255,255,255,0.15)'
      ctx.beginPath()
      ctx.arc(sc.x, sc.y, arcR, 0, Math.PI * 2)
      ctx.stroke()
      ctx.lineWidth   = 1.5
      ctx.strokeStyle = color
      ctx.shadowColor = color
      ctx.shadowBlur  = 6
      ctx.beginPath()
      ctx.arc(sc.x, sc.y, arcR, startAng, startAng + Math.PI * 2 * pct)
      ctx.stroke()
      ctx.shadowBlur = 0
    }
  }
}
