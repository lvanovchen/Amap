<template>
  <div
    id="container"
    class="map-container"
    role="region"
    aria-label="高德地图"
  ></div>
</template>

<script setup>
import { onMounted, onUnmounted } from 'vue'
import { useAmap } from '@/composables/useAmap'

const emit = defineEmits(['ready', 'error'])

const { init, destroy } = useAmap()

onMounted(async () => {
  try {
    const result = await init('container')
    emit('ready', result)
  } catch (e) {
    emit('error', e?.message || '地图加载失败')
  }
})

onUnmounted(() => {
  destroy()
})
</script>

<style scoped>
.map-container {
  width: 100%;
  height: 100%;
}
</style>
