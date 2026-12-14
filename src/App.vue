<script setup>
import { computed, onBeforeUnmount, provide, ref } from 'vue'
import AppHeader from './components/AppHeader.vue'
import MapStage from './components/MapStage.vue'
import DrawPanel from './components/DrawPanel.vue'
import ClusterPanel from './components/ClusterPanel.vue'
import SearchPanel from './components/SearchPanel.vue'
import { useMapOverlays } from '@/composables/useMapOverlays'
import { useMapCluster } from '@/composables/useMapCluster'
import { usePoiSearch } from '@/composables/usePoiSearch'
import { useGeolocation } from '@/composables/useGeolocation'
import {
  CLUSTER_KEY,
  DRAW_KEY,
  GEOLOCATION_KEY,
  POI_SEARCH_KEY,
  TOAST_KEY
} from '@/composables/injectionKeys'

const activeTab = ref('draw')
const mapError = ref('')
const toast = ref('')
let toastTimer = null

const tabs = [
  { key: 'draw', label: '绘制' },
  { key: 'cluster', label: '聚合' },
  { key: 'search', label: '搜索' }
]

const draw = useMapOverlays()
const cluster = useMapCluster()
const poiSearch = usePoiSearch()
const geo = useGeolocation()
const { locating } = geo

provide(DRAW_KEY, draw)
provide(CLUSTER_KEY, cluster)
provide(POI_SEARCH_KEY, poiSearch)
provide(GEOLOCATION_KEY, geo)

const showToast = (message) => {
  if (!message) return
  toast.value = message
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    toast.value = ''
  }, 2400)
}

provide(TOAST_KEY, showToast)

const mapHint = computed(() => {
  if (activeTab.value === 'draw') return draw.hint.value
  if (activeTab.value === 'cluster') return '缩放地图查看聚合与详细点'
  return '搜索地点，或点击“周边”查看附近 POI'
})

const switchTab = (tab) => {
  activeTab.value = tab
  draw.setEnabled(tab === 'draw')

  if (tab === 'draw') {
    cluster.setVisible(false)
    poiSearch.setVisible(false)
    return
  }

  if (tab === 'cluster') {
    poiSearch.setVisible(false)
    cluster.setVisible(true)
    if (cluster.total.value === 0 || cluster.pipelines.value.length === 0) {
      cluster.generate(cluster.total.value || 10000)
    }
    return
  }

  cluster.setVisible(false)
  poiSearch.setVisible(true)
  if (poiSearch.results.value.length === 0) {
    poiSearch
      .search(poiSearch.keyword.value || '天安门')
      .catch((e) => {
        poiSearch.error.value = e.message
      })
  }
}

const onMapReady = ({ map, AMap }) => {
  mapError.value = ''
  draw.attach(map, AMap)
  cluster.attach(map, AMap)
  poiSearch.attach(map, AMap)
  geo.attach(map, AMap)
  switchTab(activeTab.value)
}

const onMapError = (message) => {
  mapError.value = message
}

const handleLocate = async () => {
  try {
    const current = await geo.locate()
    showToast(current.address || '定位成功')
  } catch (e) {
    showToast(e.message)
  }
}

onBeforeUnmount(() => {
  if (toastTimer) clearTimeout(toastTimer)
  draw.detach()
  cluster.detach()
  poiSearch.detach()
  geo.detach()
})
</script>

<template>
  <div class="app">
    <AppHeader
      :active-tab="activeTab"
      :tabs="tabs"
      @switch="switchTab"
    />

    <div class="app-main">
      <MapStage
        :map-error="mapError"
        :toast="toast"
        :locating="locating"
        :hint="mapHint"
        @ready="onMapReady"
        @error="onMapError"
        @locate="handleLocate"
      />

      <section class="panel" role="region" aria-label="功能面板">
        <DrawPanel
          v-show="activeTab === 'draw'"
          id="panel-draw"
          role="tabpanel"
          aria-labelledby="tab-draw"
        />
        <ClusterPanel
          v-show="activeTab === 'cluster'"
          id="panel-cluster"
          role="tabpanel"
          aria-labelledby="tab-cluster"
        />
        <SearchPanel
          v-show="activeTab === 'search'"
          id="panel-search"
          role="tabpanel"
          aria-labelledby="tab-search"
        />
      </section>
    </div>
  </div>
</template>
