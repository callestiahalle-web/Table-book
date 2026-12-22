'use strict'
// A transition keeps one viewport-sized copy of the last complete scene.
// Never hold the account data, an extra room-sized framebuffer or an input event.
const SceneReady=(()=>{
 const hold=document.createElement('div'),frame=document.createElement('div')
 hold.id='sceneHold';hold.setAttribute('aria-hidden','true')
 const lock=document.createElement('span');lock.className='heldLock'
 hold.append(frame);frame.append(lock)
 let generation=0,queued=false,observer,timer
 function clear(){
   observer?.disconnect();clearTimeout(timer)
   hold.remove()
   for(const c of frame.querySelectorAll('canvas'))c.width=c.height=1
   frame.replaceChildren(lock)
 }
 function capture(){
   const plan=Tour.visible(),area=id(plan?'mapSpace':'mat')
   const source=plan?id('model'):plane
   const base=plan?id('planArt'):source.classList.contains('atWindow')?id('windowPhoto'):bg
   if(!base.naturalWidth||!base.offsetWidth||getComputedStyle(base).visibility==='hidden')return false
   const box=area.getBoundingClientRect()
   if(!box.width||!box.height)return false
   // <img> clones share the decoded image. Copy only dynamic canvas
   // overlays, bounded to the visible area, never a full-resolution room.
   const ratio=Math.min(devicePixelRatio||1,1.5,900/Math.max(box.width,box.height))
   frame.style.width=box.width+'px';frame.style.height=box.height+'px'
   for(const el of source.querySelectorAll('img,canvas')){
     if(el.hidden||!el.offsetWidth||getComputedStyle(el).visibility==='hidden')continue
     const {x,y,width:w,height:h}=el.getBoundingClientRect()
     let copy
     if(el.tagName==='IMG'){
       if(!el.naturalWidth)continue
       copy=new Image();copy.alt='';copy.src=el.currentSrc
       const style=getComputedStyle(el)
       Object.assign(copy.style,{clipPath:style.clipPath,maskImage:style.maskImage,
         maskSize:style.maskSize,borderRadius:style.borderRadius})
       Object.assign(copy.style,{left:(x-box.x)+'px',top:(y-box.y)+'px',width:w+'px',height:h+'px'})
     }else{
       if(el.width<=1)continue
       copy=document.createElement('canvas')
       copy.width=Math.round(box.width*ratio);copy.height=Math.round(box.height*ratio)
       const c=copy.getContext('2d')
       c.scale(ratio,ratio)
       c.drawImage(el,x-box.x,y-box.y,w,h)
     }
     frame.insertBefore(copy,lock)
   }
   const door=id('glassLock')
   lock.hidden=plan||door.hidden
   if(!lock.hidden){
     const r=door.getBoundingClientRect()
     Object.assign(lock.style,{left:(r.x-box.x)*100/box.width+'%',top:(r.y-box.y)*100/box.height+'%',
       width:r.width*100/box.width+'%',height:r.height*100/box.height+'%'})
   }
   hold.style.backgroundColor=getComputedStyle(area).backgroundColor
   if(plan)hold.style.backgroundColor='var(--paper)'
   return true
 }
 function start(){
   if(queued)return
   const token=++generation
   observer?.disconnect();clearTimeout(timer)
   let covered=hold.isConnected
   if(!covered){
     try{covered=capture()}catch{clear()}
   }
   queued=true
   // All synchronous navigation, camera layout and src changes finish first.
   queueMicrotask(()=>{
     queued=false
     if(token!==generation)return
     const plan=Tour.visible(),close=Garden.closeUp()
     const area=id(plan?'mapSpace':'mat')
     if(covered){
       area.append(hold)
       const fit=Math.min(area.clientWidth/parseFloat(frame.style.width),area.clientHeight/parseFloat(frame.style.height))
       frame.style.transform='translate(-50%,-50%) scale('+fit+')'
     }
     const layers=plan?[id('planArt')]:close?[id('windowFrame')]:[id('outside'),id('finishLayer')]
     const images=plan?[id('planArt')]:[close?id('windowPhoto'):bg,...plane.querySelectorAll('#sill .plot>img,#glassPlants img')]
     if(!plan)for(const o of rows)for(const key of [art(o),...maskKeys(o)])images.push(cacheImg(key))
     const reveal=()=>{
       if(token!==generation||layers.some(el=>el.dataset.done==='no'))return
       observer?.disconnect()
       // Image onload also queues the final sprite and occlusion-mask draw.
       requestAnimationFrame(()=>{if(token===generation)clear()})
     }
     timer=setTimeout(()=>{if(token===generation)clear()},12000)
     Promise.allSettled([...new Set(images)].map(im=>im.decode())).then(()=>{
       if(token!==generation)return
       observer=new MutationObserver(reveal)
       for(const layer of layers)observer.observe(layer,{attributes:true,attributeFilter:['data-done']})
       reveal()
     })
   })
 }
 return {start}
})()
