/**
 * Sentez ilkelleri — tüm ses efektleri bu birkaç yapı taşından kurulur.
 * Her fonksiyon kendi düğümlerini kurar, çalar ve zamanı gelince serbest bırakır.
 */

import { audio } from './AudioEngine.js'

/** Nota adı yerine yarım ton ofsetiyle frekans */
export function semitone(baseHz, n) {
  return baseHz * Math.pow(2, n / 12)
}

/**
 * ADSR zarflı tek osilatör.
 * @param {object} o
 *   freq, freqTo, type, dur, attack, decay, peak, bus, detune, pan
 */
export function tone(o = {}) {
  const ctx = audio.ctx
  if (!ctx) return
  const t0   = o.at ?? ctx.currentTime
  const dur  = o.dur ?? 0.2
  const peak = o.peak ?? 0.3

  const osc = ctx.createOscillator()
  osc.type = o.type ?? 'sine'
  osc.frequency.setValueAtTime(o.freq ?? 440, t0)
  if (o.freqTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.freqTo), t0 + dur)
  if (o.detune) osc.detune.value = o.detune

  const gain = ctx.createGain()
  const atk  = o.attack ?? 0.008
  gain.gain.setValueAtTime(0.0001, t0)
  gain.gain.exponentialRampToValueAtTime(peak, t0 + atk)
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)

  let node = gain
  if (o.filter) {
    const f = ctx.createBiquadFilter()
    f.type = o.filter.type ?? 'lowpass'
    f.frequency.setValueAtTime(o.filter.freq ?? 1200, t0)
    if (o.filter.freqTo) f.frequency.exponentialRampToValueAtTime(Math.max(40, o.filter.freqTo), t0 + dur)
    f.Q.value = o.filter.q ?? 1
    gain.connect(f)
    node = f
  }

  osc.connect(gain)
  node.connect(o.bus ?? audio.sfxBus)

  osc.start(t0)
  osc.stop(t0 + dur + 0.02)
}

/**
 * Filtrelenmiş gürültü patlaması — darbe, çarpma, motor dokusu.
 */
export function noiseBurst(o = {}) {
  const ctx = audio.ctx
  if (!ctx) return
  const buf = audio.noiseBuffer()
  if (!buf) return

  const t0  = o.at ?? ctx.currentTime
  const dur = o.dur ?? 0.18

  const src = ctx.createBufferSource()
  src.buffer = buf
  src.loop = true
  src.playbackRate.value = o.rate ?? 1

  const filt = ctx.createBiquadFilter()
  filt.type = o.type ?? 'bandpass'
  filt.frequency.setValueAtTime(o.freq ?? 900, t0)
  if (o.freqTo) filt.frequency.exponentialRampToValueAtTime(Math.max(40, o.freqTo), t0 + dur)
  filt.Q.value = o.q ?? 1.2

  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, t0)
  gain.gain.exponentialRampToValueAtTime(o.peak ?? 0.22, t0 + (o.attack ?? 0.006))
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)

  src.connect(filt); filt.connect(gain)
  gain.connect(o.bus ?? audio.sfxBus)

  src.start(t0)
  src.stop(t0 + dur + 0.02)
}

/** Kısa tıklama — UI geri bildirimi */
export function click(freq = 1400, peak = 0.10) {
  tone({ freq, freqTo: freq * 0.6, type: 'square', dur: 0.045, peak, attack: 0.002,
         filter: { type: 'lowpass', freq: 3000 } })
}

/** Akor — birden çok notayı hafif kaydırarak çalar */
export function chord(baseHz, steps, o = {}) {
  const ctx = audio.ctx
  if (!ctx) return
  const t0 = ctx.currentTime
  steps.forEach((s, i) => {
    tone({
      at: t0 + i * (o.spread ?? 0.045),
      freq: semitone(baseHz, s),
      type: o.type ?? 'triangle',
      dur: o.dur ?? 0.55,
      peak: (o.peak ?? 0.16) / Math.sqrt(steps.length),
      attack: 0.012,
      filter: { type: 'lowpass', freq: o.cutoff ?? 2200 },
    })
  })
}
