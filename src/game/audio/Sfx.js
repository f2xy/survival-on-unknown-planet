/**
 * Ses efektleri — oyun olaylarına karşılık gelen adlandırılmış sesler.
 * Kullanım: sfx('build.place')
 */

import { audio } from './AudioEngine.js'
import { tone, noiseBurst, click, chord, semitone } from './Synth.js'

const EFFECTS = {
  // ── Arayüz ──
  'ui.click':  () => click(1500, 0.09),
  'ui.open':   () => {
    tone({ freq: 420, freqTo: 900, type: 'triangle', dur: 0.16, peak: 0.11, attack: 0.004,
           filter: { type: 'lowpass', freq: 1200, freqTo: 3400 } })
    click(2200, 0.05)
  },
  'ui.close':  () => {
    tone({ freq: 820, freqTo: 340, type: 'triangle', dur: 0.14, peak: 0.09, attack: 0.004,
           filter: { type: 'lowpass', freq: 3000, freqTo: 900 } })
  },
  'ui.deny':   () => {
    tone({ freq: 220, freqTo: 150, type: 'square', dur: 0.16, peak: 0.10, attack: 0.004,
           filter: { type: 'lowpass', freq: 900 } })
  },

  // ── İnşa ──
  'build.place': () => {
    noiseBurst({ freq: 1600, freqTo: 260, dur: 0.22, peak: 0.20, q: 0.9 })
    tone({ freq: 150, freqTo: 70, type: 'sine', dur: 0.30, peak: 0.28 })
    tone({ at: audio.ctx.currentTime + 0.10, freq: 620, freqTo: 940, type: 'sawtooth',
           dur: 0.22, peak: 0.07, filter: { type: 'bandpass', freq: 1400, q: 3 } })
  },
  'build.complete': () => chord(392, [0, 4, 7, 12], { dur: 0.7, peak: 0.20, cutoff: 3000 }),

  // ── Rover ──
  'rover.deploy': () => {
    tone({ freq: 90, freqTo: 240, type: 'sawtooth', dur: 0.55, peak: 0.13,
           filter: { type: 'lowpass', freq: 500, freqTo: 1800, q: 4 } })
    noiseBurst({ freq: 500, freqTo: 1500, dur: 0.4, peak: 0.07, q: 0.8 })
  },
  'rover.recall': () => {
    tone({ freq: 240, freqTo: 90, type: 'sawtooth', dur: 0.5, peak: 0.11,
           filter: { type: 'lowpass', freq: 1600, freqTo: 400, q: 4 } })
  },
  'rover.collect': () => {
    tone({ freq: 1180, type: 'sine', dur: 0.13, peak: 0.10 })
    tone({ at: audio.ctx.currentTime + 0.06, freq: 1560, type: 'sine', dur: 0.16, peak: 0.08 })
  },
  'rover.damage': () => {
    noiseBurst({ freq: 380, freqTo: 110, dur: 0.34, peak: 0.26, q: 0.6, type: 'lowpass' })
    tone({ freq: 120, freqTo: 55, type: 'square', dur: 0.28, peak: 0.16,
           filter: { type: 'lowpass', freq: 700 } })
  },
  'rover.destroy': () => {
    noiseBurst({ freq: 900, freqTo: 60, dur: 0.9, peak: 0.34, q: 0.4, type: 'lowpass' })
    tone({ freq: 90, freqTo: 32, type: 'sine', dur: 1.0, peak: 0.32 })
  },

  // ── Bildirim ──
  'notify.info':    () => { tone({ freq: 880, type: 'sine', dur: 0.12, peak: 0.09 })
                            tone({ at: audio.ctx.currentTime + 0.09, freq: 1174, type: 'sine', dur: 0.16, peak: 0.07 }) },
  'notify.success': () => chord(523, [0, 4, 7], { dur: 0.45, peak: 0.16, spread: 0.05 }),
  'notify.warning': () => { tone({ freq: 620, type: 'triangle', dur: 0.16, peak: 0.13 })
                            tone({ at: audio.ctx.currentTime + 0.16, freq: 520, type: 'triangle', dur: 0.22, peak: 0.13 }) },
  'notify.error':   () => { tone({ freq: 320, freqTo: 180, type: 'sawtooth', dur: 0.3, peak: 0.14,
                                   filter: { type: 'lowpass', freq: 1200, freqTo: 400 } })
                            noiseBurst({ freq: 700, freqTo: 200, dur: 0.2, peak: 0.10 }) },

  // ── Üs ──
  'power.alarm': () => {
    const t = audio.ctx.currentTime
    for (let i = 0; i < 2; i++) {
      tone({ at: t + i * 0.26, freq: 196, freqTo: 165, type: 'square', dur: 0.2, peak: 0.13,
             filter: { type: 'lowpass', freq: 800 } })
    }
  },
  'computer.repair': () => {
    const t = audio.ctx.currentTime
    ;[0, 5, 9, 12, 16].forEach((s, i) => {
      tone({ at: t + i * 0.10, freq: semitone(330, s), type: 'triangle', dur: 0.5,
             peak: 0.13, filter: { type: 'lowpass', freq: 3200 } })
    })
  },
  'storage.full': () => {
    tone({ freq: 440, freqTo: 300, type: 'square', dur: 0.25, peak: 0.12,
           filter: { type: 'lowpass', freq: 1100 } })
  },
}

let _last = new Map()

/**
 * Ses efekti çalar.
 * @param {string} name
 * @param {number} [throttleMs] - aynı efektin art arda tekrarını sınırlar
 */
export function sfx(name, throttleMs = 40) {
  if (!audio.ready) return
  const fn = EFFECTS[name]
  if (!fn) return

  const now = performance.now()
  if (throttleMs) {
    const prev = _last.get(name) ?? -1e9
    if (now - prev < throttleMs) return
    _last.set(name, now)
  }
  try { fn() } catch { /* context kapanmış olabilir */ }
}

export const SFX_NAMES = Object.keys(EFFECTS)
