/**
 * Ses motoru — Web Audio graph'ı ve otobüsleri yönetir.
 *
 * Tüm sesler kod içinde sentezlenir; projede ses dosyası yoktur.
 * Graph:  kaynak → (sfxBus | musicBus) → master → destination
 *                        ↘ reverbSend → convolver ↗
 *
 * Tarayıcılar kullanıcı etkileşimi olmadan ses çalmaya izin vermez;
 * ilk tıklama/tuşta unlock() çağrılır.
 */

/** Gürültü tabanlı yapay yankı odası darbesi */
function makeImpulse(ctx, seconds = 2.6, decay = 2.4) {
  const rate = ctx.sampleRate
  const len  = Math.floor(rate * seconds)
  const buf  = ctx.createBuffer(2, len, rate)
  for (let c = 0; c < 2; c++) {
    const data = buf.getChannelData(c)
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay)
    }
  }
  return buf
}

export class AudioEngine {
  constructor() {
    this.ctx      = null
    this.master   = null
    this.musicBus = null
    this.sfxBus   = null
    this.reverb   = null
    this.reverbSend = null
    this._noise   = null
    this._vol     = { master: 0.7, music: 0.5, sfx: 0.8 }
    this._muted   = false
  }

  get ready() { return !!this.ctx && this.ctx.state === 'running' }

  /** Graph'ı kurar — ilk kullanıcı etkileşiminde çağrılmalı */
  init() {
    if (this.ctx) return this.ctx
    const Ctx = window.AudioContext || window.webkitAudioContext
    if (!Ctx) return null

    const ctx = new Ctx()
    this.ctx = ctx

    this.master = ctx.createGain()
    this.master.gain.value = this._muted ? 0 : this._vol.master
    this.master.connect(ctx.destination)

    this.reverb = ctx.createConvolver()
    this.reverb.buffer = makeImpulse(ctx)
    this.reverb.connect(this.master)

    this.reverbSend = ctx.createGain()
    this.reverbSend.gain.value = 0.32
    this.reverbSend.connect(this.reverb)

    this.musicBus = ctx.createGain()
    this.musicBus.gain.value = this._vol.music
    this.musicBus.connect(this.master)
    this.musicBus.connect(this.reverbSend)

    this.sfxBus = ctx.createGain()
    this.sfxBus.gain.value = this._vol.sfx
    this.sfxBus.connect(this.master)

    return ctx
  }

  /**
   * Askıya alınmış context'i devam ettirir.
   * resume() asenkron olduğu için dönüş değeri "graph kuruldu" demektir,
   * "ses çalmaya hazır" demek değildir — onun için `ready` kullanılır.
   */
  unlock() {
    this.init()
    if (this.ctx && this.ctx.state === 'suspended') return this.ctx.resume()
    return Promise.resolve()
  }

  /** Tek seferlik üretilen beyaz gürültü buffer'ı */
  noiseBuffer() {
    if (this._noise) return this._noise
    const ctx = this.ctx
    if (!ctx) return null
    const len = Math.floor(ctx.sampleRate * 2)
    const buf = ctx.createBuffer(1, len, ctx.sampleRate)
    const d = buf.getChannelData(0)
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
    this._noise = buf
    return buf
  }

  setVolume(kind, value) {
    this._vol[kind] = value
    if (!this.ctx) return
    const t = this.ctx.currentTime
    if (kind === 'master') this.master.gain.setTargetAtTime(this._muted ? 0 : value, t, 0.05)
    if (kind === 'music')  this.musicBus.gain.setTargetAtTime(value, t, 0.05)
    if (kind === 'sfx')    this.sfxBus.gain.setTargetAtTime(value, t, 0.05)
  }

  setMuted(muted) {
    this._muted = muted
    if (!this.ctx) return
    this.master.gain.setTargetAtTime(muted ? 0 : this._vol.master, this.ctx.currentTime, 0.05)
  }
}

export const audio = new AudioEngine()
