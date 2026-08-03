import { defineStore } from 'pinia'
import { ref } from 'vue'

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
}

export const useUiStore = defineStore('ui', () => {
  const openPanel     = ref(null)
  const resourceFocus = ref(null)

  function open(id) { openPanel.value = id }
  function close()  { openPanel.value = null }

  function toggle(id) {
    openPanel.value = openPanel.value === id ? null : id
  }

  function isOpen(id) { return openPanel.value === id }

  function openResource(itemId) {
    resourceFocus.value = itemId
    openPanel.value     = PANEL.RESOURCE
  }

  return { openPanel, resourceFocus, open, close, toggle, isOpen, openResource }
})
