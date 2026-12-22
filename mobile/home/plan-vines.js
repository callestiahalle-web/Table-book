'use strict'
// The greenhouse is beyond the edge of both plans. Its path bends out of
// the frame, so follow the paving stones instead of clipping the terrace.
const PlanVines = (() => {
  const trails = {
    Top: [[1166,-122],[1155,-36],[1157,46],[1128,95],[1072,133],[995,166],[910,202]],
    Iso: [[1290,84],[1242,170],[1194,248],[1198,319],[1162,371],[1092,399],[1013,413]]
  }
  // Bark, shadow, moss, ivy, young leaf, sunlit edge, berries or flowers.
  const colours = {
    winter:   ['725236','524832','737041','93844b','bba366','e5edf0','b54626'],
    autumn:   ['70361f','724623','9b4923','bc622a','df8d43','ffc370','a22c1b'],
    summer:   ['765036','314924','536429','648438','94a63e','c3c66a','f6edce'],
    amalfi:   ['72452b','394724','59672e','70813b','98a646','c2bf65','cd5841'],
    provence: ['75583f','3a4b30','526b43','73824f','99a361','c3c88a','aa80c1']
  }
  const climate = {standard:'winter',winter:'winter',lemon:'amalfi',modern:'summer',tavern:'autumn',provence:'provence'}
  const leaf = new Path2D('M0 0 Q1 -5 5 -4 Q10 -3 14 0 Q10 1 8 4 Q3 6 0 0')
  const fold = new Path2D('M0 0 Q8 -1 14 0 Q10 1 8 4 Q3 6 0 0')

  function draw(ctx, mode, time, look, scenery, view) {
    if (mode !== 0 || (view !== 'Top' && view !== 'Iso')) return
    const points = trails[view], iso = view === 'Iso'
    const season = Object.hasOwn(colours, scenery) ? scenery : climate[look] || 'summer'
    const winter = season === 'winter'
    const ink = colours[season].map(hex => {
      if (time !== 'Evening') return '#' + hex
      const value = Number.parseInt(hex,16)
      const r = value >> 16, g = (value >> 8) & 255, b = value & 255
      return 'rgb(' + [r*.35, g*.43, b*.62 + 20].map(Math.round).join(',') + ')'
    })
    // Keep individual shoots in the same places when the light or palette changes.
    let seed = 891
    const rand = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296
    function position(t, offset) {
      const i = Math.floor(t), f = t - i, a = points[i], b = points[i + 1]
      const dx = b[0] - a[0], dy = b[1] - a[1], k = offset / Math.hypot(dx, dy)
      return [a[0] + dx*f + dy*k, a[1] + dy*f - dx*k]
    }
    function shoot(x, y, angle, length, size) {
      const dx = Math.cos(angle)*length, dy = Math.sin(angle)*length
      const bend = rand()*.86 - .43
      ctx.beginPath()
      ctx.moveTo(x,y)
      ctx.quadraticCurveTo(x + dx*.5 - dy*bend, y + dy*.5 + dx*bend, x + dx, y + dy)
      ctx.strokeStyle = ink[0]
      ctx.lineWidth = size * (1.3 + rand())
      ctx.stroke()
      for (let i=1; i<=9; i++) {
        const f = i/9, k = 2*f*(1-f)*bend
        const s = size * (.6 + rand()*.78) * (1.2 - .45*f)
        const shade = rand(), bloom = rand(), snow = rand()
        const light = 2 + Math.floor(shade * 3)
        ctx.save()
        ctx.translate(x + dx*f - dy*k, y + dy*f + dx*k)
        ctx.rotate(angle + (i%2 ? -1 : 1) * (.44 + rand()*.86))
        ctx.scale(s,s)
        ctx.fillStyle = ink[light - 1]
        ctx.fill(leaf)
        ctx.fillStyle = ink[winter && snow < .16 ? 5 : light]
        ctx.fill(fold)
        if (bloom < .068) {
          ctx.fillStyle = ink[6]
          ctx.beginPath()
          ctx.arc(1,-2,2.4,0,Math.PI*2)
          ctx.arc(4,1,1.9,0,Math.PI*2)
          ctx.fill()
        }
        ctx.restore()
      }
    }

    ctx.save()
    ctx.scale(ctx.canvas.width / 1280, ctx.canvas.height / 1280)
    const plants = []
    for (let i=0; i<28; i++) {
      const t = .16 + i*.183
      const [x, ground] = position(t, (i%2 ? 1 : -1)*(26 + 20*rand()))
      // The short wall behind the bedroom hides the nearest stems in the isometric view.
      const y = iso ? ground - 12 - Math.max(0, t-3)*9 : ground
      const size = (.82 + rand()*.29) * (t > 3.45 ? 1 - (t-3.45)*.28 : 1)
      const shade = ctx.createRadialGradient(x+5,y+7,1,x+5,y+7,39*size)
      shade.addColorStop(0,'#24190996')
      shade.addColorStop(1,'#291c1200')
      ctx.fillStyle = shade
      ctx.fillRect(x-42*size,y-42*size,94*size,94*size)
      plants.push({x,y,size})
    }
    for (const {x,y,size} of plants) {
      const direction = rand()*Math.PI
      for (let n=0; n<4; n++) {
        const length = (26 + rand()*37)*size
        shoot(x,y,direction+n*1.57+rand()*.7,length,size)
      }
    }
    ctx.restore()
  }
  return { draw }
})()
