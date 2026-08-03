/**
 * Üretken ortam müziği — gezegenin kendi parametrelerinden türetilir.
 *
 * Yıldız sınıfı  → mod (karanlık frigyen … parlak lidyen)
 * Yüzey sıcaklığı→ kök nota
 * Gün uzunluğu   → tempo
 * Atmosfer       → alçak geçiren filtre kesimi (kalın atmosfer boğuklaştırır)
 * Yerçekimi      → bas oktavı
 * Gece/gündüz    → katman yoğunluğu ve parlaklık
 *
 * Sabit bir drone pad sürekli çalar; üzerine seyrek arpej notaları planlanır.
 */

import { audio } from './AudioEngine.js'

const MODES = {
  M: [0, 1, 3, 5, 7, 8, 10],   // frigyen — kırmızı cüce, en karanlık
  K: [0, 2, 3, 5, 7, 8, 10],   // aeolyen
  G: [0, 2, 3, 5, 7, 9, 10],   // doryen
  F: [0, 2, 4, 5, 7, 9, 10],   // miksolidyen
  A: [0, 2, 4, 6, 7, 9, 11],   // lidyen — mavi-beyaz, en parlak
}

const LOOKAHEAD_MS = 90
const SCHEDULE_SEC = 0.45

function semi(hz, n) { return hz * Math.pow(2, n / 12) }

export class AmbientMusic {
  constructor() {
    this.playing  = false
    this.darkness = 0
    this._timer   = null
    this._nodes   = []
    this._nextTime = 0
    this._step    = 0
    this._deg     = 0
    this._cfg     = null
  }

  /** Gezegen parametrelerini müzik parametrelerine çevirir */
  _configure(planet) {
    const star   = planet?.star ?? {}
    const therm  = planet?.thermal ?? {}
    const atm    = planet?.atmosphere ?? {}
    const phys   = planet?.physical ?? {}

    const scale = MODES[star.spectral] ?? MODES.K

    // Soğuk yıldız → alçak kök; 2500K→A1, 10000K→A2 civarı
    const k    = Math.max(0, Math.min(1, ((star.surfaceTemp ?? 5000) - 2500) / 7500))
    const root = semi(55, Math.round(k * 12))

    // Kısa gün → hızlı nabız
    const dayLen = therm.dayLengthSec ?? 600
    const stepSec = Math.max(0.42, Math.min(1.15, 0.35 + dayLen / 1800 * 0.75))

    // Kalın atmosfer → boğuk
    const thick  = atm.thickness ?? 0.5
    const cutoff = atm.type === 'NONE'
      ? 2600                                  // atmosfersiz → ince, çıplak
      : Math.max(420, 1700 - thick * 520)

    // Ağır gezegen → daha derin bas
    const bassOct = (phys.gravityEarth ?? 1) > 1.3 ? -12 : 0

    return { scale, root, stepSec, cutoff, bassOct, spectral: star.spectral ?? 'K' }
  }

  start(planet) {
    if (!audio.ready) return
    if (this.playing) this.stop()

    const ctx = audio.ctx
    this._cfg = this._configure(planet)
    const cfg = this._cfg

    const out = ctx.createGain()
    out.gain.value = 0.0001
    out.gain.setTargetAtTime(0.85, ctx.currentTime, 2.5)
    out.connect(audio.musicBus)

    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = cfg.cutoff
    filter.Q.value = 0.7
    filter.connect(out)

    // Filtreyi çok yavaş süpüren LFO — pad'in nefes almasını sağlar
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 0.045
    const lfoGain = ctx.createGain()
    lfoGain.gain.value = cfg.cutoff * 0.35
    lfo.connect(lfoGain); lfoGain.connect(filter.frequency)
    lfo.start()

    // Drone pad — kök, beşli, oktav
    const padGain = ctx.createGain()
    padGain.gain.value = 0.14
    padGain.connect(filter)

    const pad = []
    for (const [semis, detune, type] of [[0, -6, 'sawtooth'], [7, 4, 'sawtooth'], [12, -3, 'triangle']]) {
      const o = ctx.createOscillator()
      o.type = type
      o.frequency.value = semi(cfg.root, semis)
      o.detune.value = detune
      const g = ctx.createGain()
      g.gain.value = semis === 12 ? 0.28 : 0.5
      o.connect(g); g.connect(padGain)
      o.start()
      pad.push(o)
    }

    this._out    = out
    this._filter = filter
    this._pad    = padGain
    this._nodes  = [lfo, ...pad]

    this._nextTime = ctx.currentTime + 0.2
    this._step = 0
    this._deg  = 0
    this.playing = true
    this._timer = setInterval(() => this._schedule(), LOOKAHEAD_MS)
    this._applyDarkness()
  }

  stop() {
    if (this._timer) { clearInterval(this._timer); this._timer = null }
    this.playing = false
    if (!audio.ctx) return
    const t = audio.ctx.currentTime
    if (this._out) this._out.gain.setTargetAtTime(0.0001, t, 0.6)
    const nodes = this._nodes
    setTimeout(() => {
      for (const n of nodes) { try { n.stop() } catch { /* zaten durmuş */ } }
    }, 2200)
    this._nodes = []
  }

  /** Gece/gündüz — 0 aydınlık, 0.45 tam karanlık */
  setDarkness(d) {
    if (Math.abs(d - this.darkness) < 0.01) return
    this.darkness = d
    this._applyDarkness()
  }

  _applyDarkness() {
    if (!this.playing || !audio.ctx || !this._cfg) return
    const t = audio.ctx.currentTime
    const night = Math.min(1, this.darkness / 0.45)
    // Gece: daha boğuk ve daha yoğun pad
    this._filter.frequency.setTargetAtTime(this._cfg.cutoff * (1 - night * 0.45), t, 3)
    this._pad.gain.setTargetAtTime(0.14 + night * 0.06, t, 3)
  }

  _schedule() {
    const ctx = audio.ctx
    if (!ctx || !this.playing) return
    const cfg = this._cfg

    while (this._nextTime < ctx.currentTime + SCHEDULE_SEC) {
      const t = this._nextTime
      const night = Math.min(1, this.darkness / 0.45)

      // Gece seyrekleşir
      const density = 0.52 - night * 0.22

      if (Math.random() < density) {
        // Ölçekte rastgele yürüyüş — melodi sıçramaz
        this._deg += (Math.random() < 0.5 ? -1 : 1) * (Math.random() < 0.25 ? 2 : 1)
        this._deg = Math.max(0, Math.min(cfg.scale.length * 2 - 1, this._deg))
        const oct = Math.floor(this._deg / cfg.scale.length)
        const n   = cfg.scale[this._deg % cfg.scale.length] + oct * 12 + 24

        this._voice(semi(cfg.root, n), t, 1.6 + Math.random() * 1.2, 0.055 - night * 0.015)
      }

      // Her 8 adımda bir bas nabzı
      if (this._step % 8 === 0) {
        this._voice(semi(cfg.root, cfg.bassOct - 12), t, 2.6, 0.075, 'sine')
      }

      this._step++
      this._nextTime += cfg.stepSec
    }
  }

  _voice(freq, at, dur, peak, type = 'triangle') {
    const ctx = audio.ctx
    const osc = ctx.createOscillator()
    osc.type = type
    osc.frequency.value = freq

    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, at)
    g.gain.exponentialRampToValueAtTime(peak, at + 0.25)
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur)

    osc.connect(g)
    g.connect(this._filter)
    osc.start(at)
    osc.stop(at + dur + 0.05)
  }
}

export const music = new AmbientMusic()
