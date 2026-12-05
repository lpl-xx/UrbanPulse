import * as THREE from 'three'
import {Line2} from 'three/examples/jsm/lines/Line2.js'
import {LineGeometry} from 'three/examples/jsm/lines/LineGeometry.js'
import {LineMaterial} from 'three/examples/jsm/lines/LineMaterial.js'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type {SceneOverlays} from '../components/map/sceneTypes'
export type ScenePin={id:string;lon:number;lat:number;label:string;color:string;position:THREE.Vector3;arrow?:boolean}
type Context={toWorld:(c:number[])=>THREE.Vector2;metres:number;pixel:number;width:number;height:number}
function features(input:any):any[]{
  if(!input)return []
  if(input.type==='FeatureCollection')return (input.features||[]).flatMap(features)
  if(input.type==='Feature')return input.geometry?.type==='GeometryCollection'?input.geometry.geometries.flatMap((g:any)=>features({type:'Feature',properties:input.properties,geometry:g})):[input]
  if(input.type==='GeometryCollection')return (input.geometries||[]).flatMap(features)
  return [{type:'Feature',properties:{},geometry:input}]
}
export function resizeOverlayLines(group:THREE.Group,width:number,height:number){
 group.traverse(o=>{const m=(o as THREE.Mesh).material as LineMaterial;if(m?.isLineMaterial)m.resolution.set(width,height)})
}
export function buildSceneOverlays(overlays:SceneOverlays,group:THREE.Group,ctx:Context):ScenePin[]{
 const pins:ScenePin[]=[]
 const highlightCount=features(overlays.highlight).length
 const world=(c:number[],y=.2)=>{const p=ctx.toWorld(c);return new THREE.Vector3(p.x,y,-p.y)}
 const line=(coordinates:number[][],color:string,width=3,dashed=false,y=.2,opacity=1,order=5,annotation=false)=>{
  if(coordinates.length<2)return
  const points=coordinates.map(c=>world(c,y)),g=new LineGeometry()
  g.setPositions(points.flatMap(p=>p.toArray()))
  const material=new LineMaterial({color,linewidth:width,resolution:new THREE.Vector2(ctx.width,ctx.height),dashed,dashSize:ctx.pixel*9,gapSize:ctx.pixel*6,transparent:annotation||opacity<1,opacity,depthTest:!annotation,depthWrite:!annotation&&opacity===1,toneMapped:false})
  const mesh=new Line2(g,material);mesh.computeLineDistances();mesh.renderOrder=order;group.add(mesh)
 }
 const ribbon=(coordinates:number[][],color:string)=>{
  const height=ctx.metres*28,vertices:number[]=[]
  for(let i=1;i<coordinates.length;i++){
   const a=world(coordinates[i-1],.12),b=world(coordinates[i],.12),at=a.clone().setY(height),bt=b.clone().setY(height)
   vertices.push(...a.toArray(),...b.toArray(),...at.toArray(),...at.toArray(),...b.toArray(),...bt.toArray())
  }
  if(vertices.length){const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));const curtain=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide,transparent:true,opacity:.16,depthWrite:false,toneMapped:false}));curtain.renderOrder=18;group.add(curtain)}
  line(coordinates,color,27,false,height,.18,19,true)
  line(coordinates,'#ffffff',17,false,height,.85,20,true)
  line(coordinates,color,12,false,height,.95,21,true)
  line(coordinates,'#ffffff',2,false,height,.42,22,true)
 }
 const prism=(p:number[][][],color:string)=>{
  if(!p[0]?.length)return
  const points=p[0].map(c=>world(c,.16)),size=new THREE.Box3().setFromPoints(points).getSize(new THREE.Vector3()),height=Math.max(ctx.metres*50,Math.min(ctx.metres*140,Math.max(size.x,size.z)*.12))
  const shape=new THREE.Shape(p[0].map(ctx.toWorld));for(const hole of p.slice(1))shape.holes.push(new THREE.Path(hole.map(ctx.toWorld)))
  const volume=new THREE.ExtrudeGeometry(shape,{depth:height,steps:1,bevelEnabled:false});volume.rotateX(-Math.PI/2);volume.translate(0,.16,0)
  const fill=new THREE.Mesh(volume,new THREE.MeshBasicMaterial({color,transparent:true,opacity:.07,side:THREE.DoubleSide,depthWrite:false,toneMapped:false}));fill.renderOrder=5;group.add(fill)
  const material=new THREE.MeshBasicMaterial({color,transparent:true,opacity:1,toneMapped:false,depthTest:false,depthWrite:false})
  const edge=(a:THREE.Vector3,b:THREE.Vector3)=>{const d=b.clone().sub(a),len=d.length();if(len<.00001)return;const tube=new THREE.Mesh(new THREE.CylinderGeometry(Math.max(.06,ctx.pixel*.65),Math.max(.06,ctx.pixel*.65),len,6),material);tube.position.copy(a).add(b).multiplyScalar(.5);tube.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());tube.renderOrder=19;group.add(tube)}
  for(let i=0;i<points.length-1;i++){const a=points[i],b=points[i+1],top=a.clone().add(new THREE.Vector3(0,height,0));edge(a,b);edge(top,b.clone().add(new THREE.Vector3(0,height,0)));edge(a,top)}
 }
 const area=(geometry:any,color:string,opacity=.15)=>{
  const polygons=geometry.type==='Polygon'?[geometry.coordinates]:geometry.type==='MultiPolygon'?geometry.coordinates:[]
  const geos:THREE.BufferGeometry[]=[]
  for(const p of polygons){
   if(!p[0]?.length)continue
   const shape=new THREE.Shape(p[0].map(ctx.toWorld))
   for(const hole of p.slice(1))shape.holes.push(new THREE.Path(hole.map(ctx.toWorld)))
   const g=new THREE.ShapeGeometry(shape);g.rotateX(-Math.PI/2);g.translate(0,.13,0);geos.push(g)
   for(const ring of p)line(ring,color,3,false,.18)
  }
  if(geos.length){const g=mergeGeometries(geos);geos.forEach(v=>v.dispose());if(g){const mesh=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide,transparent:true,opacity,depthWrite:false,toneMapped:false}));mesh.renderOrder=3;group.add(mesh)}}
 }
 const columnAccent=(at:number[],height:number,color:string,source:any)=>{
  const p=world(at),radius=ctx.metres*19
  for(const y of [ctx.metres*2,height]){
   const ring=new THREE.Mesh(new THREE.RingGeometry(radius,radius+ctx.metres*3,36),new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide,transparent:true,opacity:.85,depthWrite:false,toneMapped:false}))
   ring.rotation.x=-Math.PI/2;ring.position.set(p.x,y,p.z);ring.renderOrder=9;ring.userData.healthCell=source;group.add(ring)
  }
 }
 const pointRows:Array<{lon:number;lat:number;label:string;color:string;labelled:boolean;arrow?:boolean}>=[]
 const addGeometry=(input:any,color:string,style:'scope'|'highlight'|'route'='scope',dashed=false)=>{
  for(const f of features(input)){
   const g=f.geometry,p=f.properties||{}
   if(!g)continue
   const c=style==='highlight'&&overlays.highlightStyle==='checkup'?(p.scenario_delta?p.visual_color||'#b89364':p.double_shortfall?'#dc725f':p.predicted_issue?'#df8c64':'#88a38c'):style==='highlight'&&overlays.highlightStyle==='simulation'?(Number(p.score_delta)<0?'#507c9d':'#a78936'):color
   if(g.type==='LineString'||g.type==='MultiLineString'){
    for(const l of g.type==='LineString'?[g.coordinates]:g.coordinates){
     if(style==='route'||(style==='highlight'&&overlays.highlightStyle==='query'))ribbon(l,c)
     else{line(l,'#ffffff',8,false,.17,1,20,true);line(l,c,4,false,.21,1,21,true)}
    }
    if(p.scene_label){const lines=g.type==='LineString'?[g.coordinates]:g.coordinates;const longest=[...lines].sort((a:number[][],b:number[][])=>b.length-a.length)[0];const midpoint=longest?.[Math.floor(longest.length/2)];if(midpoint&&pins.length<80)pins.push({id:'road-'+pins.length,lon:midpoint[0],lat:midpoint[1],label:String(p.scene_label),color:c,position:world(midpoint,ctx.metres*32)})}
   }else if(g.type==='Polygon'||g.type==='MultiPolygon'){
    if(style==='scope'&&overlays.scopeStyle==='volume')for(const polygon of g.type==='Polygon'?[g.coordinates]:g.coordinates)prism(polygon,'#d5a32d')
    else area(g,c,p.scenario_delta?.38:.15)
    if(style==='highlight'&&overlays.highlightStyle==='checkup'&&p.focused&&!p.scenario_delta&&overlays.scopeStyle!=='volume')for(const polygon of g.type==='Polygon'?[g.coordinates]:g.coordinates)prism(polygon,'#cdb48c')
    if(style==='highlight'&&overlays.highlightStyle==='checkup'&&(p.scenario_delta?Math.abs(Number(p.score_delta)||0)>.000001:p.predicted_issue||p.focused)){
      const ps=g.type==='Polygon'?[g.coordinates]:g.coordinates,ring=ps[0]?.[0]||[]
      if(ring.length){const xs=ring.map((v:number[])=>v[0]),ys=ring.map((v:number[])=>v[1]),at=[(Math.min(...xs)+Math.max(...xs))/2,(Math.min(...ys)+Math.max(...ys))/2],height=ctx.metres*(p.scenario_delta?25+Math.min(1,Math.abs(Number(p.score_delta)||0)/Math.max(.001,Number(p.delta_scale)||.1))*160:12+Math.max(0,Math.min(1,Number(p.attention)||0))*90),position=world(at,height/2),geo=new THREE.CylinderGeometry(ctx.metres*14,ctx.metres*14,height,6),mesh=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.82,depthWrite:false,toneMapped:false}));mesh.userData.healthCell=f;mesh.position.copy(position);mesh.renderOrder=8;group.add(mesh)
      columnAccent(at,height,c,f)
      if((p.focused||(p.scenario_delta&&highlightCount<=8))&&pins.length<80)pins.push({id:'unit-'+pins.length,lon:at[0],lat:at[1],label:String(p.scene_label||p.name||'体检单元'),color:c,position:world(at,height+ctx.metres*12)})}
    }
   }else if(g.type==='Point')pointRows.push({lon:g.coordinates[0],lat:g.coordinates[1],label:String(p.poi_name||p.name||p.road_name||'分析结果'),color:c,labelled:style==='highlight',arrow:overlays.poiStyle==='arrow'&&style==='highlight'})
  }
 }
 if(overlays.polygon)addGeometry(overlays.polygon,'#b39a50')
 for(const route of [...(overlays.routes||[])].sort((a,b)=>Number(Boolean(a.active))-Number(Boolean(b.active)))){
  addGeometry(route.geometry,route.color||'#39725b','route',Boolean(route.dashed))
 }
 if(overlays.highlight)addGeometry(overlays.highlight,overlays.highlightStyle==='simulation'?'#a78936':'#287750','highlight')
 const rows=overlays.draftPoints||[]
 if(rows.length){line(rows.map(p=>[p.lon,p.lat]),'#b39a50',3,true,.3);rows.forEach((p,i)=>pointRows.push({...p,label:String(i+1),color:'#b39a50',labelled:false}))}
 for(const f of features(overlays.pois)){
  if(f.geometry?.type==='Point')pointRows.push({lon:f.geometry.coordinates[0],lat:f.geometry.coordinates[1],label:String(f.properties?.poi_name||f.properties?.name||'地点'),color:'#cda36e',labelled:false,arrow:overlays.poiStyle==='arrow'})
 }
 // Explicit markers (especially route endpoints) always retain their labels.
 const markers=(overlays.markers||[]).map(m=>({...m,color:m.color||'#a66d69',labelled:true}))
 pointRows.unshift(...markers)
 const batches=new Map<string,typeof pointRows>()
 for(const p of pointRows){
  if(!Number.isFinite(p.lon)||!Number.isFinite(p.lat))continue
  if(p.arrow){if(pins.length<80)pins.push({id:'pin-'+pins.length,lon:p.lon,lat:p.lat,label:p.label,color:p.color,position:world([p.lon,p.lat],ctx.metres*30),arrow:true});continue}
  const bucket=batches.get(p.color)||[];bucket.push(p);batches.set(p.color,bucket)
 }
 for(const [color,rows] of batches){
  const geometry=new THREE.SphereGeometry(ctx.pixel*4.5,10,8),material=new THREE.MeshBasicMaterial({color,toneMapped:false,depthTest:false,depthWrite:false,transparent:true})
  const mesh=new THREE.InstancedMesh(geometry,material,rows.length),matrix=new THREE.Matrix4()
  rows.forEach((p,i)=>{const at=world([p.lon,p.lat],.25+ctx.pixel*4);matrix.makeTranslation(at.x,at.y,at.z);mesh.setMatrixAt(i,matrix)
   if(p.labelled&&pins.length<80)pins.push({id:'pin-'+pins.length,lon:p.lon,lat:p.lat,label:p.label,color,position:at.clone().add(new THREE.Vector3(0,ctx.pixel*7,0))})
  })
  mesh.instanceMatrix.needsUpdate=true;mesh.renderOrder=24;group.add(mesh)
 }
 return pins
}
