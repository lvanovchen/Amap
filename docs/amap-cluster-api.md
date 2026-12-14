# 点位与线数据接口需求说明

> 适用场景：高德地图 Web / 移动端海量点位与线数据展示。低缩放级别返回聚合簇，高缩放级别（`mode=detail`）返回当前视野内的原始点和线。

## 1. 背景与目标

- 数据可能同时包含 **点（point）** 和 **线（polyline）**，例如设备点、管线、轨迹、道路。
- 点位数量可能达到 1 万、3 万、5 万甚至更多，不能一次性把全部数据返回给前端。
- 线数据只在 `mode=detail` 时返回，不参与点位聚合；按 **当前视野（bbox）** 过滤，并按 **缩放级别（zoom）** 做简化。
- 接口需要根据 `zoom` 和 `bbox` 返回不同粒度的数据：
  - 低缩放级别（`mode=cluster`）：只返回聚合簇，不返回线。
  - 高缩放级别（`mode=detail`）：返回当前视野原始点 + 线。
- 前端沿用现有 `useMapCluster` 的渲染契约：`markers`、`polylines`、`mode`、`total`、`rendered`、`selectedPoint`。

## 2. 总体策略

```mermaid
flowchart TD
  A[地图 moveend / zoomend] --> B{zoom >= 15?}
  B -- 否 --> C[请求 cluster]
  B -- 是 --> D[请求 detail + lines]
  C --> E[渲染聚合 marker]
  D --> F[渲染原始点 + 线]
  E --> G[点击聚合簇]
  G --> H[放大到簇范围或 zoom+2]
  H --> A
```

关键规则：

| 规则 | 建议值 | 说明 |
|---|---|---|
| 详细点阈值 | `zoom >= 15` | 可配置，前后端必须一致 |
| 聚合最大 marker 数 | 500 ~ 1000 | 超过时扩大网格或提高聚合精度 |
| 详细点最大返回数 | 1000 ~ 2000 | 默认 1500，超出提示放大或分页 |
| 线最大返回数 | 200 ~ 500 | 仅 `mode=detail`；默认 300，超出时返回 `linesTruncated` |
| 单条线最大点数 | 500 ~ 1000 | 仅 `mode=detail`；超出时服务端继续简化 |
| bbox 外扩 | 10% ~ 20% | 减少拖动地图时的重复请求 |
| 请求防抖 | 200 ~ 300ms | `moveend` / `zoomend` 后触发 |
| 缓存 TTL | 30 ~ 60s | cluster 按 `zoom + bbox + filters`；detail 额外加 `lineParams` |

## 3. 接口定义

### 3.1 推荐：统一要素接口

```http
GET /api/map/features
```

通过 `mode` 区分聚合和详细点：`mode=cluster` 只返回 `clusters`，`mode=detail` 返回 `points` 和 `lines`。

> 如果现有接口已经叫 `/api/map/points`，可以保留原路径，只在 `data` 中增加 `lines` 字段；新接口建议命名为 `/api/map/features`。

#### 请求参数

| 参数 | 类型 | 必填 | 默认 | 说明 |
|---|---|---|---|---|
| `mode` | string | 是 | - | `cluster` / `detail` |
| `bbox` | string | 是 | - | `minLng,minLat,maxLng,maxLat` |
| `zoom` | number | 是 | - | 当前缩放级别，支持小数，如 `12.3` |
| `coordType` | string | 否 | `gcj02` | `gcj02` / `wgs84`，必须与地图和数据存储一致 |
| `gridSize` | number | 否 | `64` | 聚合网格像素大小，`mode=cluster` 时生效 |
| `precision` | number | 否 | - | geohash 精度，可选，优先于 `gridSize` |
| `filters` | string | 否 | - | 业务过滤条件，JSON 字符串或逗号分隔，需服务端白名单校验 |
| `limit` | number | 否 | `1500` | `mode=detail` 最大返回点数，最大 2000 |
| `cursor` | string | 否 | - | `mode=detail` 分页游标 |
| `includeLines` | boolean | 否 | `true` | 仅 `mode=detail` 生效；`mode=cluster` 忽略 |
| `lineLimit` | number | 否 | `300` | 仅 `mode=detail` 生效；最大返回线数量，最大 1000 |
| `lineSimplify` | boolean | 否 | `true` | 仅 `mode=detail` 生效；是否对线做简化 |
| `lineTolerance` | number | 否 | - | 仅 `mode=detail` 生效；简化容差，不传时服务端按 zoom 计算 |
| `lineFields` | string | 否 | - | 仅 `mode=detail` 生效；线需要额外返回的字段，逗号分隔 |
| `requestId` | string | 否 | - | 前端请求 ID，便于日志排查和链路追踪 |

#### 聚合请求示例

```http
GET /api/map/features?mode=cluster&bbox=116.2,39.8,116.6,40.0&zoom=12&gridSize=64
```

> `mode=cluster` 不返回线，不需要传 `includeLines` / `lineLimit` 等线参数。

#### 详细点请求示例

```http
GET /api/map/features?mode=detail&bbox=116.39,39.89,116.41,39.91&zoom=15&limit=1500&includeLines=true&lineSimplify=true
```

### 3.2 备选：拆分接口

如果团队更倾向 REST 资源拆分，也可以使用：

```http
GET /api/map/points/clusters
GET /api/map/points/detail
GET /api/map/lines
```

参数与统一接口一致。**推荐统一要素接口**：`mode=detail` 时点和线能在同一次响应中返回，避免两次请求的视野不一致；`/api/map/lines` 仅用于 detail 模式。

## 4. 响应结构

### 4.1 聚合响应 `mode=cluster`

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "mode": "cluster",
    "zoom": 12.3,
    "bbox": [116.2, 39.8, 116.6, 40.0],
    "total": 10000,
    "clusters": [
      {
        "id": "12_3421_1583",
        "lng": 116.4012,
        "lat": 39.9088,
        "count": 128,
        "bounds": [116.39, 39.90, 116.41, 39.92],
        "level": 12
      }
    ],
    "nextCursor": null
  }
}
```

字段说明：

| 字段 | 类型 | 说明 |
|---|---|---|
| `code` | number | `0` 表示成功 |
| `message` | string | 错误或提示信息 |
| `data.mode` | string | 固定为 `cluster` |
| `data.zoom` | number | 本次请求的缩放级别 |
| `data.bbox` | number[] | 本次请求的 bbox |
| `data.total` | number | 当前 bbox 内原始点总数 |
| `data.clusters` | array | 聚合簇列表，长度建议 <= 1000 |
| `data.clusters[].id` | string | 稳定的聚合簇 ID，推荐 `z_x_y` 或 geohash |
| `data.clusters[].lng` | number | 聚合簇中心经度 |
| `data.clusters[].lat` | number | 聚合簇中心纬度 |
| `data.clusters[].count` | number | 该簇包含的原始点数量 |
| `data.clusters[].bounds` | number[] | 可选，簇范围，用于点击后 fitBounds |
| `data.clusters[].level` | number | 可选，聚合层级 / 精度 |
| `data.nextCursor` | string \| null | 聚合模式通常为 `null` |

约束：

- `sum(clusters[].count)` 应等于 `total`；如果服务端做了采样，必须额外返回 `sampled: true` 和 `sampleRate`。
- 没有点数据时返回 `clusters: []`、`total: 0`。
- `mode=cluster` 不返回 `lines` 字段；线只在 `mode=detail` 返回。
- 聚合簇中心建议使用簇内点的平均经纬度，避免使用随机中心导致视觉跳动。

### 4.2 详细点响应 `mode=detail`

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "mode": "detail",
    "zoom": 15.2,
    "bbox": [116.39, 39.89, 116.41, 39.91],
    "total": 1397,
    "points": [
      {
        "id": "p_1001",
        "lng": 116.397,
        "lat": 39.909,
        "name": "天安门",
        "type": "poi",
        "extra": {}
      }
    ],
    "linesTotal": 86,
    "lines": [
      {
        "id": "line_1001",
        "name": "管线 A",
        "type": "pipeline",
        "color": "#e53935",
        "path": [[116.397, 39.909], [116.398, 39.910], [116.399, 39.910]],
        "bounds": [116.397, 39.909, 116.399, 39.910],
        "pointCount": 12,
        "simplified": false,
        "extra": {}
      }
    ],
    "linesTruncated": false,
    "nextCursor": null,
    "truncated": false
  }
}
```

字段说明：

| 字段 | 类型 | 说明 |
|---|---|---|
| `data.mode` | string | 固定为 `detail` |
| `data.total` | number | 当前 bbox 内原始点总数 |
| `data.points` | array | 原始点列表，长度 <= `limit` |
| `data.points[].id` | string | 点位唯一 ID |
| `data.points[].lng` | number | 经度 |
| `data.points[].lat` | number | 纬度 |
| `data.points[].name` | string | 可选，点位名称 |
| `data.points[].type` | string | 可选，点位类型 |
| `data.points[].extra` | object | 可选，业务扩展字段 |
| `data.linesTotal` | number | 当前 bbox 内线总数 |
| `data.lines` | array | 线列表，长度 <= `lineLimit` |
| `data.linesTruncated` | boolean | 是否因为 `lineLimit` 截断 |
| `data.nextCursor` | string \| null | 点分页游标，没有更多时为 `null` |
| `data.truncated` | boolean | 点是否因为 `limit` 截断 |

约束：

- `mode=detail` 是唯一会返回 `lines` 的模式；`mode=cluster` 不返回线。
- `points.length <= limit`。
- `truncated = true` 时前端应提示“当前区域点过多，请放大地图”，或允许“加载更多”。
- 如果 `total > limit`，建议同时返回 `truncated: true` 和 `nextCursor`。
- 详细点不要返回与地图无关的大字段（如完整业务对象），只返回渲染和弹窗必需字段。
- `mode=detail` 可以返回完整线；可通过 `lineSimplify` / `lineTolerance` 控制简化程度。

### 4.3 线数据 `lines`

> 仅在 `mode=detail` 时返回；`mode=cluster` 的响应中不包含 `lines` 字段。

```json
{
  "id": "line_1001",
  "name": "管线 A",
  "type": "pipeline",
  "color": "#e53935",
  "path": [[116.39, 39.90], [116.40, 39.91], [116.41, 39.91]],
  "bounds": [116.39, 39.90, 116.41, 39.91],
  "pointCount": 12,
  "simplified": true,
  "extra": {}
}
```

字段说明：

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | string | 线唯一 ID |
| `name` | string | 可选，线名称 |
| `type` | string | 可选，线类型，如 `pipeline` / `route` / `trajectory` |
| `color` | string | 可选，前端渲染颜色；不返回时前端使用默认色板 |
| `path` | number[][] | 线的坐标数组，格式 `[[lng, lat], ...]` |
| `bounds` | number[] | 可选，线范围，便于 fitBounds |
| `pointCount` | number | 原始线节点数 |
| `simplified` | boolean | 是否经过服务端简化 |
| `extra` | object | 可选，业务扩展字段 |

线数据规则：

- 线不参与点位聚合。
- 线按 bbox **相交** 过滤，而不是只判断首尾点是否在 bbox 内。
- `mode=detail` 下可按 `lineSimplify` 对线做简化，推荐使用 Douglas-Peucker 或拓扑保持简化。
- `lineTolerance` 不传时，服务端按 `zoom` 计算；`mode=detail` 下通常返回完整线或高精度线。
- 如需减少线数据体积，可设置 `lineSimplify=true`，并使用较小的 `lineTolerance`。
- 单条线节点数超过 `maxPointsPerLine` 时，服务端继续简化或截断，并在 `extra` 中标记。
- 线数量超过 `lineLimit` 时返回 `linesTruncated: true`，前端提示“部分线未展示，请放大地图”。
- 线和点使用同一坐标系，默认 GCJ-02。

### 4.4 错误响应

```json
{
  "code": 40001,
  "message": "bbox 参数不合法",
  "data": null
}
```

建议错误码：

| code | HTTP | 说明 |
|---|---|---|
| `0` | 200 | 成功 |
| `40001` | 400 | bbox 格式或范围不合法 |
| `40002` | 400 | zoom 不合法 |
| `40003` | 400 | mode 不合法 |
| `40004` | 400 | limit / cursor / lineLimit 不合法 |
| `40101` | 401 | 未登录或 token 失效 |
| `40301` | 403 | 无权限访问该区域数据 |
| `42901` | 429 | 请求过于频繁 |
| `50001` | 500 | 服务端内部错误 |
| `50401` | 504 | 聚合或线简化计算超时 |

## 5. 参数与数据规则

### 5.1 bbox

- 格式：`minLng,minLat,maxLng,maxLat`。
- 必须满足 `minLng < maxLng`、`minLat < maxLat`。
- 经度范围 `[-180, 180]`，纬度范围 `[-90, 90]`。
- 跨 180° 经线的 bbox 需要服务端特殊处理；国内业务通常不需要。
- 坐标系必须统一：高德地图使用 **GCJ-02**，如果数据库存的是 WGS-84，需要转换后再聚合或简化。

### 5.2 zoom 与聚合粒度

- `zoom` 允许小数。
- `mode=cluster` 时，服务端根据 `zoom` 和 `gridSize` 计算网格：
  - 网格越小，聚合簇越多、越精细。
  - 网格越大，聚合簇越少、越粗略。
- 建议服务端对 `zoom` 做钳制：`3 <= zoom <= 20`。
- 前后端的详细点阈值必须一致，建议放在配置中，例如 `DETAIL_ZOOM = 15`。

### 5.3 聚合簇 ID 稳定性

- 推荐：`z_x_y` 网格 ID 或 geohash。
- 同一区域、同一 zoom、同一 filters 下，ID 应保持稳定。
- 不要使用随机 ID 或数据库自增 ID，否则前端缓存、选中态、动画都会不稳定。

### 5.4 过滤条件

- `filters` 必须使用服务端白名单字段，禁止直接拼接 SQL。
- 示例：

```json
{ "type": "camera", "status": "online" }
```

- 过滤条件应参与缓存 key，避免不同筛选条件命中同一份缓存。
- 线和点可以共用 filters；线 filters 仅在 `mode=detail` 生效。也可以增加 `lineFilters`，但需要保持参数可读。

## 6. 服务端实现建议

### 6.1 点位聚合：PostGIS

```sql
SELECT
  ST_GeoHash(geom, :precision) AS id,
  ST_Y(ST_Centroid(ST_Collect(geom))) AS lat,
  ST_X(ST_Centroid(ST_Collect(geom))) AS lng,
  COUNT(*) AS count
FROM points
WHERE geom && ST_MakeEnvelope(:minLng, :minLat, :maxLng, :maxLat, 4326)
GROUP BY id;
```

- 空间索引：`CREATE INDEX idx_points_geom ON points USING GIST (geom);`
- 超大数据可使用 `ST_AsMVT` 输出矢量瓦片。

### 6.2 点位聚合：MySQL

```sql
SELECT
  FLOOR(lng / :cell) AS gx,
  FLOOR(lat / :cell) AS gy,
  AVG(lng) AS lng,
  AVG(lat) AS lat,
  COUNT(*) AS count
FROM points
WHERE lng BETWEEN :minLng AND :maxLng
  AND lat BETWEEN :minLat AND :maxLat
GROUP BY gx, gy;
```

- 建议联合索引：`(lng, lat)`。
- 数据量很大时优先考虑 PostGIS / Elasticsearch。

### 6.3 线数据：PostGIS

> 线查询只在 `mode=detail` 时执行；`mode=cluster` 不查询线表。

```sql
SELECT
  id,
  name,
  type,
  ST_AsGeoJSON(ST_SimplifyPreserveTopology(geom, :tolerance)) AS geojson,
  ST_NPoints(geom) AS point_count
FROM lines
WHERE geom && ST_MakeEnvelope(:minLng, :minLat, :maxLng, :maxLat, 4326)
  AND ST_Intersects(geom, ST_MakeEnvelope(:minLng, :minLat, :maxLng, :maxLat, 4326))
LIMIT :lineLimit;
```

- `&&` 走空间索引，`ST_Intersects` 做精确过滤。
- `ST_SimplifyPreserveTopology` 比 `ST_Simplify` 更适合道路、管线等需要保持拓扑的线。
- 超大数据可以使用 `ST_AsMVT` 输出矢量瓦片，前端按瓦片渲染线。

### 6.4 线数据：MySQL 8

```sql
SELECT
  id,
  name,
  type,
  ST_AsGeoJSON(ST_Simplify(geom, :tolerance)) AS geojson,
  ST_NumPoints(geom) AS point_count
FROM lines
WHERE MBRIntersects(geom, ST_GeomFromText(:bboxPolygon, 4326))
LIMIT :lineLimit;
```

- 需要空间索引：`SPATIAL INDEX (geom)`。
- MySQL 的 `ST_Simplify` 可用，但复杂拓扑场景建议 PostGIS。

### 6.5 Elasticsearch

- 点：使用 `geohash_grid` 聚合。
- 线：使用 `geo_shape` 查询 + `size` + `search_after`；简化需要应用层处理或使用 MVT。

### 6.6 缓存

- Redis key 示例：

```text
cluster:{zoom}:{bbox}:{filtersHash}
detail:{zoom}:{bbox}:{limit}:{cursor}:{filtersHash}:{lineParamsHash}
```

- TTL 建议 30 ~ 60 秒。
- 静态数据或变化不频繁的数据可以使用更长的 TTL，或使用 CDN + MVT。

## 7. 前端配合要求

- `moveend` / `zoomend` 后 **debounce 200 ~ 300ms** 再请求。
- 使用 `AbortController` 取消上一次请求，只应用最新一次响应，避免快速缩放时旧数据覆盖新数据。
- bbox 外扩 10% ~ 20%，减少拖动地图时的请求频率。
- 按 `zoom + 取整后的 bbox` 或瓦片 `z/x/y` 做缓存。
- 加载新数据时保留旧 marker / 线，避免地图闪烁；可显示轻量 loading。
- 点击聚合簇：
  - 有 `bounds` 时 `map.setBounds(bounds)` 或 `map.setFitView`。
  - 没有 `bounds` 时 `map.setZoomAndCenter(zoom + 2, [lng, lat])`。
- `truncated = true` 时提示用户放大地图，或提供“加载更多”。
- `linesTruncated = true` 时提示“部分线未展示，请放大地图”。
- 详细点超过限制时，不要无限拉取。
- 线只在 `mode=detail` 时请求和渲染；`mode=cluster` 不显示线。
- 线渲染使用 `AMap.Polyline({ path, strokeColor, strokeWeight, ... })`。
- 线图层应支持独立开关；仅在 detail 模式可用，关闭时请求可传 `includeLines=false` 节省流量。

### 7.1 与当前代码的对应关系

| 当前实现 | 接入接口后 |
|---|---|
| `useMapCluster.generatePoints()` | 替换为 `fetchFeatures()` / `fetchClusters()` / `fetchDetailPoints()` |
| `useMapCluster.clusterPoints()` | 可删除，或保留作为无接口时的演示兜底 |
| `useMapCluster.generatePipelines()` | 仅在 `mode=detail` 时替换为接口返回的 `lines` |
| `useMapCluster.rebuild()` | 保留；cluster 模式消费 `clusters`，detail 模式消费 `points` / `lines` |
| `markers`、`mode`、`total`、`rendered` | 保持不变的渲染契约 |
| `pipelines` / `polylines` | `mode=detail` 时由接口 `lines` 映射为 `AMap.Polyline[]` |
| `selectedPoint` | 详细点点击后继续使用 |

## 8. 性能与安全指标

| 指标 | 建议 |
|---|---|
| 聚合响应大小 | < 100 KB |
| 聚合响应 P95 | < 300 ms |
| 详细点响应大小 | < 300 KB |
| 详细点响应 P95 | < 500 ms |
| 线数据响应大小 | < 300 KB（仅 detail） |
| 线数据响应 P95 | < 800 ms（仅 detail） |
| 聚合簇数量 | <= 1000 |
| 详细点数量 | <= 1500 |
| 线数量 | <= 300（仅 detail） |
| 单条线节点数 | <= 1000（仅 detail） |
| 缓存命中率 | > 70% |
| 单用户限流 | 10 req/s，burst 20 |

安全要求：

- bbox 查询必须在服务端做权限过滤，不能只依赖前端。
- 不要把全量点位或全量线暴露给无权限用户。
- `filters`、`lineFields` 字段白名单校验，防止 SQL 注入。
- 日志中不要打印完整坐标列表或敏感业务字段。

## 9. 验收清单

- [ ] `zoom=12` 请求返回聚合簇，`clusters.length <= 1000`，`sum(count) == total`。
- [ ] `zoom=15` 请求返回详细点，`points.length <= limit`。
- [ ] `truncated` / `nextCursor` 行为正确。
- [ ] `mode=cluster` 响应中不包含 `lines` 字段。
- [ ] `mode=detail` 按 bbox 相交过滤，返回 `lines` 和 `linesTotal`。
- [ ] `mode=detail` 可按 `lineSimplify` 返回简化线或完整线。
- [ ] `linesTruncated` 行为正确，前端有提示。
- [ ] 线图层开关仅在 detail 模式可用，关闭时可传 `includeLines=false`。
- [ ] bbox 外扩后拖动地图不会频繁请求。
- [ ] 快速缩放时只应用最后一次响应。
- [ ] 点击聚合簇能正确放大并重新请求。
- [ ] 无点/线数据时返回空数组，不返回 404。
- [ ] 坐标系统一为 GCJ-02。
- [ ] 错误码和错误提示可读。
- [ ] 权限过滤和限流生效。

## 10. 示例请求

```bash
# 聚合（不返回线）
curl "http://localhost:8080/api/map/features?mode=cluster&bbox=116.2,39.8,116.6,40.0&zoom=12&gridSize=64"

# 详细点 + 线
curl "http://localhost:8080/api/map/features?mode=detail&bbox=116.39,39.89,116.41,39.91&zoom=15&limit=1500&includeLines=true&lineSimplify=true"

# 详细点，只要点不要线
curl "http://localhost:8080/api/map/features?mode=detail&bbox=116.39,39.89,116.41,39.91&zoom=15&includeLines=false"
```

## 11. 推荐落地顺序

1. 先实现 `mode=cluster`，保证低缩放级别点聚合可用。
2. 再实现 `mode=detail`，阈值 `zoom >= 15`。
3. 在 `mode=detail` 中加入线数据：bbox 相交过滤 + 按 zoom 简化 + `lineLimit`。
4. 前端增加线图层渲染和独立开关。
5. 加入 debounce、AbortController、bbox 外扩和缓存。
6. 加入聚合簇点击放大、详细点截断提示、线截断提示。
7. 最后补权限、限流、监控和慢查询优化。
