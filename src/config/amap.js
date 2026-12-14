// 高德 Web 端 JSAPI Key。优先读取 .env 中的 VITE_AMAP_KEY。
// 现有示例 Key 来自原 MapContainer.vue，生产环境请替换为自己的 Key。
export const AMAP_KEY =
  import.meta.env.VITE_AMAP_KEY || "d2f37d6346d286a5eb4709984a868472";

// JSAPI v2.0 安全密钥。若控制台开启了安全密钥校验，请通过
// .env 配置 VITE_AMAP_SECURITY_JS_CODE，或在生产环境使用 serviceHost 代理。
// 页面内保存的安全密钥优先于 .env，便于开发时快速验证。
export const SECURITY_STORAGE_KEY = "AMAP_SECURITY_JS_CODE";

const storedSecurityCode =
  typeof localStorage !== "undefined"
    ? localStorage.getItem(SECURITY_STORAGE_KEY) || ""
    : "";

export const AMAP_SECURITY_JS_CODE =
  storedSecurityCode ||
  import.meta.env.VITE_AMAP_SECURITY_JS_CODE ||
  "980346d1d0803cfc33f745dbc34c3aa4";

export const saveSecurityCode = (code) => {
  localStorage.setItem(SECURITY_STORAGE_KEY, code);
};

export const DEFAULT_CENTER = [116.397428, 39.90923];
export const DEFAULT_ZOOM = 12;
export const DETAIL_ZOOM = 15;
