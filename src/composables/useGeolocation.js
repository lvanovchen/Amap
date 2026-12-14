import { ref, shallowRef } from 'vue'

export function useGeolocation() {
  const map = shallowRef(null)
  const AMap = shallowRef(null)
  const locating = ref(false)
  const location = shallowRef(null)
  const error = ref('')

  let geolocation = null
  let geocoder = null
  let marker = null

  const updateMarker = (lng, lat) => {
    if (!map.value || !AMap.value) return
    if (!marker) {
      marker = new AMap.value.Marker({
        position: [lng, lat],
        content: '<div class="location-dot"></div>',
        offset: new AMap.value.Pixel(-8, -8),
        zIndex: 200
      })
      map.value.add(marker)
    } else {
      marker.setPosition([lng, lat])
    }
  }

  const locate = () => {
    if (!geolocation || !map.value) {
      return Promise.reject(new Error('地图尚未加载完成'))
    }
    if (locating.value) {
      return Promise.reject(new Error('正在定位中，请稍候'))
    }
    locating.value = true
    error.value = ''
    return new Promise((resolve, reject) => {
      geolocation.getCurrentPosition((status, result) => {
        locating.value = false
        if (status === 'complete' && result.position) {
          const lng = result.position.getLng()
          const lat = result.position.getLat()
          const address = result.formattedAddress || ''
          const current = { lng, lat, address }
          location.value = current
          updateMarker(lng, lat)
          map.value.setZoomAndCenter(16, [lng, lat])

          if (!address && geocoder) {
            geocoder.getAddress([lng, lat], (geoStatus, geoResult) => {
              if (geoStatus === 'complete' && geoResult.regeocode) {
                location.value = {
                  lng,
                  lat,
                  address: geoResult.regeocode.formattedAddress
                }
              }
            })
          }
          resolve(current)
        } else {
          const message = result?.message || '定位失败，请检查浏览器定位权限'
          error.value = message
          reject(new Error(message))
        }
      })
    })
  }

  const attach = (mapInstance, AMapInstance) => {
    map.value = mapInstance
    AMap.value = AMapInstance
    geolocation = new AMapInstance.Geolocation({
      enableHighAccuracy: true,
      timeout: 10000,
      zoomToAccuracy: true,
      showButton: false,
      showMarker: false,
      showCircle: false,
      panToLocation: false,
      needAddress: true,
      extensions: 'all'
    })
    geocoder = new AMapInstance.Geocoder({ city: '全国' })
  }

  const detach = () => {
    if (marker && map.value) {
      map.value.remove(marker)
    }
    marker = null
    geolocation = null
    geocoder = null
    map.value = null
    AMap.value = null
    location.value = null
    locating.value = false
    error.value = ''
  }

  return {
    map,
    AMap,
    locating,
    location,
    error,
    attach,
    detach,
    locate
  }
}
