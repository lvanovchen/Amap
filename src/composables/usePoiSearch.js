import { ref, shallowRef } from 'vue'
import { AMAP_SECURITY_JS_CODE } from '@/config/amap'

const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (char) => {
    return {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[char]
  })

const normalizePoi = (poi) => {
  if (!poi || !poi.location) return null
  const tel = Array.isArray(poi.tel) ? poi.tel.join(' / ') : poi.tel || ''
  return {
    id: poi.id,
    name: poi.name || '未命名地点',
    address: poi.address || '',
    type: poi.type || '',
    tel,
    distance: typeof poi.distance === 'number' ? poi.distance : 0,
    lng: poi.location.lng,
    lat: poi.location.lat
  }
}

const poiInfoHtml = (poi) => `
  <div class="poi-info">
    <strong>${escapeHtml(poi.name)}</strong>
    <p>${escapeHtml(poi.address || '暂无地址')}</p>
    <p class="poi-info-meta">${escapeHtml(poi.type || '暂无类型')}${poi.distance ? ` · ${poi.distance}m` : ''}</p>
    ${poi.tel ? `<p class="poi-info-meta">电话：${escapeHtml(poi.tel)}</p>` : ''}
  </div>
`

const poiMarkerHtml = (index) => `<div class="poi-marker">${index + 1}</div>`

const MOCK_POIS = [
  {
    id: 'mock-tiananmen',
    name: '天安门',
    address: '东城区东长安街',
    type: '风景名胜;人文景观',
    tel: '',
    distance: 0,
    lng: 116.397499,
    lat: 39.908722
  },
  {
    id: 'mock-palace',
    name: '故宫博物院',
    address: '东城区景山前街4号',
    type: '风景名胜;博物馆',
    tel: '',
    distance: 0,
    lng: 116.397155,
    lat: 39.916345
  },
  {
    id: 'mock-square',
    name: '天安门广场',
    address: '东城区东长安街',
    type: '风景名胜;广场',
    tel: '',
    distance: 0,
    lng: 116.391275,
    lat: 39.903179
  },
  {
    id: 'mock-park',
    name: '景山公园',
    address: '西城区景山西街44号',
    type: '风景名胜;公园',
    tel: '',
    distance: 0,
    lng: 116.396789,
    lat: 39.925204
  },
  {
    id: 'mock-museum',
    name: '中国国家博物馆',
    address: '东城区东长安街16号',
    type: '风景名胜;博物馆',
    tel: '',
    distance: 0,
    lng: 116.407314,
    lat: 39.904698
  },
  {
    id: 'mock-station',
    name: '北京站',
    address: '东城区毛家湾胡同甲13号',
    type: '交通设施服务;火车站',
    tel: '',
    distance: 0,
    lng: 116.427264,
    lat: 39.902896
  },
  {
    id: 'mock-hotel',
    name: '北京饭店',
    address: '东城区东长安街33号',
    type: '住宿服务;宾馆酒店',
    tel: '',
    distance: 0,
    lng: 116.405371,
    lat: 39.908598
  },
  {
    id: 'mock-hospital',
    name: '北京协和医院',
    address: '东城区帅府园1号',
    type: '医疗保健服务;综合医院',
    tel: '',
    distance: 0,
    lng: 116.417391,
    lat: 39.912431
  }
]

export function usePoiSearch() {
  const map = shallowRef(null)
  const AMap = shallowRef(null)
  const keyword = ref('天安门')
  const city = ref('全国')
  const results = shallowRef([])
  const suggestions = shallowRef([])
  const loading = ref(false)
  const error = ref('')
  const selected = ref(null)
  const visible = ref(false)
  const usingMock = ref(false)

  let placeSearch = null
  let autoComplete = null
  let infoWindow = null
  let markers = []

  const clearMarkers = () => {
    if (markers.length && map.value) {
      map.value.remove(markers)
    }
    markers = []
  }

  const renderMarkers = () => {
    clearMarkers()
    if (!visible.value || !map.value || !AMap.value) return
    markers = results.value.map((poi, index) => {
      const marker = new AMap.value.Marker({
        position: [poi.lng, poi.lat],
        content: poiMarkerHtml(index),
        offset: new AMap.value.Pixel(-12, -12),
        zIndex: 130
      })
      marker.on('click', () => selectPoi(poi))
      return marker
    })
    if (markers.length) {
      map.value.add(markers)
    }
  }

  const applyResult = (status, result) => {
    if (status === 'complete' && result?.poiList?.pois?.length) {
      results.value = result.poiList.pois.map(normalizePoi).filter(Boolean)
      usingMock.value = false
      error.value = ''
    } else {
      const info = result?.info || ''
      const infocode = result?.infocode || ''
      const securityIssue = info === 'INVALID_USER_SCODE' || (!info && !AMAP_SECURITY_JS_CODE)
      if (securityIssue) {
        results.value = MOCK_POIS.map((poi) => ({ ...poi }))
        usingMock.value = true
        error.value = '搜索服务需要安全密钥 securityJsCode，当前展示示例数据'
      } else {
        results.value = []
        usingMock.value = false
        if (status === 'no_data') {
          error.value = '没有找到相关地点'
        } else if (info) {
          error.value = `搜索失败：${info}${infocode ? `（${infocode}）` : ''}`
        } else {
          error.value = `搜索失败（${status}），请检查 Key、安全密钥或网络`
        }
      }
      console.warn('[AMap PlaceSearch]', status, result)
    }
    loading.value = false
    renderMarkers()
    return results.value
  }

  const search = (keywordValue) => {
    keyword.value = keywordValue
    suggestions.value = []
    if (!placeSearch) {
      return Promise.reject(new Error('地图尚未加载完成'))
    }
    loading.value = true
    error.value = ''
    return new Promise((resolve, reject) => {
      placeSearch.search(keywordValue, (status, result) => {
        const list = applyResult(status, result)
        if (list.length) {
          resolve(list)
        } else {
          reject(new Error(error.value || '未找到相关地点'))
        }
      })
    })
  }

  const searchAround = (lng, lat, keywordValue) => {
    keyword.value = keywordValue
    suggestions.value = []
    if (!placeSearch) {
      return Promise.reject(new Error('地图尚未加载完成'))
    }
    loading.value = true
    error.value = ''
    return new Promise((resolve, reject) => {
      placeSearch.searchNearBy(keywordValue, [lng, lat], 3000, (status, result) => {
        const list = applyResult(status, result)
        if (list.length) {
          resolve(list)
        } else {
          reject(new Error(error.value || '周边搜索失败'))
        }
      })
    })
  }

  const autoCompleteSearch = (keywordValue) => {
    keyword.value = keywordValue
    if (!autoComplete || keywordValue.trim().length < 2) {
      suggestions.value = []
      return
    }
    autoComplete.search(keywordValue, (status, result) => {
      if (status === 'complete' && result?.tips?.length) {
        suggestions.value = result.tips.filter((tip) => tip.name).slice(0, 8)
      } else {
        suggestions.value = []
      }
    })
  }

  const selectPoi = (poi) => {
    selected.value = poi
    if (!map.value) return
    map.value.setZoomAndCenter(Math.max(map.value.getZoom(), 15), [poi.lng, poi.lat], true)
    if (infoWindow) {
      infoWindow.setContent(poiInfoHtml(poi))
      infoWindow.open(map.value, [poi.lng, poi.lat])
    }
  }

  const clear = () => {
    clearMarkers()
    results.value = []
    suggestions.value = []
    selected.value = null
    error.value = ''
    usingMock.value = false
    if (infoWindow) infoWindow.close()
  }

  const setVisible = (value) => {
    visible.value = value
    if (value) {
      renderMarkers()
    } else {
      clearMarkers()
      if (infoWindow) infoWindow.close()
    }
  }

  const attach = (mapInstance, AMapInstance) => {
    map.value = mapInstance
    AMap.value = AMapInstance
    placeSearch = new AMapInstance.PlaceSearch({
      pageSize: 20,
      pageIndex: 1,
      extensions: 'all'
    })
    autoComplete = new AMapInstance.AutoComplete({ city: city.value })
    infoWindow = new AMapInstance.InfoWindow({
      offset: new AMapInstance.Pixel(0, -30),
      closeWhenClickMap: true,
      autoMove: true
    })
    if (visible.value) renderMarkers()
  }

  const detach = () => {
    clear()
    placeSearch = null
    autoComplete = null
    infoWindow = null
    map.value = null
    AMap.value = null
  }

  return {
    map,
    AMap,
    keyword,
    city,
    results,
    suggestions,
    loading,
    error,
    selected,
    visible,
    usingMock,
    attach,
    detach,
    search,
    searchAround,
    autoCompleteSearch,
    selectPoi,
    clear,
    setVisible
  }
}
