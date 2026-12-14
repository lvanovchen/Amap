# Amap · 高德地图常用功能

基于 **Vue 3 + Vite + 高德地图 JSAPI v2.0** 的地图功能演示项目，把日常开发中最常用的几类高德地图能力整理成可直接运行的示例：绘制覆盖物、海量点聚合、POI 搜索与周边检索、浏览器定位。

## 功能

顶部标签页切换三组功能，右侧面板控制参数，左侧为地图舞台。

### 绘制

- 支持点（Marker）、线（Polyline）、面（Polygon）、圆（Circle）四种绘制模式
- 绘制过程显示顶点序号，支持撤销、完成、清空
- 覆盖物列表可选中、改名、改色、删除
- 支持拖拽移动、追加顶点、调整圆的半径，并显示距离/面积等量算信息

### 聚合

- 一键生成 1 万 / 3 万 / 5 万测试点，用于验证大数据量渲染
- 低缩放级别聚合展示，放大到细节级别后切换为原始点与管线（polyline）
- 可分别开关聚合、管线显示，面板实时显示总点数、已渲染 marker 数、当前缩放级别与渲染模式
- 通过缩放按钮快速定位到聚合/详细视图

### 搜索

- 关键词搜索 POI，内置输入提示（AutoComplete）
- 「周边」搜索：以当前定位点为中心检索附近 POI
- 结果列表与地图 marker 联动，点击可查看名称、地址、类型、距离、电话等信息
- 接口不可用时可回退到示例数据，便于离线演示
- 面板内可直接填写并保存 `securityJsCode` 到 localStorage，保存后自动刷新

### 定位

- 浏览器定位 + 逆地理编码，成功后在地图上标注位置并提示地址

## 技术栈

- Vue 3（Composition API，`<script setup>`）
- Vite 4
- `@amap/amap-jsapi-loader` 加载高德 JSAPI v2.0
- 无 UI 框架，样式手写，含无障碍标签与键盘操作（标签页支持方向键/Home/End）

## 目录结构

```
├─ docs/                     # 接口设计文档（聚合/细节点与线数据接口需求）
├─ public/
├─ src/
│  ├─ components/            # AppHeader、MapStage、DrawPanel、ClusterPanel、SearchPanel
│  ├─ composables/           # useAmap、useMapOverlays、useMapCluster、usePoiSearch、useGeolocation
│  ├─ config/amap.js         # Key、安全密钥、默认中心点与缩放级别
│  ├─ assets/
│  ├─ App.vue                # 标签页与各 composable 的装配
│  └─ main.js
├─ .env.example              # 环境变量示例
├─ index.html
└─ vite.config.js
```

## 快速开始

```sh
# 安装依赖（npm 或 pnpm 均可）
npm install
# 或 pnpm install

# 开发
npm run dev

# 构建 / 预览
npm run build
npm run preview
```

## 配置

复制 `.env.example` 为 `.env`，填入自己的高德 Web 端 Key：

```ini
# 高德 Web 端 JSAPI Key
VITE_AMAP_KEY=your-web-jsapi-key

# JSAPI v2.0 安全密钥（控制台开启安全密钥校验时必填）
VITE_AMAP_SECURITY_JS_CODE=your-security-js-code
```

说明：

- Key 与安全密钥的读取优先级：`src/config/amap.js` 会先读 localStorage 中保存的 `securityJsCode`，再读 `.env`，最后才是代码中的默认值。
- `src/config/amap.js` 中保留了一份示例 Key，仅用于本地调试；**生产环境请替换为自己的 Key**，并在高德控制台配置域名白名单。
- 若控制台开启了安全密钥校验，也可在「搜索」面板里直接填写保存，避免改动代码。

## 相关文档

- `docs/amap-cluster-api.md`：海量点与线数据接口需求，约定了 `mode=cluster` 返回聚合簇、`mode=detail` 返回视野内原始点与线的方案，以及详细点阈值、marker 上限、bbox 外扩、防抖与缓存等参数。

## 注意

- 浏览器定位需要 HTTPS 或 localhost 环境，并允许页面获取位置权限。
- 聚合与绘制功能使用的均为前端生成的测试数据，接入真实业务时请替换 `useMapCluster` / `useMapOverlays` 中的数据来源。
