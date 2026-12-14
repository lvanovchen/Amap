<script setup>
import { inject, nextTick, ref } from 'vue'
import { CLUSTER_KEY, TOAST_KEY } from '@/composables/injectionKeys'

const cluster = inject(CLUSTER_KEY)
const toast = inject(TOAST_KEY, () => {})

const {
  clusterEnabled,
  pipelinesVisible,
  total,
  rendered,
  scale,
  mode,
  selectedPoint,
  generate: generateClusterData,
  toggleCluster,
  togglePipelines,
  zoomBy
} = cluster

const generating = ref(false)

const generate = async (count) => {
  if (generating.value) return
  generating.value = true
  await nextTick()
  setTimeout(() => {
    generateClusterData(count)
    generating.value = false
    toast(`已生成 ${count} 个点`)
  }, 0)
}
</script>

<template>
  <div class="panel-body cluster-panel">
    <div class="stat-grid">
      <div class="stat">
        <span>总点数</span>
        <strong>{{ total }}</strong>
      </div>
      <div class="stat">
        <span>渲染 marker</span>
        <strong>{{ rendered }}</strong>
      </div>
      <div class="stat">
        <span>缩放级别</span>
        <strong>{{ scale }}</strong>
      </div>
      <div class="stat">
        <span>模式</span>
        <strong>{{ mode }}</strong>
      </div>
    </div>

    <div class="button-row">
      <button type="button" class="chip" :disabled="generating" @click="generate(10000)">
        1 万点
      </button>
      <button type="button" class="chip" :disabled="generating" @click="generate(30000)">
        3 万点
      </button>
      <button type="button" class="chip" :disabled="generating" @click="generate(50000)">
        5 万点
      </button>
    </div>

    <div class="button-row">
      <button type="button" class="chip" :disabled="generating" @click="toggleCluster">
        {{ clusterEnabled ? '关闭聚合' : '开启聚合' }}
      </button>
      <button type="button" class="chip" :disabled="generating" @click="togglePipelines">
        {{ pipelinesVisible ? '隐藏管线' : '显示管线' }}
      </button>
      <button type="button" class="chip" :disabled="generating" @click="zoomBy(1)">
        放大
      </button>
      <button type="button" class="chip" :disabled="generating" @click="zoomBy(-1)">
        缩小
      </button>
    </div>

    <p v-if="generating" class="generating" role="status" aria-live="polite">
      正在生成点位，请稍候...
    </p>

    <div v-if="selectedPoint" class="detail-card" aria-live="polite">
      <strong>详细点</strong>
      <span>{{ selectedPoint.lng.toFixed(5) }}, {{ selectedPoint.lat.toFixed(5) }}</span>
    </div>

    <p class="tips">
      低于 15 级按当前缩放级别做网格聚合；15 级及以上显示当前视野内的原始点（最多 1500
      个）。点击聚合点可放大查看，点击详细点可查看经纬度。管线为模拟折线数据。
    </p>
  </div>
</template>

<style scoped>
.cluster-panel {
  min-height: 100%;
}

.generating {
  margin: 0;
  color: var(--primary);
  font-size: 12px;
  font-weight: 500;
}
</style>
