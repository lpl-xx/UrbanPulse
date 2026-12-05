import type {SceneOverlays} from '../components/map/sceneTypes'

export type ResultBeacon={id:string;lon:number;lat:number;label:string;color:string;height:number}
export type ScreenResultBeacon=ResultBeacon&{x:number;y:number}

function featureRows(value:any):any[]{
 if(!value)return []
 if(value.type==='FeatureCollection')return value.features||[]
 return value.type==='Feature'?[value]:[{type:'Feature',geometry:value,properties:{}}]
}
function anchor(geometry:any){
 const points:number[][]=[]
 const visit=(v:any)=>{if(Array.isArray(v)&&typeof v[0]==='number'&&Number.isFinite(v[0])&&Number.isFinite(v[1]))points.push(v);else if(Array.isArray(v))v.forEach(visit)}
 visit(geometry?.coordinates)
 if(!points.length)return undefined
 if(geometry.type==='LineString'){const p=points[Math.floor(points.length/2)]!;return {lon:p[0]!,lat:p[1]!}}
 const xs=points.map(p=>p[0]!),ys=points.map(p=>p[1]!)
 return {lon:(Math.min(...xs)+Math.max(...xs))/2,lat:(Math.min(...ys)+Math.max(...ys))/2}
}
/** Only analysis outputs create beacons; draft scopes and browsing markers do not. */
export function resultBeacons(overlays:SceneOverlays):ResultBeacon[]{
 const rows=featureRows(overlays.highlight).length?featureRows(overlays.highlight):overlays.poiStyle==='arrow'?featureRows(overlays.pois):[]
 const focused=rows.filter(f=>f.properties?.focused||f.properties?.scene_label)
 const candidates=focused.length?focused:rows.filter(f=>f.properties?.predicted_issue).length?rows.filter(f=>f.properties?.predicted_issue):rows
 const result:ResultBeacon[]=[]
 for(const f of candidates.slice(0,3)){
  const at=anchor(f.geometry),p=f.properties||{}
  if(!at)continue
  const color=p.visual_color||(overlays.highlightStyle==='checkup'?'#e7a17f':overlays.highlightStyle==='simulation'?'#cdb48c':'#dfb17e')
  result.push({...at,id:String(p.id??p.segment_id??p.poi_id??p.road_name??result.length),label:String(p.scene_label||p.road_name||p.poi_name||p.name||'分析结果'),color,height:12})
 }
 if(!result.length){
  const route=overlays.routes?.find(r=>r.active)||overlays.routes?.[0],at=route&&anchor(featureRows(route.geometry)[0]?.geometry)
  if(route&&at)result.push({...at,id:'route',label:'路线已显示',color:route.color||'#e7a17f',height:30})
  else if(overlays.summaryPoint)result.push({...overlays.summaryPoint,id:'region',label:'区域分析结果',color:'#cdb48c',height:12})
 }
 return result
}
/** Changes to geometry or result values trigger one reveal, camera movement does not. */
export function resultRevision(overlays:SceneOverlays){
 const text=JSON.stringify([overlays.highlightStyle,overlays.highlight,overlays.routes,overlays.summaryPoint,overlays.poiStyle==='arrow'?overlays.pois:undefined])
 let hash=2166136261
 for(let i=0;i<text.length;i++)hash=Math.imul(hash^text.charCodeAt(i),16777619)
 return String(hash>>>0)
}
