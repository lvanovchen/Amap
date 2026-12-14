<script setup>
import { computed, inject, ref } from 'vue'
import {
  GEOLOCATION_KEY,
  POI_SEARCH_KEY,
  TOAST_KEY
} from '@/composables/injectionKeys'
import { AMAP_SECURITY_JS_CODE, saveSecurityCode } from '@/config/amap'

const poiSearch = inject(POI_SEARCH_KEY)
const geo = inject(GEOLOCATION_KEY)
const toast = inject(TOAST_KEY, () => {})

const {
  keyword,
  results,
  suggestions,
  loading: searchLoading,
  error,
  selected: selectedPoi,
  usingMock,
  search: runSearch,
  searchAround,
  autoCompleteSearch,
  selectPoi,
  clear: clearSearch
} = poiSearch

const { locating, location, locate } = geo

const securityConfigured = ref(!!AMAP_SECURITY_JS_CODE)
const securityInput = ref(AMAP_SECURITY_JS_CODE)
const showSecurityBox = computed(() => {
  return !securityConfigured.value || /SCODE|安全密钥|鉴权/.test(error.value)
})

const statusText = computed(() => {
  if (searchLoading.value) return '搜索中...'
  if (error.value) return error.value
  if (results.value.length) {
    return `共 ${results.value.length} 条结果${usingMock.value ? '（示例数据）' : ''}`
  }
  return '输入关键词开始搜索'
})

const saveSecurity = () => {
  const code = securityInput.value.trim()
  if (!code) {
    toast('请输入 securityJsCode')
    return
  }
  saveSecurityCode(code)
  window.location.reload()
}

const doSearch = () => {
  const value = keyword.value.trim()
  if (!value) {
    toast('请输入搜索关键词')
    return
  }
  runSearch(value).catch((e) => {
    toast(e.message)
  })
}

const doAround = async () => {
  try {
    let current = location.value
    if (!current) {
      current = await locate()
    }
    await searchAround(current.lng, current.lat, keyword.value.trim())
    toast('已按当前位置搜索周边')
  } catch (e) {
    toast(e.message)
  }
}

const handleSearchInput = (event) => {
  const value = event.target.value
  keyword.value = value
  autoCompleteSearch(value)
}

const applySuggestion = (tip) => {
  keyword.value = tip.name
  suggestions.value = []
  runSearch(tip.name).catch((e) => {
    toast(e.message)
  })
}
</script>

<template>
  <div class="panel-body search-panel">
    <div v-if="showSecurityBox" class="security-box">
      <p id="security-help">
        搜索和逆地理编码需要高德安全密钥 securityJsCode。请在高德控制台获取后填入，保存后会刷新页面。
      </p>
      <div class="search-box">
        <label class="sr-only" for="security-code">安全密钥 securityJsCode</label>
        <input
          id="security-code"
          v-model="securityInput"
          class="text-input"
          placeholder="粘贴 securityJsCode"
          autocomplete="off"
          spellcheck="false"
          aria-describedby="security-help"
        />
        <button type="button" class="chip primary" @click="saveSecurity">
          保存并刷新
        </button>
      </div>
    </div>

    <div class="search-box">
      <label class="sr-only" for="poi-keyword">搜索关键词</label>
      <input
        id="poi-keyword"
        class="text-input"
        type="search"
        :value="keyword"
        placeholder="搜索地点、公交、地铁"
        enterkeyhint="search"
        autocomplete="off"
        @input="handleSearchInput"
        @keyup.enter="doSearch"
      />
      <button
        type="button"
        class="chip primary"
        :disabled="searchLoading"
        @click="doSearch"
      >
        {{ searchLoading ? '搜索中...' : '搜索' }}
      </button>
      <button
        type="button"
        class="chip"
        :disabled="searchLoading || locating"
        @click="doAround"
      >
        {{ locating ? '定位中...' : '周边' }}
      </button>
    </div>

    <div v-if="suggestions.length" class="suggestions">
      <button
        v-for="tip in suggestions"
        :key="tip.id || tip.name"
        type="button"
        class="suggestion"
        @click="applySuggestion(tip)"
      >
        <span>{{ tip.name }}</span>
        <small>{{ tip.district }}</small>
      </button>
    </div>

    <div class="section-title">
      <span role="status" aria-live="polite">{{ statusText }}</span>
      <button type="button" class="chip" @click="clearSearch">清空</button>
    </div>

    <div class="list" aria-live="polite">
      <button
        v-for="(poi, index) in results"
        :key="poi.id"
        type="button"
        class="list-row"
        @click="selectPoi(poi)"
      >
        <span class="poi-index">{{ index + 1 }}</span>
        <span class="row-main">
          <strong>{{ poi.name }}</strong>
          <small>{{ poi.address || '暂无地址' }}</small>
          <small>{{ poi.type }}{{ poi.distance ? ` · ${poi.distance}m` : '' }}</small>
        </span>
      </button>

      <div v-if="!searchLoading && results.length === 0" class="empty">
        搜索或点击“周边”查看 POI
      </div>
    </div>

    <div v-if="selectedPoi" class="detail-card" aria-live="polite">
      <strong>{{ selectedPoi.name }}</strong>
      <span>{{ selectedPoi.address || '暂无地址' }}</span>
      <span>{{ selectedPoi.type || '暂无类型' }}</span>
      <span v-if="selectedPoi.tel">电话：{{ selectedPoi.tel }}</span>
    </div>
  </div>
</template>

<style scoped>
.search-panel {
  min-height: 100%;
}
</style>
