/**
 * Atmosfer katmanı
 *
 * Sahneyi üç adımda "gezegen havasına" sokar:
 *   1. grade()     — gün/gece renk derecelendirmesi (ışık renginin multiply'ı)
 *   2. lightPass() — karanlıkta parlayan ışık kaynakları (additive)
 *   3. fog()       — ufuk sisi ve zemin oturtma gradyanı
 */

import { mixRGB, rgbStr, toRGB } from './ColorUtils.js'

const PHASE_LIGHT = {
  DAWN:  [255, 198, 160],
  DAY:   [255, 250, 240],
  DUSK:  [255, 160, 120],
  NIGHT: [255, 250, 240],
  LATE:  [255, 250, 240],
}

const PHASE_FOG = {
  DAWN:  '#4a3c4c',
  DAY:   '#33495e',
  DUSK:  '#503437',
  NIGHT: '#162441',
  LATE:  '#131e3a',
}

const NIGHT_LIGHT = [98, 128, 188]
const MAX_DARKNESS = 0.45

/** Gün/gece renk derecelendirmesi — ışık renginin sahneyle çarpımı */
export function grade(ctx, w, h, darkness = 0, phaseKey = 'DAY') {
  const k     = Math.min(1, Math.max(0, darkness / MAX_DARKNESS))
  const warm  = PHASE_LIGHT[phaseKey] ?? PHASE_LIGHT.DAY
  const light = mixRGB(warm, NIGHT_LIGHT, k)

  if (light[0] > 250 && light[1] > 246 && light[2] > 234) return

  ctx.save()
  ctx.globalCompositeOperation = 'multiply'
  ctx.fillStyle = rgbStr(light)
  ctx.fillRect(0, 0, w, h)
  ctx.restore()
}

/**
 * Işık kaynakları — karanlık arttıkça güçlenir
 * @param {Array<{x:number,y:number,color:string,radius:number,strength:number}>} lights
 */
export function lightPass(ctx, lights, darkness = 0) {
  if (!lights.length) return
  const boost = 0.22 + Math.min(1, darkness / MAX_DARKNESS) * 0.95

  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  for (const l of lights) {
    const [r, g, b] = toRGB(l.color)
    const a = l.strength * boost
    if (a <= 0.01) continue
    const grd = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.radius)
    grd.addColorStop(0,    'rgba(' + r + ',' + g + ',' + b + ',' + a.toFixed(3) + ')')
    grd.addColorStop(0.45, 'rgba(' + r + ',' + g + ',' + b + ',' + (a * 0.32).toFixed(3) + ')')
    grd.addColorStop(1,    'rgba(' + r + ',' + g + ',' + b + ',0)')
    ctx.fillStyle = grd
    ctx.beginPath()
    ctx.ellipse(l.x, l.y, l.radius, l.radius * 0.55, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

/** Ufuk sisi — üstte yoğun, ekran ortasında biter; altta hafif oturtma gölgesi */
export function fog(ctx, w, h, darkness = 0, phaseKey = 'DAY') {
  const hex = PHASE_FOG[phaseKey] ?? PHASE_FOG.DAY
  const [r, g, b] = toRGB(hex)
  const strength = 0.28 + Math.min(1, darkness / MAX_DARKNESS) * 0.12

  const top = ctx.createLinearGradient(0, 0, 0, h * 0.66)
  top.addColorStop(0,    'rgba(' + r + ',' + g + ',' + b + ',' + strength.toFixed(3) + ')')
  top.addColorStop(0.45, 'rgba(' + r + ',' + g + ',' + b + ',' + (strength * 0.34).toFixed(3) + ')')
  top.addColorStop(1,    'rgba(' + r + ',' + g + ',' + b + ',0)')
  ctx.fillStyle = top
  ctx.fillRect(0, 0, w, h * 0.66)

  const bot = ctx.createLinearGradient(0, h * 0.74, 0, h)
  bot.addColorStop(0, 'rgba(2,6,14,0)')
  bot.addColorStop(1, 'rgba(2,6,14,0.20)')
  ctx.fillStyle = bot
  ctx.fillRect(0, h * 0.74, w, h * 0.26)
}
