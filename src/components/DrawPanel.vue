<script setup>
import { inject } from 'vue'
import { DRAW_KEY, TOAST_KEY } from '@/composables/injectionKeys'

const draw = inject(DRAW_KEY)
const toast = inject(TOAST_KEY, () => {})

const {
  overlays,
  selected,
  drawMode,
  editName,
  palette,
  typeLabel,
  metaOf,
  setDrawMode,
  finishDraft,
  undoDraft,
  clearAll,
  selectOverlay,
  deleteOverlay,
  setOverlayColor,
  saveName,
  startMove,
  startAppend,
  removeLastPoint,
  changeRadius
} = draw

const drawModes = [
  { key: 'marker', label: '点' },
  { key: 'polyline', label: '线' },
  { key: 'polygon', label: '面' },
  { key: 'circle', label: '圆' }
]

const setMode = (mode) => {
  setDrawMode(mode)
  const label = drawModes.find((item) => item.key === mode)?.label || ''
  toast(`已切换到${label}绘制`)
}

const handleFinish = () => {
  if (!finishDraft()) {
    toast('顶点数量不足，无法完成')
  }
}
</script>

<template>
  <div class="panel-body draw-panel">
    <div class="toolbar">
      <div class="mode-row">
        <button
          v-for="mode in drawModes"
          :key="mode.key"
          type="button"
          class="chip"
          :class="{ active: drawMode === mode.key }"
          :aria-pressed="drawMode === mode.key"
          @click="setMode(mode.key)"
        >
          {{ mode.label }}
        </button>
      </div>
      <div class="action-row">
        <button type="button" class="chip" @click="undoDraft">撤销</button>
        <button type="button" class="chip" @click="handleFinish">完成</button>
        <button type="button" class="chip danger" @click="clearAll">清空</button>
      </div>
    </div>

    <div class="section-title">
      <span>图层（{{ overlays.length }}）</span>
    </div>

    <div class="list" aria-live="polite">
      <div
        v-for="record in overlays"
        :key="record.id"
        class="list-row"
        :class="{ active: selected && selected.id === record.id }"
      >
        <button
          type="button"
          class="row-select"
          :aria-label="`选择图层 ${record.name}`"
          @click="selectOverlay(record.id)"
        >
          <span class="type-badge" :style="{ '--badge-color': record.color }">
            {{ typeLabel(record.type) }}
          </span>
          <span class="row-main">
            <strong>{{ record.name }}</strong>
            <small>{{ metaOf(record) }}</small>
          </span>
        </button>
        <button
          type="button"
          class="row-delete"
          :aria-label="`删除 ${record.name}`"
          @click.stop="deleteOverlay(record.id)"
        >
          删除
        </button>
      </div>

      <div v-if="overlays.length === 0" class="empty">
        点击地图开始绘制，或从上方选择点 / 线 / 面 / 圆
      </div>
    </div>

    <div v-if="selected" class="editor">
      <div class="editor-title">编辑：{{ selected.name }}</div>

      <div class="editor-row">
        <label class="sr-only" for="layer-name">图层名称</label>
        <input
          id="layer-name"
          v-model="editName"
          class="text-input"
          placeholder="图层名称"
          autocomplete="off"
        />
        <button type="button" class="chip" @click="saveName">保存名称</button>
      </div>

      <div class="editor-row">
        <span class="editor-label">颜色</span>
        <button
          v-for="color in palette"
          :key="color"
          type="button"
          class="swatch"
          :class="{ selected: selected.color === color }"
          :style="{ '--swatch-color': color }"
          :aria-label="`使用颜色 ${color}`"
          :aria-pressed="selected.color === color"
          @click="setOverlayColor(selected.id, color)"
        ></button>
      </div>

      <div class="editor-row">
        <button
          v-if="selected.type === 'marker' || selected.type === 'circle'"
          type="button"
          class="chip"
          @click="startMove"
        >
          移动点位
        </button>
        <button
          v-if="selected.type === 'polyline' || selected.type === 'polygon'"
          type="button"
          class="chip"
          @click="startAppend"
        >
          追加顶点
        </button>
        <button
          v-if="selected.type === 'polyline' || selected.type === 'polygon'"
          type="button"
          class="chip"
          @click="removeLastPoint(selected.id)"
        >
          删除末点
        </button>
        <button
          v-if="selected.type === 'circle'"
          type="button"
          class="chip"
          @click="changeRadius(selected.id)"
        >
          半径 +
        </button>
        <button type="button" class="chip danger" @click="deleteOverlay(selected.id)">
          删除图层
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.draw-panel {
  min-height: 100%;
}

.toolbar {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.mode-row,
.action-row {
  display: flex;
  gap: 6px;
}

.mode-row .chip,
.action-row .chip {
  min-width: 0;
  flex: 1;
  padding: 0 8px;
}
</style>
