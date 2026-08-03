import { defineStore } from 'pinia'
import { ref } from 'vue'
import { sfx } from '@/game/audio/Sfx.js'

/**
 * HUD panel durumu — aynı anda yalnızca tek bir panel açık kalır.
 * Üst bardan açılanlar aşağı, alt bardan açılanlar yukarı doğru açılır.
 */
export const PANEL = {
  PLANET:   'planet',
  BASE:     'base',
  RESOURCE: 'resource',
  BUILD:    'build',
  ROVERS:   'rovers',
  MAP:      'map',
  AUDIO:    'audio',
}

export const useUiStore = defineStore('ui', () => {
  const openPanel     = ref(null)
  const resourceFocus = ref(null)

  function open(id) {
    if (openPanel.value !== id) sfx('ui.open')
    openPanel.value = id
  }

  function close() {
    if (openPanel.value !== null) sfx('ui.close')
    openPanel.value = null
  }

  function toggle(id) {
    if (openPanel.value === id) close()
    else open(id)
  }

  function isOpen(id) { return openPanel.value === id }

  function openResource(itemId) {
    sfx('ui.click')
    resourceFocus.value = itemId
    openPanel.value     = PANEL.RESOURCE
  }

  return { openPanel, resourceFocus, open, close, toggle, isOpen, openResource }
})
