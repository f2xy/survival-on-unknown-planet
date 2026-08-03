/**
 * Renk yardımcı fonksiyonları — tüm rendererlar tarafından kullanılır
 */

/** Hex rengi karartır (factor: 0-1, 0=siyah, 1=orijinal) */
export function darken(hex, f) {
  return 'rgb(' +
    (parseInt(hex.slice(1,3),16)*f|0) + ',' +
    (parseInt(hex.slice(3,5),16)*f|0) + ',' +
    (parseInt(hex.slice(5,7),16)*f|0) + ')'
}

/** İki hex renk arasında lerp (t: 0-1) */
export function lerpColor(a, b, t) {
  const ar=parseInt(a.slice(1,3),16), ag=parseInt(a.slice(3,5),16), ab=parseInt(a.slice(5,7),16)
  const br=parseInt(b.slice(1,3),16), bg=parseInt(b.slice(3,5),16), bb=parseInt(b.slice(5,7),16)
  return 'rgb(' + (ar+(br-ar)*t|0) + ',' + (ag+(bg-ag)*t|0) + ',' + (ab+(bb-ab)*t|0) + ')'
}

/** Hex → [r,g,b] */
export function toRGB(hex) {
  return [parseInt(hex.slice(1,3),16), parseInt(hex.slice(3,5),16), parseInt(hex.slice(5,7),16)]
}

/** [r,g,b] → css rgb() string */
export function rgbStr(c) {
  return 'rgb(' + (c[0]|0) + ',' + (c[1]|0) + ',' + (c[2]|0) + ')'
}

/** İki rgb triplet arasında lerp (t: 0-1) */
export function mixRGB(a, b, t) {
  return [a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t, a[2]+(b[2]-a[2])*t]
}

/** rgb tripletini parlaklık çarpanıyla ölçekler (0-255 sınırlı) */
export function scaleRGB(c, k) {
  return [
    Math.max(0, Math.min(255, c[0]*k)),
    Math.max(0, Math.min(255, c[1]*k)),
    Math.max(0, Math.min(255, c[2]*k)),
  ]
}

/** Deterministik 2D hash → 0..1 (aynı tile her zaman aynı değeri verir) */
export function hash2(x, y) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/** Radyal glow efekti çizer */
export function drawGlow(ctx, x, y, color, alpha, r = 28) {
  const cr=parseInt(color.slice(1,3),16), cg=parseInt(color.slice(3,5),16), cb=parseInt(color.slice(5,7),16)
  const grd = ctx.createRadialGradient(x, y, 0, x, y, r)
  grd.addColorStop(0, 'rgba(' + cr + ',' + cg + ',' + cb + ',' + alpha + ')')
  grd.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = grd
  ctx.beginPath(); ctx.ellipse(x, y, r, r*0.5, 0, 0, Math.PI*2); ctx.fill()
}
