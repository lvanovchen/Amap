<script setup>
import MapContainer from './MapContainer.vue'

defineProps({
  mapError: {
    type: String,
    default: ''
  },
  toast: {
    type: String,
    default: ''
  },
  locating: {
    type: Boolean,
    default: false
  },
  hint: {
    type: String,
    default: ''
  }
})

const emit = defineEmits(['ready', 'error', 'locate'])
</script>

<template>
  <main class="map-stage" aria-label="地图区域">
    <MapContainer
      @ready="emit('ready', $event)"
      @error="emit('error', $event)"
    />

    <button
      class="locate-fab"
      type="button"
      :disabled="locating"
      :aria-label="locating ? '正在定位' : '定位到当前位置'"
      @click="emit('locate')"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="3" />
        <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
      </svg>
      <span>{{ locating ? '定位中...' : '定位' }}</span>
    </button>

    <div v-if="mapError" class="map-error" role="alert">
      <strong>地图加载失败</strong>
      <span>{{ mapError }}</span>
    </div>

    <div class="map-hint" role="status" aria-live="polite">
      {{ hint }}
    </div>

    <Transition name="toast">
      <div v-if="toast" class="toast" role="status" aria-live="polite">
        {{ toast }}
      </div>
    </Transition>
  </main>
</template>

<style scoped>
.map-stage {
  position: relative;
  flex: 1;
  min-height: 0;
  background: #dbe4ee;
}

.locate-fab {
  position: absolute;
  right: 16px;
  bottom: 16px;
  z-index: 20;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 44px;
  padding: 0 14px;
  border: 0;
  border-radius: 22px;
  background: var(--primary);
  color: #ffffff;
  cursor: pointer;
  font-size: 13px;
  font-weight: 600;
  box-shadow: var(--shadow-md);
  transition:
    background-color 180ms ease,
    transform 180ms ease;
}

.locate-fab:hover {
  background: var(--primary-strong);
}

.locate-fab:active {
  transform: scale(0.98);
}

.locate-fab:disabled {
  cursor: wait;
  opacity: 0.7;
}

.locate-fab svg {
  width: 16px;
  height: 16px;
}

.map-hint {
  position: absolute;
  right: 96px;
  bottom: 16px;
  left: 16px;
  z-index: 15;
  padding: 8px 12px;
  border-radius: 10px;
  background: rgba(15, 23, 42, 0.86);
  color: #ffffff;
  font-size: 12px;
  line-height: 18px;
  backdrop-filter: blur(4px);
}

.map-error {
  position: absolute;
  inset: 0;
  z-index: 40;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 24px;
  background: rgba(255, 255, 255, 0.94);
  color: var(--danger);
  text-align: center;
}

.map-error strong {
  font-size: 16px;
}

.map-error span {
  color: var(--text-muted);
  font-size: 13px;
}

.toast {
  position: absolute;
  bottom: 72px;
  left: 50%;
  z-index: 30;
  max-width: 80%;
  padding: 9px 14px;
  border-radius: 10px;
  background: rgba(15, 23, 42, 0.92);
  color: #ffffff;
  font-size: 13px;
  text-align: center;
  transform: translateX(-50%);
  box-shadow: var(--shadow-md);
}

.toast-enter-active,
.toast-leave-active {
  transition:
    opacity 180ms ease,
    transform 180ms ease;
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translate(-50%, 6px);
}

@media (min-width: 1024px) {
  .locate-fab {
    right: 20px;
    bottom: 20px;
  }

  .map-hint {
    right: 120px;
    bottom: 20px;
    left: 20px;
  }
}
</style>
