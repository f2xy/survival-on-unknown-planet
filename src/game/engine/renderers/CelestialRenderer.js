/**
 * Gök cismi render sistemi
 *
 * Yıldız ve gezegen görselleri PlanetGenerator parametrelerinden türetilir —
 * hazır görsel yoktur. Aynı gezegen her zaman aynı yüzeyi üretir (seed'li).
 *
 * Yıldız : yüzey sıcaklığı → renk, parlaklık → yarıçap ve korona şiddeti
 * Gezegen: taban sıcaklık + atmosfer → iklim paleti, seed → kıta dağılımı,
 *          eksen eğikliği → dönüş ekseni, atmosfer kalınlığı → hale ve bulut
 */

import { hash2, mixRGB, rgbStr } from './ColorUtils.js'

// ── Yıldız ──────────────────────────────────────────────────────────────────

const BLACKBODY = [
  [2500, [255, 138, 74]],
  [3500, [255, 172, 112]],
  [5000, [255, 214, 168]],
  [6000, [255, 245, 232]],
  [7500, [226, 234, 255]],
  [10000, [176, 202, 255]],
]

/** Yüzey sıcaklığından (K) yıldız rengi */
export function starColorRGB(kelvin) {
  const k = Math.max(BLACKBODY[0][0], Math.min(BLACKBODY[BLACKBODY.length - 1][0], kelvin))
  for (let i = 0; i < BLACKBODY.length - 1; i++) {
    const [k0, c0] = BLACKBODY[i]
    const [k1, c1] = BLACKBODY[i + 1]
    if (k <= k1) return mixRGB(c0, c1, (k - k0) / (k1 - k0))
  }
  return BLACKBODY[BLACKBODY.length - 1][1]
}

const _starTex = new WeakMap()

/** Yıldız yüzeyi granülasyonu — bir kez üretilip döndürülerek kullanılır */
function starGranules(star, size) {
  let tex = _starTex.get(star)
  if (tex && tex.width === size) return tex

  tex = document.createElement('canvas')
  tex.width = tex.height = size
  const g = tex.getContext('2d')
  const salt = (star.surfaceTemp | 0) % 977

  for (let i = 0; i < 620; i++) {
    const a = hash2(i * 13 + salt, i * 7) * Math.PI * 2
    const r = Math.sqrt(hash2(i * 31, i * 17 + salt)) * size * 0.5
    const rr = 1 + hash2(i * 5 + salt, i * 23) * size * 0.022
    const light = hash2(i * 3, i * 41 + salt) > 0.5
    g.fillStyle = light ? 'rgba(255,246,220,0.13)' : 'rgba(96,34,0,0.13)'
    g.beginPath()
    g.ellipse(size / 2 + Math.cos(a) * r, size / 2 + Math.sin(a) * r,
      rr, rr * (0.55 + hash2(i, i * 3 + salt) * 0.6), a, 0, Math.PI * 2)
    g.fill()
  }

  _starTex.set(star, tex)
  return tex
}

/**
 * Yıldızı çizer.
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} star - planet.star
 * @param {number} t - animasyon tick'i (saniye)
 */
export function drawStar(ctx, w, h, star, t = 0) {
  ctx.clearRect(0, 0, w, h)
  if (!star) return

  const cx = w / 2, cy = h / 2
  const rgb = starColorRGB(star.surfaceTemp)
  const lum = Math.max(0.005, star.luminosity)

  const sizeK = Math.max(0.42, Math.min(1, 0.42 + 0.17 * Math.log10(lum * 1000)))
  const R = Math.min(w, h) * 0.30 * sizeK
  const flick = 1 + Math.sin(t * 1.7) * 0.012 + Math.sin(t * 4.3) * 0.008

  const coronaK = Math.max(0.6, Math.min(2.0, 0.72 + Math.log10(lum * 100) * 0.30))
  const cs = (a) => `rgba(${rgb[0] | 0},${rgb[1] | 0},${rgb[2] | 0},${a})`

  ctx.save()
  ctx.globalCompositeOperation = 'lighter'

  // Korona — dıştan içe, sıcak halkaya doğru yoğunlaşır
  for (const [mult, alpha, inner] of [[2.9, 0.07, 0.75], [1.85, 0.13, 0.80], [1.28, 0.26, 0.86]]) {
    const rr = R * mult * coronaK * flick
    const grd = ctx.createRadialGradient(cx, cy, R * inner, cx, cy, rr)
    grd.addColorStop(0, cs(alpha))
    grd.addColorStop(0.35, cs(alpha * 0.42))
    grd.addColorStop(1, cs(0))
    ctx.fillStyle = grd
    ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.fill()
  }

  // Protuberanslar — limbde nefes alan yumuşak parlamalar
  ctx.translate(cx, cy)
  for (let i = 0; i < 5; i++) {
    const a   = i * 1.27 + t * 0.05
    const amp = (0.16 + Math.abs(Math.sin(t * 0.7 + i * 2.3)) * 0.30) * R
    const px  = Math.cos(a) * R * 0.97
    const py  = Math.sin(a) * R * 0.97
    const g   = ctx.createRadialGradient(px, py, 0, px, py, amp)
    g.addColorStop(0, cs(0.26))
    g.addColorStop(0.5, cs(0.09))
    g.addColorStop(1, cs(0))
    ctx.fillStyle = g
    ctx.beginPath(); ctx.arc(px, py, amp, 0, Math.PI * 2); ctx.fill()
  }
  ctx.restore()

  // Yüzey — merkez sıcak, kenar limb kararmasıyla söner
  const core = mixRGB(rgb, [255, 255, 255], 0.30)
  const disc = ctx.createRadialGradient(cx - R * 0.14, cy - R * 0.14, R * 0.05, cx, cy, R)
  disc.addColorStop(0, rgbStr(core))
  disc.addColorStop(0.55, rgbStr(rgb))
  disc.addColorStop(0.88, rgbStr(mixRGB(rgb, [120, 40, 0], 0.35)))
  disc.addColorStop(1, rgbStr(mixRGB(rgb, [70, 16, 0], 0.62)))
  ctx.fillStyle = disc
  ctx.beginPath(); ctx.arc(cx, cy, R * flick, 0, Math.PI * 2); ctx.fill()

  // Granülasyon
  const tex = starGranules(star, 256)
  ctx.save()
  ctx.beginPath(); ctx.arc(cx, cy, R * flick * 0.985, 0, Math.PI * 2); ctx.clip()
  ctx.globalAlpha = 0.8
  ctx.translate(cx, cy)
  ctx.rotate(t * 0.03)
  ctx.drawImage(tex, -R, -R, R * 2, R * 2)
  ctx.restore()

  // Sıcak kenar halkası
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.strokeStyle = cs(0.30)
  ctx.lineWidth = Math.max(1, R * 0.05)
  ctx.beginPath(); ctx.arc(cx, cy, R * flick - ctx.lineWidth * 0.5, 0, Math.PI * 2); ctx.stroke()
  ctx.restore()
}

// ── Gezegen ─────────────────────────────────────────────────────────────────

const STRIP_W = 256
const STRIP_H = 128

/** Yatayda sarmalanan value-noise — dönüşte dikiş görünmesin diye periyodik */
function pnoise(x, y, cell, periodX, salt) {
  const gx = Math.floor(x / cell), gy = Math.floor(y / cell)
  const fx = x / cell - gx, fy = y / cell - gy
  const sx = fx * fx * (3 - 2 * fx)
  const sy = fy * fy * (3 - 2 * fy)
  const wrap = (g) => ((g % periodX) + periodX) % periodX
  const a = hash2(wrap(gx) + salt, gy)
  const b = hash2(wrap(gx + 1) + salt, gy)
  const c = hash2(wrap(gx) + salt, gy + 1)
  const d = hash2(wrap(gx + 1) + salt, gy + 1)
  const top = a + (b - a) * sx
  const bot = c + (d - c) * sx
  return top + (bot - top) * sy
}

function fbm(x, y, salt) {
  return pnoise(x, y, 64, 4,  salt)      * 0.50 +
         pnoise(x, y, 32, 8,  salt + 7)  * 0.27 +
         pnoise(x, y, 16, 16, salt + 13) * 0.15 +
         pnoise(x, y, 8,  32, salt + 29) * 0.08
}

/** Taban sıcaklık + atmosferden iklim paleti */
export function climateOf(planet) {
  const temp = planet?.thermal?.baseTemp ?? 0
  const atm  = planet?.atmosphere
  const oxy  = atm?.oxygenRatio ?? 0

  if (temp > 420) return {
    key: 'MOLTEN', label: 'ERİMİŞ',
    low: [16, 7, 5], land: [46, 20, 13], high: [104, 46, 22],
    ice: null, glow: [255, 110, 30], oceanLevel: 0.52,
  }
  if (temp > 120) return {
    key: 'SCORCHED', label: 'KAVRULMUŞ',
    low: [48, 20, 12], land: [124, 60, 32], high: [196, 118, 62],
    ice: null, glow: [255, 150, 60], oceanLevel: 0.40,
  }
  if (temp > 45) return {
    key: 'DESERT', label: 'ÇÖL',
    low: [70, 42, 22], land: [152, 104, 58], high: [220, 178, 120],
    ice: null, glow: null, oceanLevel: 0.38,
  }
  if (temp > -10) {
    const lush = oxy >= 0.15
    return {
      key: lush ? 'TEMPERATE' : 'ARID', label: lush ? 'ILIMAN' : 'KURAK',
      low:  lush ? [14, 42, 74] : [62, 46, 30],
      land: lush ? [52, 96, 50] : [138, 106, 70],
      high: lush ? [140, 162, 104] : [204, 176, 132],
      ice: [232, 244, 255], glow: null,
      oceanLevel: lush ? 0.50 : 0.36,
    }
  }
  if (temp > -70) return {
    key: 'TUNDRA', label: 'DONMUŞ',
    low: [28, 44, 62], land: [96, 118, 138], high: [182, 204, 222],
    ice: [226, 240, 252], glow: null, oceanLevel: 0.44,
  }
  return {
    key: 'GLACIAL', label: 'BUZUL',
    low: [58, 88, 118], land: [148, 180, 208], high: [230, 244, 255],
    ice: [244, 250, 255], glow: null, oceanLevel: 0.40,
  }
}

const _planetTex = new WeakMap()

/** Gezegen yüzeyi ve bulut katmanını eşdikdörtgen şerit olarak üretir */
function planetStrips(planet) {
  let cached = _planetTex.get(planet)
  if (cached) return cached

  const cl   = climateOf(planet)
  const salt = ((planet.seed ?? 1) | 0) % 4093
  const temp = planet.thermal?.baseTemp ?? 0
  const atm  = planet.atmosphere ?? {}

  // Kutup buzulu — yalnız serin gezegenlerde, soğudukça ekvatora doğru genişler
  const capLat = (cl.ice && temp < 20)
    ? Math.max(0.30, Math.min(0.95, 0.95 - (20 - temp) / 95))
    : 2

  const surf = document.createElement('canvas')
  surf.width = STRIP_W; surf.height = STRIP_H
  const sctx = surf.getContext('2d')
  const img  = sctx.createImageData(STRIP_W, STRIP_H)
  const px   = img.data

  for (let y = 0; y < STRIP_H; y++) {
    const latN = Math.abs(y / (STRIP_H - 1) - 0.5) * 2   // 0 ekvator, 1 kutup
    for (let x = 0; x < STRIP_W; x++) {
      let n = fbm(x, y, salt)
      n += Math.cos(latN * 5.5) * 0.02
      n = Math.max(0, Math.min(1, n))
      // Kontrast eğrisi — kıta sınırlarını belirginleştirir
      n = n * n * (3 - 2 * n)

      let c
      if (n < cl.oceanLevel) {
        c = mixRGB(cl.low, cl.land, n / Math.max(0.001, cl.oceanLevel) * 0.35)
      } else {
        const k = (n - cl.oceanLevel) / Math.max(0.001, 1 - cl.oceanLevel)
        c = mixRGB(cl.land, cl.high, k)
      }

      if (cl.glow && n > 0.74) {
        c = mixRGB(c, cl.glow, Math.min(1, (n - 0.74) * 3.4))
      }

      if (latN > capLat) {
        let k = Math.min(1, (latN - capLat) / Math.max(0.05, 1 - capLat))
        k = k * k * (3 - 2 * k)
        c = mixRGB(c, cl.ice, k * 0.85)
      }

      const i = (y * STRIP_W + x) * 4
      px[i] = c[0] | 0; px[i + 1] = c[1] | 0; px[i + 2] = c[2] | 0; px[i + 3] = 255
    }
  }
  sctx.putImageData(img, 0, 0)

  // Bulut katmanı — atmosfer varsa ve yeterince kalınsa
  let clouds = null
  const thick = atm.thickness ?? 0
  if (atm.type && atm.type !== 'NONE' && thick > 0.45) {
    clouds = document.createElement('canvas')
    clouds.width = STRIP_W; clouds.height = STRIP_H
    const cctx = clouds.getContext('2d')
    const cimg = cctx.createImageData(STRIP_W, STRIP_H)
    const cpx  = cimg.data
    const tint = atm.color ? hexRGB(atm.color) : [255, 255, 255]
    const cloudy = Math.min(0.85, 0.24 + thick * 0.30)

    for (let y = 0; y < STRIP_H; y++) {
      const band = 0.5 + Math.sin(y / STRIP_H * Math.PI * 6) * 0.16
      for (let x = 0; x < STRIP_W; x++) {
        const n = fbm(x, y * 0.55, salt + 311) * 0.72 + band * 0.28
        const a = Math.max(0, n - (1 - cloudy)) * 2.6
        const i = (y * STRIP_W + x) * 4
        const c = mixRGB([255, 255, 255], tint, 0.35)
        cpx[i] = c[0] | 0; cpx[i + 1] = c[1] | 0; cpx[i + 2] = c[2] | 0
        cpx[i + 3] = Math.min(235, a * 255) | 0
      }
    }
    cctx.putImageData(cimg, 0, 0)
  }

  cached = { surf: tile2x(surf), clouds: clouds ? tile2x(clouds) : null, climate: cl }
  _planetTex.set(planet, cached)
  return cached
}

/** Şeridi yan yana iki kez çizer — küre eşlemesinde kaynak dikdörtgeni taşmasın */
function tile2x(src) {
  const c = document.createElement('canvas')
  c.width = src.width * 2; c.height = src.height
  const x = c.getContext('2d')
  x.drawImage(src, 0, 0)
  x.drawImage(src, src.width, 0)
  return c
}

function hexRGB(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]
}

/**
 * Eşdikdörtgen şeridi küreye sarar. Sütun genişlikleri asin ile hesaplandığı
 * için boylamlar limbe doğru sıkışır.
 */
function wrapSphere(ctx, strip, cx, cy, R, rot, alpha = 1) {
  const cols = Math.max(24, Math.floor(R * 0.7))
  ctx.save()
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip()
  ctx.globalAlpha = alpha

  for (let i = 0; i < cols; i++) {
    const u0 = -1 + (2 * i) / cols
    const u1 = -1 + (2 * (i + 1)) / cols
    const lam0 = Math.asin(Math.max(-1, Math.min(1, u0)))
    const lam1 = Math.asin(Math.max(-1, Math.min(1, u1)))

    const sx = (((lam0 / (Math.PI * 2) + rot) % 1) + 1) % 1 * STRIP_W
    const sw = Math.max(0.5, (lam1 - lam0) / (Math.PI * 2) * STRIP_W)

    const um = (u0 + u1) / 2
    const hCol = Math.sqrt(Math.max(0, 1 - um * um)) * R
    ctx.drawImage(strip, sx, 0, sw, STRIP_H,
      cx + u0 * R, cy - hCol, (u1 - u0) * R + 0.7, hCol * 2)
  }
  ctx.restore()
}

/**
 * Gezegeni çizer.
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} planet - worldStore.planet
 * @param {number} t - animasyon tick'i (saniye)
 */
export function drawPlanet(ctx, w, h, planet, t = 0) {
  ctx.clearRect(0, 0, w, h)
  if (!planet) return

  const cx = w / 2, cy = h / 2
  const R  = Math.min(w, h) * 0.36
  const tex = planetStrips(planet)
  const atm = planet.atmosphere ?? {}
  const starRGB = starColorRGB(planet.star?.surfaceTemp ?? 5500)
  const tilt = ((planet.physical?.axialTiltDeg ?? 0) * Math.PI) / 180

  // Atmosfer halesi — disk dışına taşan yumuşak kabuk
  const thick = atm.thickness ?? 0
  if (atm.type && atm.type !== 'NONE') {
    const aRGB = atm.color ? hexRGB(atm.color) : [140, 180, 220]
    const haloR = R * (1.09 + Math.min(0.26, thick * 0.11))
    const grd = ctx.createRadialGradient(cx, cy, R * 0.94, cx, cy, haloR)
    grd.addColorStop(0, `rgba(${aRGB[0]},${aRGB[1]},${aRGB[2]},${(0.18 + thick * 0.07).toFixed(3)})`)
    grd.addColorStop(1, `rgba(${aRGB[0]},${aRGB[1]},${aRGB[2]},0)`)
    ctx.fillStyle = grd
    ctx.beginPath(); ctx.arc(cx, cy, haloR, 0, Math.PI * 2); ctx.fill()
  }

  // Dönme ekseni — küre önüne geçmemesi için önce çizilir
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(tilt)
  ctx.strokeStyle = 'rgba(0,229,255,0.28)'
  ctx.lineWidth = 1
  ctx.setLineDash([3, 4])
  ctx.beginPath()
  ctx.moveTo(0, -R * 1.26); ctx.lineTo(0, R * 1.26)
  ctx.stroke()
  ctx.setLineDash([])
  ctx.restore()

  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(tilt)
  ctx.translate(-cx, -cy)

  wrapSphere(ctx, tex.surf, cx, cy, R, (t * 0.010) % 1)
  if (tex.clouds) wrapSphere(ctx, tex.clouds, cx, cy, R, (t * 0.016) % 1, 0.55)

  ctx.restore()

  ctx.save()
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip()

  // Yıldız ışığı — sol üstten, yıldızın renginde
  const lit = ctx.createRadialGradient(cx - R * 0.42, cy - R * 0.42, R * 0.05, cx - R * 0.25, cy - R * 0.25, R * 1.15)
  lit.addColorStop(0, `rgba(${starRGB[0] | 0},${starRGB[1] | 0},${starRGB[2] | 0},0.20)`)
  lit.addColorStop(0.5, 'rgba(0,0,0,0)')
  ctx.globalCompositeOperation = 'lighter'
  ctx.fillStyle = lit
  ctx.fillRect(cx - R, cy - R, R * 2, R * 2)

  // Terminatör — aydınlık yüzden geceye geçiş
  ctx.globalCompositeOperation = 'source-over'
  const term = ctx.createRadialGradient(cx - R * 0.42, cy - R * 0.42, R * 0.10, cx + R * 0.34, cy + R * 0.38, R * 1.45)
  term.addColorStop(0,    'rgba(0,0,0,0)')
  term.addColorStop(0.38, 'rgba(2,6,14,0.20)')
  term.addColorStop(0.72, 'rgba(1,4,10,0.70)')
  term.addColorStop(1,    'rgba(0,2,6,0.97)')
  ctx.fillStyle = term
  ctx.fillRect(cx - R, cy - R, R * 2, R * 2)

  // Limb kararması — kürenin kenara doğru sönümlenmesi
  const limb = ctx.createRadialGradient(cx, cy, R * 0.58, cx, cy, R)
  limb.addColorStop(0, 'rgba(0,0,0,0)')
  limb.addColorStop(1, 'rgba(0,0,0,0.40)')
  ctx.fillStyle = limb
  ctx.fillRect(cx - R, cy - R, R * 2, R * 2)

  ctx.restore()

  // Aydınlık limbde atmosfer parlaması
  if (atm.type && atm.type !== 'NONE') {
    const aRGB = atm.color ? hexRGB(atm.color) : [150, 200, 240]
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.strokeStyle = `rgba(${aRGB[0]},${aRGB[1]},${aRGB[2]},${(0.14 + thick * 0.06).toFixed(3)})`
    ctx.lineWidth = Math.max(1, R * 0.03)
    ctx.beginPath()
    ctx.arc(cx, cy, R - ctx.lineWidth * 0.4, Math.PI * 0.95, Math.PI * 1.75)
    ctx.stroke()
    ctx.restore()
  }
}
