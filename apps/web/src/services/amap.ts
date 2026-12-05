type AmapPlace = { name: string; address?: string; district?: string; location: { lng: number; lat: number } }
let loader: Promise<any> | undefined

function outOfChina(lng: number, lat: number) { return lng < 72.004 || lng > 137.8347 || lat < .8293 || lat > 55.8271 }
function transformLat(x: number, y: number) { let r=-100+2*x+3*y+.2*y*y+.1*x*y+.2*Math.sqrt(Math.abs(x));r+=(20*Math.sin(6*x*Math.PI)+20*Math.sin(2*x*Math.PI))*2/3;r+=(20*Math.sin(y*Math.PI)+40*Math.sin(y/3*Math.PI))*2/3;r+=(160*Math.sin(y/12*Math.PI)+320*Math.sin(y*Math.PI/30))*2/3;return r }
function transformLng(x: number, y: number) { let r=300+x+2*y+.1*x*x+.1*x*y+.1*Math.sqrt(Math.abs(x));r+=(20*Math.sin(6*x*Math.PI)+20*Math.sin(2*x*Math.PI))*2/3;r+=(20*Math.sin(x*Math.PI)+40*Math.sin(x/3*Math.PI))*2/3;r+=(150*Math.sin(x/12*Math.PI)+300*Math.sin(x/30*Math.PI))*2/3;return r }
export function gcjToWgs(lng: number, lat: number) { if(outOfChina(lng,lat))return{lng,lat};const a=6378245,ee=.00669342162296594323,dLat=transformLat(lng-105,lat-35),dLng=transformLng(lng-105,lat-35),rad=lat/180*Math.PI,magic=1-ee*Math.sin(rad)**2,sqrt=Math.sqrt(magic),mgLat=lat+(dLat*180)/((a*(1-ee))/(magic*sqrt)*Math.PI),mgLng=lng+(dLng*180)/(a/sqrt*Math.cos(rad)*Math.PI);return{lng:lng*2-mgLng,lat:lat*2-mgLat} }
function wgsToGcj(lng: number, lat: number) { if(outOfChina(lng,lat))return{lng,lat};const a=6378245,ee=.00669342162296594323,dLat=transformLat(lng-105,lat-35),dLng=transformLng(lng-105,lat-35),rad=lat/180*Math.PI,magic=1-ee*Math.sin(rad)**2,sqrt=Math.sqrt(magic);return{lng:lng+(dLng*180)/(a/sqrt*Math.cos(rad)*Math.PI),lat:lat+(dLat*180)/((a*(1-ee))/(magic*sqrt)*Math.PI)} }

export function loadAmap() {
  if ((window as any).AMap) return Promise.resolve((window as any).AMap)
  if (loader) return loader
  const config = window.LINGMOU_RUNTIME_CONFIG || {}
  if (!config.amapKey) return Promise.reject(new Error('未配置高德 Web Key'))
  const key = config.amapKey
  ;(window as any)._AMapSecurityConfig = { securityJsCode: config.amapSecurityJsCode }
  loader = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = `https://webapi.amap.com/maps?v=2.0&key=${encodeURIComponent(key)}&plugin=AMap.PlaceSearch,AMap.Geocoder`
    script.onload = () => resolve((window as any).AMap)
    script.onerror = () => reject(new Error('高德地点服务加载失败'))
    document.head.appendChild(script)
  })
  return loader
}

export async function searchAmap(keyword: string): Promise<AmapPlace[]> {
  const AMap = await loadAmap()
  return new Promise((resolve, reject) => {
    const service = new AMap.PlaceSearch({ city: '广州', citylimit: true, pageSize: 12, extensions: 'base' })
    service.search(keyword, (status: string, result: any) => status === 'complete' ? resolve(result.poiList?.pois || []) : reject(new Error('高德地点搜索失败')))
  })
}

export async function reverseAmap(lon: number, lat: number): Promise<string> {
  const AMap = await loadAmap()
  const point = wgsToGcj(lon, lat)
  return new Promise((resolve, reject) => {
    const geocoder = new AMap.Geocoder({ city: '广州', radius: 1000, extensions: 'base' })
    geocoder.getAddress([point.lng, point.lat], (status: string, result: any) => status === 'complete' && result.regeocode?.formattedAddress ? resolve(result.regeocode.formattedAddress) : reject(new Error('高德地址解析失败')))
  })
}
