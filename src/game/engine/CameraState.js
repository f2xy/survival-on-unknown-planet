/**
 * Paylaşılan kamera durumu — GameCanvas (Renderer) tarafından güncellenir,
 * MinimapPanel tarafından okunur. Reaktif olmayan basit bir nesne.
 */
export const cameraState = {
  x: 0,
  y: 0,
  zoom: 1.0,
  canvasWidth:  800,
  canvasHeight: 600,
  /** Minimap tıklaması — { tx, ty } — GameCanvas tarafından tüketilir */
  navigateTo: null,
}
