<template>
  <!-- Duraklat -->
  <transition name="fade">
    <div v-if="gameStore.isPaused" class="dialog-overlay" @click.self="gameStore.resume">
      <div class="dialog-box">
        <div class="dialog-header">
          <span class="ping-dot ping-dot--orange" />
          <span class="dialog-title">// SİSTEM DURAKLADI</span>
        </div>
        <div class="dialog-body">
          <div class="pause-menu">
            <button class="hud-btn hud-btn--confirm pause-btn" @click="gameStore.resume">▶ DEVAM ET</button>
            <button class="hud-btn pause-btn" @click="gameStore.saveGame">◈ KAYDET</button>
            <button class="hud-btn hud-btn--danger pause-btn" @click="gameStore.returnToMenu">✕ ANA MENÜ</button>
          </div>
        </div>
        <div class="dialog-footer">
          <div class="hud-label" style="color:var(--text-dim)">ESC ile devam</div>
        </div>
      </div>
    </div>
  </transition>
</template>

<script setup>
import { useGameStore } from '@/stores/gameStore.js'

const gameStore = useGameStore()
</script>

<style scoped>
.pause-menu {
  display: flex; flex-direction: column; gap: 10px; align-items: center;
}
.pause-btn { width: 200px; }
</style>
