import { ref, shallowRef } from 'vue'
import AMapLoader from '@amap/amap-jsapi-loader'
import {
  AMAP_KEY,
  AMAP_SECURITY_JS_CODE,
  DEFAULT_CENTER,
  DEFAULT_ZOOM
} from '@/config/amap'

const PLUGINS = [
  'AMap.Scale',
  'AMap.ToolBar',
  'AMap.Geolocation',
  'AMap.Geocoder',
  'AMap.PlaceSearch',
  'AMap.AutoComplete',
  'AMap.PolyEditor',
  'AMap.CircleEditor'
]

export function useAmap() {
  const map = shallowRef(null)
  const AMap = shallowRef(null)
  const ready = ref(false)
  const error = ref('')

  let instance = null
  let a11yTimer1 = null
  let a11yTimer2 = null

  const ensureMapAccessibility = (containerId) => {
    if (typeof document === 'undefined') return
    const container = document.getElementById(containerId)
    const iframe = container?.querySelector('iframe')
    if (iframe && !iframe.getAttribute('title')) {
      iframe.setAttribute('title', '高德地图')
    }
    const logo =
      container?.querySelector('img') ||
      document.querySelector('img[src*="amap.com/theme"]')
    if (logo && !logo.getAttribute('alt')) {
      logo.setAttribute('alt', '高德地图')
    }
  }

  const init = async (containerId = 'container') => {
    error.value = ''
    try {
      if (AMAP_SECURITY_JS_CODE) {
        window._AMapSecurityConfig = {
          securityJsCode: AMAP_SECURITY_JS_CODE
        }
      } else {
        console.warn(
          '[AMap] 未配置 securityJsCode。生产环境请通过 VITE_AMAP_SECURITY_JS_CODE 或代理服务配置安全密钥。'
        )
      }

      const amap = await AMapLoader.load({
        key: AMAP_KEY,
        version: '2.0',
        plugins: PLUGINS
      })

      // 埋点：标识 API 调用来源，必须在创建地图实例前设置。
      amap.getConfig().appname = 'amap-jsapi-skill'

      instance = new amap.Map(containerId, {
        viewMode: '3D',
        zoom: DEFAULT_ZOOM,
        center: DEFAULT_CENTER,
        resizeEnable: true
      })

      instance.addControl(new amap.Scale())
      instance.addControl(new amap.ToolBar({ position: 'RB' }))

      const ensure = () => ensureMapAccessibility(containerId)
      a11yTimer1 = setTimeout(ensure, 500)
      a11yTimer2 = setTimeout(ensure, 1500)
      instance.on('complete', ensure)

      AMap.value = amap
      map.value = instance
      ready.value = true
      return { map: instance, AMap: amap }
    } catch (e) {
      error.value = e?.message || '地图加载失败'
      ready.value = false
      throw e
    }
  }

  const destroy = () => {
    if (a11yTimer1) clearTimeout(a11yTimer1)
    if (a11yTimer2) clearTimeout(a11yTimer2)
    a11yTimer1 = null
    a11yTimer2 = null
    if (instance) {
      instance.destroy()
      instance = null
    }
    map.value = null
    AMap.value = null
    ready.value = false
  }

  return { map, AMap, ready, error, init, destroy }
}
