import { computed, onUnmounted, ref } from 'vue'
import { playbackDelta } from '../domain/timeline'
import { useReducedMotion } from '../preferences'

export function useGlossaryPlayback(marks:()=>number[], durations:()=>number[]){
  const time=ref(0)
  const playing=ref(false)
  const speed=ref(1)
  const reduced=useReducedMotion()
  const end=computed(()=>marks().at(-1)??0)
  let frame=0

  function pause(){
    cancelAnimationFrame(frame)
    playing.value=false
  }

  function go(target:number){
    pause()
    time.value=Math.max(0,Math.min(end.value,target))
  }

  function playUntil(target:number){
    pause()
    if(target<=time.value)return
    if(reduced.value){go(target);return}
    playing.value=true
    let last=performance.now()
    function tick(now:number){
      time.value=playbackDelta(time.value,Math.max(0,Math.min(now-last,80))*speed.value,target,durations())
      last=now
      if(time.value>=target)pause()
      else frame=requestAnimationFrame(tick)
    }
    frame=requestAnimationFrame(tick)
  }

  function next(){
    const target=marks().find(mark=>mark>time.value)
    if(target!==undefined)playUntil(target)
  }

  function toggle(){
    if(playing.value){pause();return}
    if(time.value>=end.value)go(0)
    if(reduced.value)next()
    else playUntil(end.value)
  }

  function previous(){
    go(marks().filter(mark=>mark<time.value).at(-1)??0)
  }

  function operation(direction:-1|1){
    go(direction<0?Math.ceil(time.value)-1:Math.floor(time.value)+1)
  }
  onUnmounted(pause)
  return {time,playing,speed,end,reduced,go,next,toggle,previous,operation,playUntil}
}
