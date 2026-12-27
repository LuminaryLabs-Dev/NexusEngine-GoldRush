import * as T from 'three'
import {landscape,heavens} from './geometry.js'
import {scenery} from './batch.js'
import {ground,clamp} from '../kits/frontier/valley.js'
import {distance} from '../kits/frontier/match.js'
export function frontierView(canvas,pack){
 const {models,valley}=pack
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(57,1,.095,850)
 const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.04
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
 const gl=renderer.getContext(), dbg=gl.getExtension('WEBGL_debug_renderer_info');
 const software=dbg&&/swiftshader|llvmpipe/i.test(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL))
 const sky=heavens(scene);scene.fog=new T.FogExp2(0xf2af7d,.0066)
 scene.add(new T.HemisphereLight(0xffedd6,0xc08562,1.73))
 const sun=new T.DirectionalLight(0xffdfab,3.2)
 sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.034;sun.shadow.bias=-.00025
 Object.assign(sun.shadow.camera,{left:-36,right:36,top:36,bottom:-36,near:.5,far:155});sun.shadow.camera.updateProjectionMatrix()
 scene.add(sun,sun.target)
 landscape(scene)
 const batch=scenery(scene,models,valley),actors=new Map(),deposits=new Map()
 const train=new T.Group();scene.add(train)
 for(let [i,id] of ['locomotive-0','tender-0','boxcar-0','boxcar-1','boxcar-2'].entries()){
   const m=batch.object(id);m.rotation.y=Math.PI/2;m.position.z=15.4-i*7.7;train.add(m)
 }
 const gold=new T.MeshBasicMaterial({color:0xffcf55,toneMapped:false})
 const beacon=new T.OctahedronGeometry(.26)
 const marker=new T.Mesh(beacon,gold);scene.add(marker)
 const ambientDust=new T.BufferGeometry()
 const specks=new Float32Array(700*3)
 for(let i=0;i<specks.length;i++)specks[i]=Math.random()*(i%3===1?12:75)-(i%3===1?0:37.5)
 ambientDust.setAttribute('position',new T.BufferAttribute(specks,3))
 const dust=new T.Points(ambientDust,new T.PointsMaterial({color:0xffd993,size:.034,transparent:true,opacity:.56,depthWrite:false}));scene.add(dust)
 const sparks=[],chip=new T.TetrahedronGeometry(.06),blood=new T.MeshBasicMaterial({color:0xa12b12}),smoke=new T.MeshBasicMaterial({color:0xc79964})
 function fx(e){
   if(!['shot','mine','hit','cash','loot','down'].includes(e.type))return
   for(let k=0;k<10;k++){
     const m=new T.Mesh(chip,e.type==='hit'?blood:e.type==='down'?smoke:gold);scene.add(m)
     m.position.set(e.x,ground(e.x,e.z)+1.24,e.z)
     sparks.push({m,v:new T.Vector3(Math.random()*5-2.5,Math.random()*4,Math.random()*5-2.5),life:.45})
   }
 }
 const legGeo=new T.BoxGeometry(.2,.78,.23),bootGeo=new T.BoxGeometry(.24,.21,.4)
 const pants=new T.MeshStandardMaterial({color:0x26383b}),boots=new T.MeshStandardMaterial({color:0x39221c})
 function actor(p,bot,i){
   const group=new T.Group(),body=batch.object((bot?'bandit-':'ranger-')+(i%6));group.add(body)
   const legs=[]
   for(let side of [-1,1]){
    let leg=new T.Group();leg.position.set(side*.14,.85,0)
    const shin=new T.Mesh(legGeo,pants),boot=new T.Mesh(bootGeo,boots)
    shin.castShadow=true;shin.position.y=-.38;boot.position.set(0,-.74,.061)
    leg.add(shin,boot);group.add(leg);legs.push(leg)
   }
   let bag=batch.object('satchel-0');bag.position.set(-.16,.94,-.29);bag.scale.setScalar(.7);group.add(bag)
   let tool=batch.object('pick-1');tool.position.set(.33,.81,.34);tool.scale.setScalar(.69);group.add(tool)
   if(p.gear==='carbine'){let gun=batch.object('carbine-0');gun.position.set(.19,1.15,.74);group.add(gun)}
   scene.add(group);actors.set(p.id,{group,body,legs,bag,tool});return actors.get(p.id)
 }
 function resize(quality){
   if(software&&quality==='auto')quality='low'
   renderer.setPixelRatio(Math.min(devicePixelRatio,quality==='low'?.66:quality==='high'?1.65:1.12))
   renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
   renderer.shadowMap.enabled=quality!=='low'
 }
 resize('auto')
 let elapsed=0,frame=0,lastMenu=-1
 function render(dt,s,me,yaw,pitch,target,aim,menu){
  elapsed+=dt
  if(menu&&frame>1&&elapsed-lastMenu<.18)return
  lastMenu=elapsed;frame++
  let storm=s.phase==='run'?clamp(Math.sin(s.time*.042-1.45)*1.25,0,1):0
  sky.material.uniforms.time.value=elapsed;sky.material.uniforms.storm.value=storm
  sun.intensity=3.28-storm*1.58;scene.fog.density=.0064+storm*.011
  const ride=s.phase==='ride',inField=s.phase==='run'||s.phase==='results'
  train.visible=!inField
  train.position.set(-7,.18,ride?s.time*s.time*4:0)
  for(const a of actors.values())a.group.visible=false
  for(let [i,p] of [...s.players,...s.bots].entries()){
   if(menu||ride||p.done||distance(me,p)>85)continue
   const a=actors.get(p.id)||actor(p,i>=s.players.length,i)
   a.group.visible=true;a.group.position.set(p.x,ground(p.x,p.z),p.z)
   a.group.rotation.y=Math.PI-(p===me?yaw:p.yaw)
   const step=Math.sin(elapsed*13)*p.move
   a.legs[0].rotation.x=.55*step;a.legs[1].rotation.x=-.55*step
   a.body.position.y=Math.abs(step)*.055;a.bag.visible=p.gold>0
   a.tool.visible=!!(p.progress&&p.focus?.startsWith('mine'));a.tool.rotation.x=.27+Math.sin(p.progress*6)*.88
  }
  for(let m of deposits.values())m.visible=false
  if(inField){
   for(const [i,v] of [...s.ore,...s.drops].entries()){
    if(v.left===0||distance(me,v)>100)continue
    const id=v.kind==='mine'?'gold-'+i%10:v.kind==='supply'?'chest-1':'satchel-3'
    const tag=id+'@'+i
    if(!deposits.has(tag)){let m=batch.object(id);deposits.set(tag,m);scene.add(m)}
    let m=deposits.get(tag);m.visible=true;m.position.set(v.x,ground(v.x,v.z),v.z)
    if(v.kind==='loot')m.position.y+=.22+.08*Math.sin(elapsed*3)
   }
  }
  marker.visible=!!target&&!ride&&!menu&&!me.done
  if(marker.visible){
    marker.position.set(target.x,ground(target.x,target.z)+(target.kind==='cash'?3:2.12)+.135*Math.sin(elapsed*3),target.z)
    marker.rotation.y=elapsed*1.6
  }
  if(menu){
    const drift=Math.sin(elapsed*.084)
    camera.position.set(-1+drift*1.2,3.15+drift*.36,31)
    camera.lookAt(-15,2.1,5.5)
  }else if(ride){
    camera.position.set(4,2.45+s.time*.41,21+s.time*3);camera.lookAt(-7,2,14+s.time*2)
  }else{
    const sn=Math.sin(yaw),cs=Math.cos(yaw),y=ground(me.x,me.z)
    let back=aim?2.2:4.65,side=aim?.66:.79
    // Pull the shoulder camera inside a blocked sightline.
    for(let b=.4;b<=back;b+=.28){
     let x=me.x-sn*b+cs*side,z=me.z+cs*b+sn*side
     if(valley.blocks.some(k=>Math.abs(x-k.x)<k.w+.15&&Math.abs(z-k.z)<k.d+.15)||(!inField&&x<-5.45)){back=Math.max(.3,b-.3);break}
    }
    let x=me.x-sn*back+cs*side,z=me.z+cs*back+sn*side
    camera.position.set(x,Math.max(ground(x,z)+.31,y+1.49+back*(.27+pitch)),z)
    camera.lookAt(me.x+sn*10,y+1.32-pitch*9,me.z-cs*10)
  }
  let fov=aim?42:menu?51:63
  camera.fov+=(fov-camera.fov)*Math.min(1,dt*13);camera.updateProjectionMatrix()
  sky.position.copy(camera.position)
  dust.position.copy(camera.position);dust.position.x+=Math.sin(elapsed*.3)*6
  const x=Math.round(camera.position.x/3)*3,z=Math.round(camera.position.z/3)*3
  sun.position.set(x+38,51,z-53);sun.target.position.set(x,0,z)
  for(let i=sparks.length-1;i>=0;i--){
    let a=sparks[i];a.v.y-=dt*10;a.m.position.addScaledVector(a.v,dt);a.life-=dt
    a.m.scale.setScalar(Math.max(0,a.life*2.3))
    if(a.life<=0){scene.remove(a.m);sparks.splice(i,1)}
  }
  batch.update(camera);renderer.render(scene,camera)
 }
 return {render,resize,fx,stats:()=>({frame,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,geometries:renderer.info.memory.geometries})}
}
