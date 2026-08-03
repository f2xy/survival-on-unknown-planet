/**
 * Klavye & fare girdi yöneticisi
 *  - Kamera pan: WASD / ok tuşları + kenar kaydırma
 *  - Fare sürükleme pan: sağ tık veya orta tık sürükle
 *  - Zoom: fare tekerleği
 *  - Tıklama tespiti (sol tık)
 */

export class InputHandler {
  constructor() {
    this.keys  = new Set()
    this.mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 }

    this._isDragging  = false
    this._dragStartX  = 0
    this._dragStartY  = 0
    this._dragDeltaX  = 0
    this._dragDeltaY  = 0
    this._wheelDelta  = 0

    this._onKey         = this._onKey.bind(this)
    this._onKeyUp       = this._onKeyUp.bind(this)
    this._onMouse       = this._onMouse.bind(this)
    this._onClick       = this._onClick.bind(this)
    this._onMouseDown   = this._onMouseDown.bind(this)
    this._onMouseUp     = this._onMouseUp.bind(this)
    this._onWheel       = this._onWheel.bind(this)
    this._onContextMenu = this._onContextMenu.bind(this)

    this._canvas = null
  }

  attach() {
    window.addEventListener('keydown',   this._onKey)
    window.addEventListener('keyup',     this._onKeyUp)
    window.addEventListener('mousemove', this._onMouse)
    window.addEventListener('mouseup',   this._onMouseUp)
  }

  attachCanvas(canvas) {
    this._canvas = canvas
    canvas.addEventListener('click',       this._onClick)
    canvas.addEventListener('mousedown',   this._onMouseDown)
    canvas.addEventListener('wheel',       this._onWheel, { passive: false })
    canvas.addEventListener('contextmenu', this._onContextMenu)
  }

  detach() {
    window.removeEventListener('keydown',   this._onKey)
    window.removeEventListener('keyup',     this._onKeyUp)
    window.removeEventListener('mousemove', this._onMouse)
    window.removeEventListener('mouseup',   this._onMouseUp)
    if (this._canvas) {
      this._canvas.removeEventListener('click',       this._onClick)
      this._canvas.removeEventListener('mousedown',   this._onMouseDown)
      this._canvas.removeEventListener('wheel',       this._onWheel)
      this._canvas.removeEventListener('contextmenu', this._onContextMenu)
    }
  }

  _onKey(e) {
    this.keys.add(e.code)
    if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key)) e.preventDefault()
  }

  _onKeyUp(e) { this.keys.delete(e.code) }

  _onContextMenu(e) { e.preventDefault() }

  _onMouseDown(e) {
    // Orta tık (1) veya sağ tık (2) → sürükleme pan
    if (e.button === 1 || e.button === 2) {
      e.preventDefault()
      this._isDragging = true
      this._dragStartX = e.clientX
      this._dragStartY = e.clientY
      this._dragDeltaX = 0
      this._dragDeltaY = 0
    }
  }

  _onMouseUp(e) {
    if (e.button === 1 || e.button === 2) {
      this._isDragging = false
      this._dragDeltaX = 0
      this._dragDeltaY = 0
    }
  }

  _onMouse(e) {
    if (this._isDragging) {
      this._dragDeltaX = e.clientX - this._dragStartX
      this._dragDeltaY = e.clientY - this._dragStartY
      this._dragStartX = e.clientX
      this._dragStartY = e.clientY
    }
    this.mouse.x = e.clientX
    this.mouse.y = e.clientY
  }

  _onClick(e) {
    // Sol tık her zaman kayıt edilir (drag ayrı butonlarla)
    this.mouse.clicked = true
    this.mouse.clickX  = e.clientX
    this.mouse.clickY  = e.clientY
  }

  _onWheel(e) {
    e.preventDefault()
    this._wheelDelta += e.deltaY
  }

  isDown(code) { return this.keys.has(code) }

  consumeClick() {
    if (!this.mouse.clicked) return null
    this.mouse.clicked = false
    return { x: this.mouse.clickX, y: this.mouse.clickY }
  }

  /** Fare sürükleme delta'sını tüket (frame başına bir kez çağır) */
  consumeDragDelta() {
    const dx = this._dragDeltaX
    const dy = this._dragDeltaY
    this._dragDeltaX = 0
    this._dragDeltaY = 0
    return { dx, dy }
  }

  /** Tekerlek delta'sını tüket */
  consumeWheelDelta() {
    const d = this._wheelDelta
    this._wheelDelta = 0
    return d
  }

  get isDragging() { return this._isDragging }

  /** Kamera hareket vektörü (px/s) — klavye + kenar kaydırma */
  get cameraDelta() {
    const S = 300
    let dx = 0, dy = 0
    if (this.isDown('KeyW') || this.isDown('ArrowUp'))    dy += S
    if (this.isDown('KeyS') || this.isDown('ArrowDown'))  dy -= S
    if (this.isDown('KeyA') || this.isDown('ArrowLeft'))  dx += S
    if (this.isDown('KeyD') || this.isDown('ArrowRight')) dx -= S

    return { dx, dy }
  }
}
