/** 展示工具（G-1：接口金额单位为分，前端展示换算） */

/** 分 → 元字符串，如 9900 → "99.00"；后端 Long 统一序列化为字符串，兼容两种入参 */
export function fenToYuan(fen: number | string | null | undefined): string {
  if (fen == null || fen === '') return '0.00'
  return (Number(fen) / 100).toFixed(2)
}

/** 手机号脱敏（G-8 展示兜底，服务端已按角色脱敏） */
export function maskPhone(phone: string): string {
  return phone && phone.length === 11 ? phone.slice(0, 3) + '****' + phone.slice(7) : phone
}