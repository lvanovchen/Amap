<script setup>
const props = defineProps({
  activeTab: {
    type: String,
    required: true
  },
  tabs: {
    type: Array,
    required: true
  }
})

const emit = defineEmits(['switch'])

const onKeydown = (event, index) => {
  const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End']
  if (!keys.includes(event.key)) return
  event.preventDefault()

  let next = index
  if (event.key === 'ArrowLeft') {
    next = (index - 1 + props.tabs.length) % props.tabs.length
  } else if (event.key === 'ArrowRight') {
    next = (index + 1) % props.tabs.length
  } else if (event.key === 'Home') {
    next = 0
  } else if (event.key === 'End') {
    next = props.tabs.length - 1
  }

  const nextKey = props.tabs[next].key
  emit('switch', nextKey)
  document.getElementById(`tab-${nextKey}`)?.focus()
}
</script>

<template>
  <header class="app-header">
    <div class="brand">
      <div class="brand-mark" aria-hidden="true">A</div>
      <div>
        <h1>高德地图 · 常用功能</h1>
        <p>绘制 / 聚合 / 搜索 / POI / 定位</p>
      </div>
    </div>

    <nav class="tabs" role="tablist" aria-label="功能切换">
      <button
        v-for="(tab, index) in tabs"
        :id="`tab-${tab.key}`"
        :key="tab.key"
        class="tab"
        :class="{ active: activeTab === tab.key }"
        role="tab"
        :aria-selected="activeTab === tab.key"
        :aria-controls="`panel-${tab.key}`"
        :tabindex="activeTab === tab.key ? 0 : -1"
        @click="emit('switch', tab.key)"
        @keydown="onKeydown($event, index)"
      >
        {{ tab.label }}
      </button>
    </nav>
  </header>
</template>

<style scoped>
.app-header {
  z-index: 10;
  display: flex;
  flex: 0 0 auto;
  flex-direction: column;
  gap: 12px;
  padding: 14px 16px 10px;
  border-bottom: 1px solid var(--border);
  background: var(--surface);
}

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
}

.brand-mark {
  display: grid;
  width: 36px;
  height: 36px;
  flex: 0 0 auto;
  place-items: center;
  border-radius: 10px;
  background: linear-gradient(135deg, var(--primary), var(--primary-strong));
  color: #ffffff;
  font-size: 16px;
  font-weight: 700;
  box-shadow: var(--shadow-sm);
}

.brand h1 {
  color: var(--text);
  font-size: 18px;
  font-weight: 700;
  line-height: 1.25;
}

.brand p {
  margin-top: 2px;
  color: var(--text-muted);
  font-size: 12px;
}

.tabs {
  display: flex;
  gap: 8px;
  padding: 4px;
  border-radius: 12px;
  background: var(--surface-muted);
}

.tab {
  min-height: 44px;
  flex: 1;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
  font-size: 14px;
  font-weight: 500;
  transition:
    background-color 180ms ease,
    color 180ms ease,
    box-shadow 180ms ease;
}

.tab:hover {
  background: rgba(255, 255, 255, 0.72);
  color: var(--text);
}

.tab.active {
  background: var(--primary);
  color: #ffffff;
  box-shadow: var(--shadow-sm);
}

@media (min-width: 1024px) {
  .app-header {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    padding: 14px 24px;
  }

  .tabs {
    width: 360px;
    flex: 0 0 360px;
  }
}
</style>
