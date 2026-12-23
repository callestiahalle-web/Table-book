'use strict'
// All six Terrace cameras share a 2052 × 1410 frame. The transparent
// crops project the glass, door hardware and ivy from the exterior shots
// onto that frame, leaving the style's woodwork and the garden visible.
const TerraceVines = (() => {
  async function layer(name, time, compact) {
    const file = 'vines/Terrace' + name + time + '.webp'
    const image = new Image()
    image.src = compact ? 'compact/' + file : window.POCKET?.rooms?.[file] || file
    await image.decode()
    if (image.naturalWidth !== (compact ? 300 : 600) || image.naturalHeight !== (compact ? 200 : 400))
      throw Error('Terrace overlay size')
    return image
  }

  async function prepare(mode, time, scenery, compact) {
    if (mode === 2) return null
    const layers = [layer(scenery === 'winter' ? 'Snow' : 'Glass', time, compact)]
    if (mode === 0) layers.push(layer('Ivy', time, compact))
    const images = await Promise.all(layers)
    return ctx => {
      for (const image of images) ctx.drawImage(image, 1346, 102, 600, 400)
    }
  }

  return {prepare}
})()
