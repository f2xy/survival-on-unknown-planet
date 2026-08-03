<template>
  <div class="hud-tray hud-tray--top audio-tray">
    <div class="hud-tray__head">
      <span class="ping-dot" :class="a.muted ? 'ping-dot--red' : ''" />
      <span class="hud-tray__title">Ses</span>
      <button class="hud-tray__close" @click="ui.close()">✕</button>
    </div>

    <div class="hud-tray__body audio-body">
      <button class="mute-btn hud-btn" :class="{ 'mute-btn--off': a.muted }" @click="a.toggleMute()">
        {{ a.muted ? '🔇 SESSİZ' : '🔊 AÇIK' }}
      </button>

      <label class="slider-row">
        <span class="slider-row__label hud-label">Genel</span>
        <input type="range" min="0" max="1" step="0.02" v-model.number="a.master" :disabled="a.muted">
        <span class="slider-row__val hud-label">{{ pct(a.master) }}</span>
      </label>

      <label class="slider-row">
        <span class="slider-row__label hud-label">Müzik</span>
        <input type="range" min="0" max="1" step="0.02" v-model.number="a.musicVol" :disabled="a.muted">
        <span class="slider-row__val hud-label">{{ pct(a.musicVol) }}</span>
      </label>

      <label class="slider-row">
        <span class="slider-row__label hud-label">Efekt</span>
        <input type="range" min="0" max="1" step="0.02" v-model.number="a.sfxVol" :disabled="a.muted"
               @change="sfx('ui.click', 0)">
        <span class="slider-row__val hud-label">{{ pct(a.sfxVol) }}</span>
      </label>

      <div class="hud-divider" />

      <div class="voice-row">
        <span class="slider-row__label hud-label">Anons</span>
        <button class="voice-toggle hud-btn" :class="{ 'voice-toggle--on': a.voiceOn }"
                :disabled="!voiceSupported" @click="a.voiceOn = !a.voiceOn">
          {{ a.voiceOn ? 'AÇIK' : 'KAPALI' }}
        </button>
      </div>

      <label class="slider-row">
        <span class="slider-row__label hud-label">Anons ses</span>
        <input type="range" min="0" max="1" step="0.02" v-model.number="a.voiceVolume"
               :disabled="a.muted || !a.voiceOn || !voiceSupported">
        <span class="slider-row__val hud-label">{{ pct(a.voiceVolume) }}</span>
      </label>

      <div v-if="!voiceSupported" class="note hud-label">
        Tarayıcı konuşma sentezini desteklemiyor.
      </div>
      <div v-else class="note hud-label">
        Üs bilgisayarı yalnız kritik olayları anons eder.
      </div>

      <div class="hud-divider" />
      <div class="music-note hud-label">
        Müzik gezegenin yıldız sınıfı, sıcaklığı ve atmosferinden üretiliyor.
      </div>
    </div>
  </div>
</template>

<script setup>
import { useAudioStore } from '@/stores/audioStore.js'
import { useUiStore }    from '@/stores/uiStore.js'
import { voice }         from '@/game/audio/Voice.js'
import { sfx }           from '@/game/audio/Sfx.js'

const a  = useAudioStore()
const ui = useUiStore()

const voiceSupported = voice.supported

function pct(v) { return Math.round(v * 100) + '%' }
</script>

<style scoped>
.audio-tray {
  right: 12px;
  width: 268px;
}

.audio-body { display: flex; flex-direction: column; gap: 8px; }

.mute-btn { width: 100%; padding: 7px; font-size: 9px; }
.mute-btn--off { color: var(--red); border-color: var(--red-glow); }

.slider-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.slider-row__label { font-size: 7px; width: 56px; flex-shrink: 0; color: var(--text-dim); }
.slider-row__val   { font-size: 7px; width: 32px; text-align: right; color: var(--cyan); }

input[type='range'] {
  flex: 1;
  height: 3px;
  appearance: none;
  background: rgba(0,0,0,0.6);
  outline: none;
  cursor: pointer;
}
input[type='range']::-webkit-slider-thumb {
  appearance: none;
  width: 9px; height: 13px;
  background: var(--cyan);
  box-shadow: 0 0 6px var(--cyan-glow);
  cursor: pointer;
}
input[type='range']:disabled { opacity: 0.35; cursor: default; }

.voice-row { display: flex; align-items: center; gap: 8px; }
.voice-toggle { flex: 1; padding: 4px; font-size: 8px; opacity: 0.55; }
.voice-toggle--on { opacity: 1; color: var(--green); border-color: var(--green-glow); }

.note, .music-note {
  font-size: 6.5px;
  color: var(--text-dim);
  line-height: 1.6;
  letter-spacing: 0.8px;
}
</style>
