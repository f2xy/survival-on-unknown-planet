import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import { audio } from '@/game/audio/AudioEngine.js'
import { music } from '@/game/audio/AmbientMusic.js'
import { voice } from '@/game/audio/Voice.js'

const STORAGE_KEY = 'sup_audio_v1'

const DEFAULTS = {
  muted:  false,
  master: 0.7,
  music:  0.58,
  sfx:    0.8,
  voiceOn: true,
  voiceVolume: 0.9,
}

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? { ...DEFAULTS, ...JSON.parse(raw) } : { ...DEFAULTS }
  } catch { return { ...DEFAULTS } }
}

export const useAudioStore = defineStore('audio', () => {
  const saved = load()

  const muted       = ref(saved.muted)
  const master      = ref(saved.master)
  const musicVol    = ref(saved.music)
  const sfxVol      = ref(saved.sfx)
  const voiceOn     = ref(saved.voiceOn)
  const voiceVolume = ref(saved.voiceVolume)
  const unlocked    = ref(false)

  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        muted: muted.value, master: master.value, music: musicVol.value,
        sfx: sfxVol.value, voiceOn: voiceOn.value, voiceVolume: voiceVolume.value,
      }))
    } catch { /* kota dolu olabilir */ }
  }

  function apply() {
    audio.setVolume('master', master.value)
    audio.setVolume('music',  musicVol.value)
    audio.setVolume('sfx',    sfxVol.value)
    audio.setMuted(muted.value)
    voice.enabled = voiceOn.value && !muted.value
    voice.volume  = voiceVolume.value
  }

  // Kilit açılmadan istenen müzik burada bekler; ctx.resume() asenkron olduğu
  // için startMusic çağrısı unlock'tan önce gelebiliyor.
  let pendingPlanet = null

  /** İlk kullanıcı etkileşiminde ses motorunu başlatır */
  function unlock() {
    if (unlocked.value) return true
    const ctx = audio.init()
    if (!ctx) return false

    const finish = () => {
      unlocked.value = true
      apply()
      voice.init()
      if (pendingPlanet) { music.start(pendingPlanet); pendingPlanet = null }
    }

    if (ctx.state === 'running') finish()
    else ctx.resume().then(finish).catch(() => { /* kullanıcı jesti gerekiyor */ })

    return true
  }

  function startMusic(planet) {
    pendingPlanet = planet
    if (audio.ready) { music.start(planet); pendingPlanet = null }
  }

  function stopMusic() {
    pendingPlanet = null
    music.stop()
    voice.cancel()
  }

  function toggleMute() {
    muted.value = !muted.value
    if (muted.value) voice.cancel()
  }

  watch([muted, master, musicVol, sfxVol, voiceOn, voiceVolume], () => {
    apply()
    persist()
  })

  return {
    muted, master, musicVol, sfxVol, voiceOn, voiceVolume, unlocked,
    unlock, apply, startMusic, stopMusic, toggleMute,
  }
})
