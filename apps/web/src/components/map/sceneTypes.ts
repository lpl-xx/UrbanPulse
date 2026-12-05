export type MapView = {lon:number;lat:number;zoom:number;bbox:[number,number,number,number]}
export type RouteOverlay = {geometry:any;color:string;dashed?:boolean;active?:boolean}
export type SceneMarker = {lon:number;lat:number;label:string;color?:string;labelClass?:string;permanent?:boolean}
export type MapSceneProps = {
  metric?:string;showPois?:boolean;selectable?:boolean;polygon?:any;routes?:RouteOverlay[];markers?:SceneMarker[]
  draftPoints?:Array<{lon:number;lat:number}>;highlight?:any;highlightStyle?:'default'|'query'|'simulation'|'checkup'
  dimScoresWhenHighlighted?:boolean;dimScoresWhenRouted?:boolean;focus?:{lon:number;lat:number;zoom?:number}
  pois?:any;summaryPoint?:{lon:number;lat:number};selectionMode?:string;poiStyle?:'point'|'arrow';showSceneCenter?:boolean;scopeStyle?:'flat'|'volume'
}
export type SceneOverlays = Pick<MapSceneProps,'polygon'|'routes'|'markers'|'draftPoints'|'highlight'|'highlightStyle'|'pois'|'summaryPoint'|'poiStyle'|'scopeStyle'>
