'use strict'
// All six Terrace cameras share a 2052 × 1410 frame. The transparent
// crops project the glass, door hardware and ivy from the exterior shots
// onto that frame, leaving the style's woodwork and the garden visible.
const TerraceVines = (() => {
  async function layer(name, time) {
    const file = 'vines/Terrace' + name + time + '.webp'
    const image = new Image()
    image.src = window.POCKET?.rooms?.[file] || file
    await image.decode()
    return image
  }

  async function prepare(mode, time, scenery) {
    if (mode === 2) return null
    const layers = [layer(scenery === 'winter' ? 'Snow' : 'Glass', time)]
    if (mode === 0) layers.push(layer('Ivy', time))
    const images = await Promise.all(layers)
    return ctx => {
      for (const image of images) ctx.drawImage(image, 1346, 102, 600, 400)
    }
  }

  return {prepare}
})()
