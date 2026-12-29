/**
 * 环境配置聚合（T2.2 环境切换）
 * - .env.development / .env.production 由 Vite 按 dev/build 自动注入
 * - H5 dev 走 manifest.json 的 devServer 代理（相对路径），避免浏览器跨域
 * - 小程序端直连 VITE_API_BASE_URL（微信开发者工具需勾选「不校验合法域名」）
 */
import { APP_SIDE } from './side'

// uni-app 编译平台：vite 注入 process.env.UNI_PLATFORM（H5 为 'h5'，小程序为 'mp-weixin'）
const isH5 = process.env.UNI_PLATFORM === 'h5'
const isDev = import.meta.env.DEV

export const ENV = {
  /** 当前 app 端：customer | merchant（由 switch-app 脚本生成；宽化为联合类型供双端分支比较） */
  side: APP_SIDE as 'customer' | 'merchant',
  /** 后端 API 根地址（Spring Boot 3 / JDK 21） */
  baseUrl: isH5 && isDev ? '' : (import.meta.env.VITE_API_BASE_URL as string),
  /** 租户 AppID，随请求头 X-App-Id 携带（TechDesign 5.1） */
  appId: import.meta.env.VITE_APP_ID as string,
  isDev
}