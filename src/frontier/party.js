import {Peer} from 'peerjs'
// One authority accepts intentions only. Inventory, damage and clocks never come from players.
export function party({onState,onStatus,onLost,getMatch}){
 let peer,server,code='',connecting=false,deadline,mode='',lastSend=0,connections=new Map()
 const prefix='goldrush-rail-v7-'
 const local=location.hostname==='127.0.0.1'&&new URLSearchParams(location.search).has('relay')
 const options=local?{host:'127.0.0.1',port:9065,path:'/rush',secure:false,config:{iceServers:[]}}:{}
 function close(){
   clearTimeout(deadline);const old=peer;peer=null;server=null;mode='';code='';connecting=false
   connections.clear();old?.destroy()
 }
 function fail(message){close();onLost(message)}
 function open(request,profile,quick=false){
   close()
   connecting=true
   code=request||Math.random().toString(36).slice(2,8).toUpperCase()
   mode=request?'guest':'host'
   const p=peer=request?new Peer(options):new Peer(prefix+code,options)
   onStatus('Connecting to the railway…')
   deadline=setTimeout(()=>{if(peer===p)fail('No answer from the station. Try solo or reconnect.')},14000)
   p.on('error',e=>{
    if(peer!==p)return
    if(quick&&e.type==='peer-unavailable'){open('',profile);return}
    if(!connecting&&mode==='host'&&e.type==='peer-unavailable')return
    fail('Connection ended · '+e.type)
   })
   p.on('open',()=>{
    if(peer!==p)return
    if(!request){clearTimeout(deadline);connecting=false;onStatus('Room '+code+' · Invite riders before departure');return}
    const c=server=p.connect(prefix+code,{reliable:true,serialization:'json'})
    c.on('open',()=>c.send({join:profile}))
    c.on('data',d=>{
      if(peer!==p)return
      if(d.reject){if(quick)open('',profile);else fail('Room closed or already running');return}
      if(!d.state||!Array.isArray(d.state.players)||!d.state.players.some(x=>x.id===p.id))return
      clearTimeout(deadline);connecting=false;onState(d.state,p.id)
    })
    c.on('close',()=>{if(peer===p)fail('The conductor left. Your previous earnings are safe.')})
   })
   p.on('connection',c=>{
    if(peer!==p||mode!=='host'){c.close();return}
    const drop=()=>{if(connections.get(c.peer)===c){connections.delete(c.peer);getMatch().remove(c.peer)}}
    c.on('close',drop);c.on('error',drop)
    let last=0
    c.on('data',d=>{
      if(peer!==p||!d)return
      if(d.join&&!connections.has(c.peer)){
        if(!getMatch().add(c.peer,d.join.name,d.join.gear)){c.send({reject:true});setTimeout(()=>c.close(),350);return}
        connections.set(c.peer,c);onStatus('Room '+code+' · '+getMatch().state.players.length+' riders')
      }else if(d.input&&connections.get(c.peer)===c&&performance.now()-last>=12){
        last=performance.now();getMatch().input(c.peer,d.input)
      }
    })
   })
 }
 // Fast match claims a public train, or joins its existing lobby.
 function find(profile){
   const id='EXPRESS'
   close()
   let p=peer=new Peer(prefix+id,options)
   mode='host';connecting=true;code=id
   onStatus('Looking for riders…')
   deadline=setTimeout(()=>{if(peer===p)fail('No answer. Try solo.')},12000)
   p.on('error',e=>{if(peer!==p)return;if(e.type==='unavailable-id')open(id,profile,true);else fail('Station offline · '+e.type)})
   p.on('open',()=>{if(peer!==p)return;connecting=false;clearTimeout(deadline);onStatus('Express open · Waiting for riders')})
   p.on('connection',c=>{
     if(mode!=='host'||peer!==p)return c.close()
     c.on('data',d=>{
      if(peer!==p||!d)return
      if(d.join&&!connections.has(c.peer)){
        if(!getMatch().add(c.peer,d.join.name,d.join.gear))return c.send({reject:true})
        connections.set(c.peer,c);onStatus('Express · '+getMatch().state.players.length+' riders')
      }else if(connections.get(c.peer)===c&&d.input)getMatch().input(c.peer,d.input)
     })
     c.on('close',()=>{if(connections.get(c.peer)===c){connections.delete(c.peer);getMatch().remove(c.peer)}})
   })
 }
 function sync(now,input){
  if(!peer||connecting||now-lastSend<(mode==='guest'?33:70))return
  lastSend=now
  if(mode==='guest'){if(server?.open&&server.bufferSize<3)server.send({input});return}
  const state=getMatch().state
  for(let c of connections.values())if(c.open&&c.bufferSize<2)c.send({state})
 }
 return {open,find,close,sync,get guest(){return mode==='guest'},get busy(){return connecting},get code(){return code}}
}
