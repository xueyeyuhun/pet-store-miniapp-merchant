/**
 * 登录态管理（TechDesign 6：顾客端 wx.login 静默换 JWT 7 天；商家端账号密码 JWT 12 小时）
 * 双端 token 隔离存储，与后端双密钥隔离对应
 */
import { ENV } from '@/config/env'
import type { R } from '@/types/api'
import { hasAgreedPrivacy, markPrivacyAgreed } from './privacy'

const tokenKey = () => `petbell:token:${ENV.side}`

export function getToken(): string {
  return uni.getStorageSync(tokenKey()) || ''
}

export function setToken(token: string) {
  uni.setStorageSync(tokenKey(), token)
}

export function clearToken() {
  uni.removeStorageSync(tokenKey())
}

/**
 * 顾客端静默登录（C-101）：uni.login 取 code → POST /api/customer/auth/login
 * 直接用 uni.request，避免与请求层循环依赖；
 * H5/dev 无 uni.login 时用本地持久化 mock code（后端 dev mock-enabled 派生稳定 openid，
 * 同设备二次进入识别为老用户）；生产小程序端 uni.login 失败则返回 false
 */
export function silentLogin(): Promise<boolean> {
  if (ENV.side !== 'customer') return Promise.resolve(false)
  return new Promise((resolve) => {
    uni.login({
      provider: 'weixin',
      success: ({ code }) => doLogin(code, resolve),
      fail: () => doLogin(ENV.isDev ? devMockCode() : '', resolve)
    })
  })
}

/** dev 联调：持久化随机 code，后端 mock code2session 同 code 同 openid */
function devMockCode(): string {
  let code = uni.getStorageSync('petbell:mock-code')
  if (!code) {
    code = `h5_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
    uni.setStorageSync('petbell:mock-code', code)
  }
  return code
}

function doLogin(code: string, resolve: (ok: boolean) => void) {
  if (!code) return resolve(false)
  uni.request({
    url: `${ENV.baseUrl}/api/customer/auth/login`,
    method: 'POST',
    header: { 'X-App-Id': ENV.appId },
    data: { appId: ENV.appId, code, privacyAgreed: hasAgreedPrivacy() },
    success: (res) => {
      const body = res.data as R<{ token: string; privacyAgreed: boolean }>
      if (res.statusCode === 200 && body.code === 0 && body.data?.token) {
        setToken(body.data.token)
        // 服务端已留痕的同意状态同步到本地（换设备/清缓存后不再重复弹窗）
        if (body.data.privacyAgreed) markPrivacyAgreed()
        resolve(true)
      } else {
        resolve(false)
      }
    },
    fail: () => resolve(false)
  })
}