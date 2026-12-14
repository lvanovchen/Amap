import { computed, ref, shallowRef } from 'vue'

const PALETTE = [
  '#1e88e5',
  '#e53935',
  '#43a047',
  '#fb8c00',
  '#8e24aa',
  '#00acc1',
  '#d81b60',
  '#6d4c41'
]

const TYPE_LABEL = {
  marker: '点',
  polyline: '线',
  polygon: '面',
  circle: '圆'
}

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

const pinHtml = (color, name) => `
  <div class="amap-pin" style="--pin-color:${color}">
    <span class="amap-pin-label">${escapeHtml(name)}</span>
    <i class="amap-pin-dot"></i>
  </div>
`

const draftDotHtml = (index) => `<div class="draft-dot">${index + 1}</div>`

const distanceMeters = (a, b) => {
  const earthRadius = 6371000
  const rad = Math.PI / 180
  const lat1 = a[1] * rad
  const lat2 = b[1] * rad
  const deltaLat = (b[1] - a[1]) * rad
  const deltaLng = (b[0] - a[0]) * rad
  const h =
    Math.sin(deltaLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(deltaLng / 2) ** 2
  return 2 * earthRadius * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h))
}

export function useMapOverlays() {
  const map = shallowRef(null)
  const AMap = shallowRef(null)
  const overlays = shallowRef([])
  const selectedId = ref(null)
  const drawMode = ref('marker')
  const draftPoints = ref([])
  const circleCenter = ref(null)
  const editMode = ref('')
  const editName = ref('')
  const enabled = ref(true)

  let nextId = 1
  let editor = null
  let draftMarkers = []
  let draftShape = null

  const selected = computed(() => {
    if (selectedId.value == null) return null
    return overlays.value.find((record) => record.id === selectedId.value) || null
  })

  const hint = computed(() => {
    if (editMode.value === 'move') return '点击地图移动选中点位'
    if (editMode.value === 'append') return '点击地图追加顶点'
    if (drawMode.value === 'marker') return '点击地图添加点标记，拖动标记可移动'
    if (drawMode.value === 'polyline') return '依次点击地图添加折线顶点，点击“完成”保存'
    if (drawMode.value === 'polygon') return '依次点击地图添加多边形顶点，点击“完成”保存'
    if (drawMode.value === 'circle') {
      return circleCenter.value == null ? '点击地图设置圆心' : '再点一次确定半径'
    }
    if (drawMode.value === 'select') return '编辑中：拖动顶点，或点击“点/线/面/圆”继续绘制'
    return ''
  })

  const typeLabel = (type) => TYPE_LABEL[type] || type

  const metaOf = (record) => {
    if (record.type === 'circle') return `${record.radius} 米 · 圆`
    return `${record.points.length} 个顶点 · ${typeLabel(record.type)}`
  }

  const updateRecord = (id, patch) => {
    overlays.value = overlays.value.map((record) =>
      record.id === id ? { ...record, ...patch } : record
    )
  }

  const closeEditor = () => {
    if (editor) {
      editor.close()
      editor = null
    }
  }

  const clearDraft = () => {
    if (!map.value) return
    if (draftMarkers.length) {
      map.value.remove(draftMarkers)
      draftMarkers = []
    }
    if (draftShape) {
      map.value.remove(draftShape)
      draftShape = null
    }
    draftPoints.value = []
    circleCenter.value = null
    editMode.value = ''
  }

  const renderDraft = () => {
    if (!map.value || !AMap.value) return
    if (draftMarkers.length) {
      map.value.remove(draftMarkers)
      draftMarkers = []
    }
    if (draftShape) {
      map.value.remove(draftShape)
      draftShape = null
    }

    draftMarkers = draftPoints.value.map((position, index) => {
      return new AMap.value.Marker({
        position,
        content: draftDotHtml(index),
        offset: new AMap.value.Pixel(-9, -9),
        zIndex: 150,
        bubble: true
      })
    })
    if (draftMarkers.length) {
      map.value.add(draftMarkers)
    }

    if (drawMode.value === 'polyline' && draftPoints.value.length >= 2) {
      draftShape = new AMap.value.Polyline({
        path: draftPoints.value,
        strokeColor: '#1e88e5',
        strokeWeight: 4,
        strokeStyle: 'dashed',
        zIndex: 140,
        bubble: true
      })
      map.value.add(draftShape)
    }

    if (drawMode.value === 'polygon') {
      if (draftPoints.value.length >= 3) {
        draftShape = new AMap.value.Polygon({
          path: draftPoints.value,
          fillColor: '#1e88e5',
          fillOpacity: 0.18,
          strokeColor: '#1e88e5',
          strokeWeight: 2,
          zIndex: 140,
          bubble: true
        })
        map.value.add(draftShape)
      } else if (draftPoints.value.length >= 2) {
        draftShape = new AMap.value.Polyline({
          path: draftPoints.value,
          strokeColor: '#1e88e5',
          strokeWeight: 3,
          strokeStyle: 'dashed',
          zIndex: 140,
          bubble: true
        })
        map.value.add(draftShape)
      }
    }

    if (drawMode.value === 'circle' && circleCenter.value) {
      draftShape = new AMap.value.Circle({
        center: circleCenter.value,
        radius: 500,
        fillColor: '#1e88e5',
        fillOpacity: 0.15,
        strokeColor: '#1e88e5',
        strokeWeight: 2,
        zIndex: 140,
        bubble: true
      })
      map.value.add(draftShape)
    }
  }

  const centerOnRecord = (record) => {
    if (!map.value) return
    if (record.type === 'marker') {
      map.value.setCenter(record.object.getPosition())
      if (map.value.getZoom() < 14) map.value.setZoom(15)
      return
    }
    if (record.type === 'circle') {
      map.value.setCenter(record.object.getCenter())
      if (map.value.getZoom() < 14) map.value.setZoom(15)
      return
    }
    map.value.setFitView([record.object], false, [80, 80, 80, 80])
  }

  const handleOverlayClick = (id) => {
    if (!enabled.value || drawMode.value !== 'select') return
    selectOverlay(id)
  }

  const selectOverlay = (id) => {
    if (!map.value || !AMap.value) return
    closeEditor()
    selectedId.value = id
    drawMode.value = 'select'
    const record = overlays.value.find((item) => item.id === id)
    if (!record) return
    editName.value = record.name

    if (record.type === 'polyline' || record.type === 'polygon') {
      editor = new AMap.value.PolyEditor(map.value, record.object)
      editor.on('end', () => syncFromObject(record))
      editor.open()
    } else if (record.type === 'circle') {
      editor = new AMap.value.CircleEditor(map.value, record.object)
      editor.on('end', () => syncFromObject(record))
      editor.open()
    }

    centerOnRecord(record)
  }

  const syncFromObject = (record) => {
    if (record.type === 'marker') {
      const position = record.object.getPosition()
      updateRecord(record.id, { points: [[position.getLng(), position.getLat()]] })
      return
    }
    if (record.type === 'circle') {
      const center = record.object.getCenter()
      const radius = Math.round(record.object.getRadius())
      updateRecord(record.id, {
        center: [center.getLng(), center.getLat()],
        points: [[center.getLng(), center.getLat()]],
        radius
      })
      return
    }
    const path = record.object.getPath().map((point) => [point.getLng(), point.getLat()])
    updateRecord(record.id, { points: path })
  }

  const addMarker = (point) => {
    if (!map.value || !AMap.value) return null
    const id = nextId++
    const color = PALETTE[(id - 1) % PALETTE.length]
    const name = `点 ${id}`
    const marker = new AMap.value.Marker({
      position: point,
      draggable: true,
      cursor: 'move',
      content: pinHtml(color, name),
      offset: new AMap.value.Pixel(-10, -10),
      zIndex: 120,
      bubble: true,
      extData: { id }
    })
    marker.on('click', () => handleOverlayClick(id))
    marker.on('dragend', (event) => {
      const position = event.lnglat
      updateRecord(id, { points: [[position.getLng(), position.getLat()]] })
    })
    map.value.add(marker)
    const record = { id, type: 'marker', name, color, points: [point], object: marker }
    overlays.value = [...overlays.value, record]
    selectedId.value = id
    editName.value = name
    return record
  }

  const addPolyline = (path) => {
    if (!map.value || !AMap.value) return null
    const id = nextId++
    const color = PALETTE[(id - 1) % PALETTE.length]
    const name = `折线 ${id}`
    const line = new AMap.value.Polyline({
      path,
      strokeColor: color,
      strokeWeight: 6,
      isOutline: true,
      outlineColor: '#ffffff',
      borderWeight: 1,
      zIndex: 110,
      bubble: true,
      extData: { id }
    })
    line.on('click', () => handleOverlayClick(id))
    map.value.add(line)
    const record = { id, type: 'polyline', name, color, points: [...path], object: line }
    overlays.value = [...overlays.value, record]
    selectOverlay(id)
    return record
  }

  const addPolygon = (path) => {
    if (!map.value || !AMap.value) return null
    const id = nextId++
    const color = PALETTE[(id - 1) % PALETTE.length]
    const name = `多边形 ${id}`
    const polygon = new AMap.value.Polygon({
      path,
      fillColor: color,
      fillOpacity: 0.25,
      strokeColor: color,
      strokeWeight: 2,
      zIndex: 105,
      bubble: true,
      extData: { id }
    })
    polygon.on('click', () => handleOverlayClick(id))
    map.value.add(polygon)
    const record = { id, type: 'polygon', name, color, points: [...path], object: polygon }
    overlays.value = [...overlays.value, record]
    selectOverlay(id)
    return record
  }

  const addCircle = (center, radius) => {
    if (!map.value || !AMap.value) return null
    const id = nextId++
    const color = PALETTE[(id - 1) % PALETTE.length]
    const name = `圆 ${id}`
    const circle = new AMap.value.Circle({
      center,
      radius,
      fillColor: color,
      fillOpacity: 0.2,
      strokeColor: color,
      strokeWeight: 2,
      zIndex: 105,
      bubble: true,
      extData: { id }
    })
    circle.on('click', () => handleOverlayClick(id))
    map.value.add(circle)
    const record = {
      id,
      type: 'circle',
      name,
      color,
      center,
      radius,
      points: [center],
      object: circle
    }
    overlays.value = [...overlays.value, record]
    selectOverlay(id)
    return record
  }

  const deleteOverlay = (id) => {
    const record = overlays.value.find((item) => item.id === id)
    if (selectedId.value === id) {
      closeEditor()
      selectedId.value = null
      editName.value = ''
    }
    if (record && map.value) {
      map.value.remove(record.object)
    }
    overlays.value = overlays.value.filter((item) => item.id !== id)
  }

  const renameOverlay = (id, name) => {
    const record = overlays.value.find((item) => item.id === id)
    if (!record || !name) return
    if (record.type === 'marker') {
      record.object.setContent(pinHtml(record.color, name))
    }
    updateRecord(id, { name })
    editName.value = name
  }

  const setOverlayColor = (id, color) => {
    const record = overlays.value.find((item) => item.id === id)
    if (!record) return
    if (record.type === 'marker') {
      record.object.setContent(pinHtml(color, record.name))
    } else if (record.type === 'polyline') {
      record.object.setOptions({ strokeColor: color })
    } else {
      record.object.setOptions({ fillColor: color, strokeColor: color })
    }
    updateRecord(id, { color })
  }

  const saveName = () => {
    if (!selected.value) return
    const name = editName.value.trim()
    if (!name) return
    renameOverlay(selected.value.id, name)
  }

  const startMove = () => {
    const record = selected.value
    if (!record) return
    if (record.type !== 'marker' && record.type !== 'circle') return
    editMode.value = 'move'
  }

  const startAppend = () => {
    const record = selected.value
    if (!record) return
    if (record.type !== 'polyline' && record.type !== 'polygon') return
    editMode.value = 'append'
  }

  const removeLastPoint = (id) => {
    const record = overlays.value.find((item) => item.id === id)
    if (!record || (record.type !== 'polyline' && record.type !== 'polygon')) return
    const path = record.points.slice(0, -1)
    const min = record.type === 'polygon' ? 3 : 2
    if (path.length < min) {
      deleteOverlay(id)
      return
    }
    record.object.setPath(path)
    updateRecord(id, { points: path })
  }

  const changeRadius = (id) => {
    const record = overlays.value.find((item) => item.id === id)
    if (!record || record.type !== 'circle') return
    const next = record.radius >= 5000 ? 200 : record.radius + 500
    record.object.setRadius(next)
    updateRecord(id, { radius: next })
  }

  const finishDraft = () => {
    if (drawMode.value === 'polyline') {
      if (draftPoints.value.length < 2) return false
      addPolyline(draftPoints.value)
      clearDraft()
      return true
    }
    if (drawMode.value === 'polygon') {
      if (draftPoints.value.length < 3) return false
      addPolygon(draftPoints.value)
      clearDraft()
      return true
    }
    return false
  }

  const undoDraft = () => {
    if (draftPoints.value.length) {
      draftPoints.value = draftPoints.value.slice(0, -1)
      renderDraft()
      return
    }
    if (circleCenter.value) {
      circleCenter.value = null
      renderDraft()
      return
    }
    editMode.value = ''
  }

  const setEnabled = (value) => {
    enabled.value = value
    if (!value) {
      closeEditor()
      selectedId.value = null
      editName.value = ''
      clearDraft()
    } else if (drawMode.value === 'select') {
      drawMode.value = 'marker'
    }
  }

  const setDrawMode = (mode) => {
    closeEditor()
    selectedId.value = null
    editName.value = ''
    drawMode.value = mode
    editMode.value = ''
    clearDraft()
  }

  const clearAll = () => {
    closeEditor()
    if (map.value) {
      overlays.value.forEach((record) => map.value.remove(record.object))
    }
    overlays.value = []
    selectedId.value = null
    editName.value = ''
    nextId = 1
    drawMode.value = 'marker'
    clearDraft()
  }

  let lastClickTime = 0
  let lastClickPoint = null

  const handleMapClick = (event) => {
    if (!enabled.value || !map.value || !AMap.value) return
    const point = [event.lnglat.getLng(), event.lnglat.getLat()]
    const now = Date.now()
    if (
      lastClickPoint &&
      now - lastClickTime < 300 &&
      Math.abs(point[0] - lastClickPoint[0]) < 1e-5 &&
      Math.abs(point[1] - lastClickPoint[1]) < 1e-5
    ) {
      return
    }
    lastClickTime = now
    lastClickPoint = point

    if (editMode.value === 'move') {
      const record = selected.value
      if (!record) {
        editMode.value = ''
        return
      }
      if (record.type === 'marker') {
        record.object.setPosition(point)
        updateRecord(record.id, { points: [point] })
      } else if (record.type === 'circle') {
        record.object.setCenter(point)
        updateRecord(record.id, { center: point, points: [point] })
      }
      editMode.value = ''
      return
    }

    if (editMode.value === 'append') {
      const record = selected.value
      if (!record) {
        editMode.value = ''
        return
      }
      if (record.type === 'polyline' || record.type === 'polygon') {
        const path = record.points.concat([point])
        record.object.setPath(path)
        updateRecord(record.id, { points: path })
      }
      editMode.value = ''
      return
    }

    if (drawMode.value === 'marker') {
      addMarker(point)
      return
    }

    if (drawMode.value === 'polyline' || drawMode.value === 'polygon') {
      draftPoints.value = [...draftPoints.value, point]
      renderDraft()
      return
    }

    if (drawMode.value === 'circle') {
      if (!circleCenter.value) {
        circleCenter.value = point
        renderDraft()
        return
      }
      const center = circleCenter.value
      const radius = Math.max(50, Math.min(50000, Math.round(distanceMeters(center, point))))
      addCircle(center, radius)
      clearDraft()
    }
  }

  const attach = (mapInstance, AMapInstance) => {
    map.value = mapInstance
    AMap.value = AMapInstance
    mapInstance.on('click', handleMapClick)
  }

  const detach = () => {
    closeEditor()
    clearDraft()
    if (map.value) {
      map.value.off('click', handleMapClick)
      overlays.value.forEach((record) => map.value.remove(record.object))
    }
    overlays.value = []
    selectedId.value = null
    editName.value = ''
    nextId = 1
    map.value = null
    AMap.value = null
  }

  return {
    map,
    AMap,
    overlays,
    selected,
    selectedId,
    drawMode,
    draftPoints,
    circleCenter,
    editMode,
    editName,
    enabled,
    hint,
    palette: PALETTE,
    typeLabel,
    metaOf,
    attach,
    detach,
    setEnabled,
    setDrawMode,
    addMarker,
    addPolyline,
    addPolygon,
    addCircle,
    finishDraft,
    undoDraft,
    clearDraft,
    clearAll,
    selectOverlay,
    deleteOverlay,
    renameOverlay,
    setOverlayColor,
    saveName,
    startMove,
    startAppend,
    removeLastPoint,
    changeRadius
  }
}
