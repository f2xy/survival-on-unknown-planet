/**
 * Üs bilgisayarı seslendirmesi — tarayıcının konuşma sentezini kullanır.
 *
 * Yalnızca önemli olaylar seslendirilir; her bildirim okunursa gürültü olur.
 * Türkçe ses bulunamazsa sessizce devre dışı kalır (tarayıcıya göre değişir).
 */

const SUPPORTED = typeof window !== 'undefined' && 'speechSynthesis' in window

export class Voice {
  constructor() {
    this.enabled = true
    this.volume  = 0.9
    this.rate    = 0.95
    this.pitch   = 0.75
    this._voice  = null
    this._ready  = false
    this._lastAt = 0
  }

  get supported() { return SUPPORTED }

  init() {
    if (!SUPPORTED || this._ready) return
    const pick = () => {
      const voices = window.speechSynthesis.getVoices()
      if (!voices.length) return
      this._voice =
        voices.find(v => v.lang === 'tr-TR') ??
        voices.find(v => v.lang?.startsWith('tr')) ??
        null
      this._ready = true
    }
    pick()
    if (!this._ready) window.speechSynthesis.addEventListener('voiceschanged', pick, { once: true })
  }

  /**
   * @param {string} text
   * @param {object} [o]
   *   force  — konuşma sürerken bile araya girer
   *   minGap — aynı anda üst üste konuşmayı engelleyen en az süre (ms)
   */
  say(text, o = {}) {
    if (!SUPPORTED || !this.enabled || !text) return
    this.init()

    const now = performance.now()
    if (!o.force && now - this._lastAt < (o.minGap ?? 2500)) return
    if (window.speechSynthesis.speaking) {
      if (!o.force) return
      window.speechSynthesis.cancel()
    }
    this._lastAt = now

    const u = new SpeechSynthesisUtterance(text)
    u.lang   = 'tr-TR'
    u.volume = this.volume
    u.rate   = this.rate
    u.pitch  = this.pitch
    if (this._voice) u.voice = this._voice
    try { window.speechSynthesis.speak(u) } catch { /* tarayıcı reddedebilir */ }
  }

  cancel() {
    if (!SUPPORTED) return
    try { window.speechSynthesis.cancel() } catch { /* yok say */ }
  }
}

export const voice = new Voice()

/** Radyasyon/atmosfer uyarılarıyla birlikte gezegen tanıtım anonsu */
export function planetBriefing(planet) {
  if (!planet) return ''
  const p = []
  p.push(`${planet.name} yörüngesine iniş yapıldı.`)
  p.push(`${planet.star.name} sınıfı yıldız.`)
  const t = Math.round(planet.thermal.baseTemp)
  p.push(`Yüzey sıcaklığı ${t} derece.`)
  if (planet.radiation.drainMult >= 3.5) p.push('Dikkat, radyasyon seviyesi tehlikeli.')
  if (planet.atmosphere.toxicDamage)     p.push('Atmosfer toksik.')
  if ((planet.atmosphere.oxygenRatio ?? 0) < 0.05) p.push('Solunabilir oksijen yok.')
  return p.join(' ')
}
