/**
 * 统一请求层（T2.2 核心，对齐后端 TechDesign 6 接口规范）
 * - 统一响应 {code,msg,data}：code=0 返回 data，否则抛 BizError
 * - 租户头 X-App-Id（TechDesign 5.1 AppID→store 路由）
 * - JWT：Authorization: Bearer；10002 时顾客端静默重登并重试一次，商家端跳登录页
 * - 金额传分（G-1）、时间字符串 yyyy-MM-dd HH:mm:ss（G-5）由业务层遵守
 */
import { ENV } from '@/config/env'
import { BizError, CommonCode, type R } from '@/types/api'
import { clearToken, getToken, silentLogin } from './auth'

export interface RequestOptions {
  url: string
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  data?: object
  /** 免鉴权接口（登录/匿名浏览）不带 token、不触发重登 */
  anonymous?: boolean
  /** 业务错误是否自动 toast，默认 true */
  toast?: boolean
}

function rawRequest<T>(options: RequestOptions, withToken: boolean): Promise<R<T>> {
  const header: Record<string, string> = { 'X-App-Id': ENV.appId }
  const token = getToken()
  if (withToken && token) header.Authorization = `Bearer ${token}`
  return new Promise((resolve, reject) => {
    uni.request({
      url: ENV.baseUrl + options.url,
      method: options.method || 'GET',
      data: options.data,
      header,
      timeout: 15000,
      success: (res) => resolve(res.data as R<T>),
      fail: () => reject(new BizError(CommonCode.SYSTEM_ERROR, '网络异常，请稍后重试'))
    })
  })
}

/** 发起请求，成功返回 data；业务失败抛 BizError */
export async function request<T>(options: RequestOptions): Promise<T> {
  const withToken = !options.anonymous
  let body = await rawRequest<T>(options, withToken)

  // 10002 未登录/过期：顾客端静默重登后重试一次；重试仍 10002 或商家端均清 token，商家端回登录页
  if (body.code === CommonCode.UNAUTHORIZED && withToken) {
    const relogged = ENV.side === 'customer' && (await silentLogin())
    if (relogged) {
      body = await rawRequest<T>(options, true)
    }
    if (body.code === CommonCode.UNAUTHORIZED) {
      clearToken()
      if (ENV.side === 'merchant') {
        uni.reLaunch({ url: '/pages/merchant/login/index' })
      }
    }
  }

  if (body.code === CommonCode.OK) return body.data
  if (options.toast !== false) {
    uni.showToast({ title: body.msg || '请求失败', icon: 'none' })
  }
  throw new BizError(body.code, body.msg)
}

export const http = {
  get: <T>(url: string, data?: object, opts?: Partial<RequestOptions>) =>
    request<T>({ url, method: 'GET', data, ...opts }),
  post: <T>(url: string, data?: object, opts?: Partial<RequestOptions>) =>
    request<T>({ url, method: 'POST', data, ...opts }),
  put: <T>(url: string, data?: object, opts?: Partial<RequestOptions>) =>
    request<T>({ url, method: 'PUT', data, ...opts }),
  del: <T>(url: string, data?: object, opts?: Partial<RequestOptions>) =>
    request<T>({ url, method: 'DELETE', data, ...opts })
}