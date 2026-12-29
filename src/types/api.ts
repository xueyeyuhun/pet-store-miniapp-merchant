/** 后端契约类型（TechDesign 6 接口规范，与 com.petbell.common.api 对应） */

/** 统一响应 {code,msg,data}；code 分段：0 成功 / 1xxxx 通用 / 2xxxx 预约 / 3xxxx 支付 / 4xxxx 卡 */
export interface R<T = unknown> {
  code: number
  msg: string
  data: T
}

/** 分页返回 {list,total}，请求参数 pageNum/pageSize */
export interface PageResult<T> {
  list: T[]
  total: number
}

export interface PageQuery {
  pageNum?: number
  pageSize?: number
}

/** 通用错误码（后端 CommonErrorCode） */
export const CommonCode = {
  OK: 0,
  SYSTEM_ERROR: 10000,
  PARAM_INVALID: 10001,
  UNAUTHORIZED: 10002,
  FORBIDDEN: 10003,
  TENANT_MISSING: 10004,
  TENANT_INVALID: 10005,
  CROSS_TENANT: 10006,
  NOT_FOUND: 10007,
  CONTENT_REJECTED: 10008,
  RATE_LIMITED: 10009,
  IDEMPOTENT_CONFLICT: 10010
} as const

/** 业务错误（code != 0），页面可 catch 后按需处理 */
export class BizError extends Error {
  constructor(public code: number, message: string) {
    super(message)
    this.name = 'BizError'
  }
}