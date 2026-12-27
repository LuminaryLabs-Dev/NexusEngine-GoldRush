import score from './mercy.mp3?url'
export function soundscape(){
 const music=new Audio(score);music.loop=true;music.volume=.29
 let context,master,noise,muted=false
 function start(){
   if(!context){
    context=new AudioContext();master=context.createGain();master.connect(context.destination)
    noise=context.createBuffer(1,context.sampleRate*2,context.sampleRate)
    let a=noise.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1
   }
   context.resume().catch(()=>{});if(!muted)music.play().catch(()=>{})
 }
 function mute(value){muted=value;music.muted=value;if(master)master.gain.value=muted?0:1}
 function play(type,pan=0,level=1){
  if(!context||muted)return
  const ctx=context,t=ctx.currentTime,s=ctx.createStereoPanner()
  s.pan.value=Math.max(-1,Math.min(1,pan));s.connect(master)
  const tone=(freq,end,d,vol,delay=0,rough=false)=>{
   let source=rough?ctx.createBufferSource():ctx.createOscillator(),gain=ctx.createGain(),node=source
   if(rough){source.buffer=noise;node=ctx.createBiquadFilter();node.type='lowpass';source.connect(node)}
   node.frequency.setValueAtTime(freq,t+delay);node.frequency.exponentialRampToValueAtTime(end,t+d+delay)
   gain.gain.setValueAtTime(.0001,t+delay);gain.gain.exponentialRampToValueAtTime(vol*level+.0001,t+delay+.007)
   gain.gain.exponentialRampToValueAtTime(.0001,t+d+delay);node.connect(gain);gain.connect(s);source.start(t+delay);source.stop(t+d+delay)
  }
  if(type==='shot'){tone(7000,120,.64,.72,0,true);tone(147,39,.36,.38);tone(1800,140,.53,.09,.18,true)}
  else if(type==='mine'||type==='loot'||type==='cash'){tone(4110,720,.19,.2,0,true);tone(1250,1180,.43,.089);tone(2140,2060,.37,.042,.094)}
  else if(type==='board'){tone(344,315,1.46,.09);tone(428,401,1.5,.069);tone(2230,255,1.9,.135,.02,true)}
  else if(type==='reload'){tone(5600,1100,.18,.16,0,true);tone(3900,800,.16,.12,.43,true)}
  else if(type==='step')tone(900,141,.15,.14,0,true)
  else if(type==='rail')tone(2110,90,.31,.24,0,true)
  else tone(150,42,.38,.2)
 }
 return {start,mute,play,active:()=>!music.paused&&!music.muted}
}
