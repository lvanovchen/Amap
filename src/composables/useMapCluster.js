import { ref, shallowRef } from 'vue'
import { DEFAULT_CENTER, DETAIL_ZOOM } from '@/config/amap'

const MAX_RENDER_MARKERS = 1000
const DETAIL_MAX = 1500
const RAW_MAX = 3000
const LAT_SPAN = 0.25
const LNG_SPAN = 0.35
const PIPELINE_COLORS = [
  '#e53935',
  '#43a047',
  '#fb8c00',
  '#8e24aa',
  '#1e88e5',
  '#00acc1',
  '#d81b60',
  '#6d4c41'
]

export function useMapCluster() {
  const map = shallowRef(null)
  const AMap = shallowRef(null)
  const points = shallowRef([])
  const pipelines = shallowRef([])
  const clusterEnabled = ref(true)
  const pipelinesVisible = ref(true)
  const visible = ref(false)
  const total = ref(0)
  const rendered = ref(0)
  const scale = ref(12)
  const mode = ref('聚合')
  const selectedPoint = ref(null)

  let markers = []
  let pipelineObjects = []
  let infoWindow = null
  let rebuildTimer = null

  const clearMarkers = () => {
    if (markers.length && map.value) {
      map.value.remove(markers)
    }
    markers = []
    rendered.value = 0
  }

  const clearPipelines = () => {
    if (pipelineObjects.length && map.value) {
      map.value.remove(pipelineObjects)
    }
  }

  const generatePoints = (count) => {
    const list = new Array(count)
    for (let index = 0; index < count; index++) {
      let lat = DEFAULT_CENTER[1]
      let lng = DEFAULT_CENTER[0]
      if (index % 5 === 0) {
        lat = DEFAULT_CENTER[1] + (Math.random() - 0.5) * LAT_SPAN
        lng = DEFAULT_CENTER[0] + (Math.random() - 0.5) * LNG_SPAN
      } else {
        lat =
          DEFAULT_CENTER[1] +
          (Math.random() + Math.random() + Math.random() - 1.5) * 0.02
        lng =
          DEFAULT_CENTER[0] +
          (Math.random() + Math.random() + Math.random() - 1.5) * 0.025
      }
      list[index] = { lng, lat }
    }
    points.value = list
    total.value = count
  }

  const generatePipelines = () => {
    clearPipelines()
    pipelineObjects = []
    if (!map.value || !AMap.value) return
    const paths = []
    for (let index = 0; index < 8; index++) {
      const path = []
      let lat = DEFAULT_CENTER[1] - LAT_SPAN / 2 + LAT_SPAN * Math.random()
      let lng = DEFAULT_CENTER[0] - LNG_SPAN / 2 + LNG_SPAN * Math.random()
      for (let step = 0; step < 12; step++) {
        path.push([lng, lat])
        lat = Math.min(
          Math.max(lat + (Math.random() - 0.5) * 0.02, DEFAULT_CENTER[1] - LAT_SPAN / 2),
          DEFAULT_CENTER[1] + LAT_SPAN / 2
        )
        lng = Math.min(
          Math.max(lng + (Math.random() - 0.5) * 0.03, DEFAULT_CENTER[0] - LNG_SPAN / 2),
          DEFAULT_CENTER[0] + LNG_SPAN / 2
        )
      }
      paths.push(path)
      const line = new AMap.value.Polyline({
        path,
        strokeColor: PIPELINE_COLORS[index % PIPELINE_COLORS.length],
        strokeWeight: 4,
        isOutline: true,
        outlineColor: '#ffffff',
        borderWeight: 1,
        zIndex: 60
      })
      pipelineObjects.push(line)
    }
    pipelines.value = paths
    if (visible.value && pipelinesVisible.value) {
      map.value.add(pipelineObjects)
    }
  }

  const clusterPoints = (source, zoom) => {
    const tileDeg = 360 / Math.pow(2, zoom)
    let cellSize = tileDeg / 5
    let result = []
    let round = 0
    while (round < 16) {
      const grid = new Map()
      source.forEach((point) => {
        const key = `${Math.floor(point.lng / cellSize)}_${Math.floor(point.lat / cellSize)}`
        const acc = grid.get(key)
        if (acc) {
          acc.count += 1
          acc.lngSum += point.lng
          acc.latSum += point.lat
        } else {
          grid.set(key, { count: 1, lngSum: point.lng, latSum: point.lat })
        }
      })
      result = []
      grid.forEach((acc) => {
        result.push({
          lng: acc.lngSum / acc.count,
          lat: acc.latSum / acc.count,
          count: acc.count
        })
      })
      if (result.length <= MAX_RENDER_MARKERS) break
      cellSize *= 1.6
      round += 1
    }
    return result
  }

  const pointsInView = () => {
    if (!map.value) return []
    const bounds = map.value.getBounds()
    if (!bounds) return []
    const southwest = bounds.getSouthWest()
    const northeast = bounds.getNorthEast()
    const result = []
    for (let index = 0; index < points.value.length; index++) {
      const point = points.value[index]
      if (
        point.lng >= southwest.getLng() &&
        point.lng <= northeast.getLng() &&
        point.lat >= southwest.getLat() &&
        point.lat <= northeast.getLat()
      ) {
        result.push(point)
        if (result.length >= DETAIL_MAX) break
      }
    }
    return result
  }

  const openPointInfo = (point) => {
    if (!map.value || !AMap.value) return
    selectedPoint.value = point
    if (!infoWindow) {
      infoWindow = new AMap.value.InfoWindow({
        offset: new AMap.value.Pixel(0, -10),
        closeWhenClickMap: true,
        autoMove: true
      })
    }
    infoWindow.setContent(
      `<div class="cluster-info"><strong>详细点</strong><span>${point.lng.toFixed(5)}, ${point.lat.toFixed(5)}</span></div>`
    )
    infoWindow.open(map.value, [point.lng, point.lat])
  }

  const buildDetailMarkers = (list) => {
    return list.map((point) => {
      const marker = new AMap.value.Marker({
        position: [point.lng, point.lat],
        content: '<div class="detail-dot"></div>',
        offset: new AMap.value.Pixel(-5, -5),
        zIndex: 90
      })
      marker.on('click', () => openPointInfo(point))
      return marker
    })
  }

  const buildClusterMarkers = (cells) => {
    return cells.map((cell) => {
      const size = cell.count > 100 ? 44 : cell.count > 10 ? 38 : 32
      const marker = new AMap.value.Marker({
        position: [cell.lng, cell.lat],
        content: `<div class="cluster-marker" style="width:${size}px;height:${size}px;">${cell.count}</div>`,
        offset: new AMap.value.Pixel(-size / 2, -size / 2),
        zIndex: 100
      })
      marker.on('click', () => {
        const next = Math.min(map.value.getZoom() + 2, 20)
        map.value.setZoomAndCenter(next, [cell.lng, cell.lat])
      })
      return marker
    })
  }

  const rebuild = () => {
    if (!map.value || !AMap.value || !visible.value) return
    const zoom = map.value.getZoom()
    scale.value = zoom.toFixed(1)
    if (infoWindow) infoWindow.close()
    clearMarkers()

    if (!clusterEnabled.value) {
      mode.value = '原始点'
      const limited = points.value.length > RAW_MAX ? points.value.slice(0, RAW_MAX) : points.value
      markers = buildDetailMarkers(limited)
      if (markers.length) map.value.add(markers)
      rendered.value = markers.length
      return
    }

    if (zoom >= DETAIL_ZOOM) {
      mode.value = '详细点'
      markers = buildDetailMarkers(pointsInView())
      if (markers.length) map.value.add(markers)
      rendered.value = markers.length
      return
    }

    mode.value = '聚合'
    const cells = clusterPoints(points.value, zoom)
    markers = buildClusterMarkers(cells)
    if (markers.length) map.value.add(markers)
    rendered.value = markers.length
  }

  const scheduleRebuild = () => {
    if (rebuildTimer) clearTimeout(rebuildTimer)
    rebuildTimer = setTimeout(() => {
      rebuildTimer = null
      rebuild()
    }, 200)
  }

  const generate = (count = 10000) => {
    generatePoints(count)
    if (map.value) {
      map.value.setZoomAndCenter(12, DEFAULT_CENTER, true)
    }
    generatePipelines()
    if (visible.value) rebuild()
  }

  const toggleCluster = () => {
    clusterEnabled.value = !clusterEnabled.value
    rebuild()
  }

  const togglePipelines = () => {
    pipelinesVisible.value = !pipelinesVisible.value
    if (!map.value || !pipelineObjects.length) return
    if (pipelinesVisible.value && visible.value) {
      map.value.add(pipelineObjects)
    } else {
      map.value.remove(pipelineObjects)
    }
  }

  const zoomBy = (delta) => {
    if (!map.value) return
    const next = Math.min(Math.max(map.value.getZoom() + delta, 3), 20)
    map.value.setZoom(next)
  }

  const setVisible = (value) => {
    visible.value = value
    if (!map.value) return
    if (value) {
      if (pipelinesVisible.value && pipelineObjects.length) {
        map.value.add(pipelineObjects)
      }
      rebuild()
    } else {
      clearMarkers()
      clearPipelines()
      if (infoWindow) infoWindow.close()
    }
  }

  const attach = (mapInstance, AMapInstance) => {
    map.value = mapInstance
    AMap.value = AMapInstance
    mapInstance.on('zoomend', scheduleRebuild)
    mapInstance.on('moveend', scheduleRebuild)
  }

  const detach = () => {
    if (rebuildTimer) clearTimeout(rebuildTimer)
    rebuildTimer = null
    if (map.value) {
      map.value.off('zoomend', scheduleRebuild)
      map.value.off('moveend', scheduleRebuild)
    }
    clearMarkers()
    clearPipelines()
    pipelineObjects = []
    if (infoWindow) {
      infoWindow.close()
      infoWindow = null
    }
    points.value = []
    pipelines.value = []
    map.value = null
    AMap.value = null
    total.value = 0
    rendered.value = 0
    selectedPoint.value = null
  }

  return {
    map,
    AMap,
    points,
    pipelines,
    clusterEnabled,
    pipelinesVisible,
    visible,
    total,
    rendered,
    scale,
    mode,
    selectedPoint,
    attach,
    detach,
    generate,
    rebuild,
    toggleCluster,
    togglePipelines,
    zoomBy,
    setVisible
  }
}
