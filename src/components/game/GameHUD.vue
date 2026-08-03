<template>
  <div class="game-hud">
    <TopBar v-model:tab="systemTab" />
    <BottomBar />

    <!-- Üst bardan açılan bilgi panelleri -->
    <transition name="tray-down">
      <SystemPanel v-if="ui.isOpen(PANEL.PLANET)" v-model:tab="systemTab" />
    </transition>
    <transition name="tray-down">
      <ResourcePanel v-if="ui.isOpen(PANEL.RESOURCE)" />
    </transition>
    <transition name="tray-down">
      <AudioPanel v-if="ui.isOpen(PANEL.AUDIO)" />
    </transition>

    <!-- Alt bardan açılan eylem tepsileri -->
    <transition name="tray-up">
      <BuildTray v-if="ui.isOpen(PANEL.BUILD)" />
    </transition>
    <transition name="tray-up">
      <BasePanel v-if="ui.isOpen(PANEL.BASE)" />
    </transition>
    <transition name="tray-up">
      <RoverTray
        v-if="ui.isOpen(PANEL.ROVERS)"
        v-model:selectedRover="selectedRover"
        @openBuildRover="showBuildRover = true"
      />
    </transition>
    <transition name="tray-up">
      <MinimapPanel v-if="ui.isOpen(PANEL.MAP)" />
    </transition>

    <!-- Seçim detayları -->
    <RoverInfoPanel :rover="selectedRover" @close="selectedRover = null" />
    <BuildingInfoPanel :building="baseStore.selectedBuilding" @close="baseStore.selectedBuilding = null" />

    <NotificationList />

    <RoverBuildDialog :visible="showBuildRover" @close="showBuildRover = false" />
  </div>
</template>

<script setup>
import { ref, watch } from 'vue'
import { useBaseStore }      from '@/stores/baseStore.js'
import { useUiStore, PANEL } from '@/stores/uiStore.js'

import TopBar        from '@/components/hud/TopBar.vue'
import BottomBar     from '@/components/hud/BottomBar.vue'
import SystemPanel   from '@/components/hud/panels/SystemPanel.vue'
import ResourcePanel from '@/components/hud/panels/ResourcePanel.vue'
import AudioPanel    from '@/components/hud/panels/AudioPanel.vue'
import BuildTray     from '@/components/hud/panels/BuildTray.vue'
import BasePanel     from '@/components/hud/panels/BasePanel.vue'
import RoverTray     from '@/components/hud/panels/RoverTray.vue'
import MinimapPanel  from '@/components/hud/MinimapPanel.vue'

import RoverInfoPanel    from '@/components/hud/RoverInfoPanel.vue'
import BuildingInfoPanel from '@/components/hud/BuildingInfoPanel.vue'
import NotificationList  from '@/components/hud/NotificationList.vue'
import RoverBuildDialog  from '@/components/hud/RoverBuildDialog.vue'

const baseStore = useBaseStore()
const ui        = useUiStore()

const systemTab     = ref('planet')
const showBuildRover = ref(false)
const selectedRover  = ref(null)

// Rover tepsisi kapanınca detay panelini de kapat
watch(() => ui.openPanel, (p) => {
  if (p !== PANEL.ROVERS) selectedRover.value = null
})
</script>

<style scoped>
.game-hud {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 100;
}
</style>
