/**
 * 隐私协议状态（C-104）：本地标记驱动首启弹窗；登录用户同意后同步服务端留痕。
 * 不同意仅可浏览，下单/预约入口由 ensurePrivacyAgreed 引导。
 */
const KEY = 'petbell:privacy-agreed'

export function hasAgreedPrivacy(): boolean {
  return !!uni.getStorageSync(KEY)
}

export function markPrivacyAgreed() {
  uni.setStorageSync(KEY, Date.now())
}

/**
 * 下单/预约前守卫：未同意协议时弹引导（可跳协议页阅读并同意）。
 * 返回是否已同意；拒绝后返回 false，调用方不报错（C-104 验收）。
 */
export function ensurePrivacyAgreed(): boolean {
  if (hasAgreedPrivacy()) return true
  uni.showModal({
    title: '隐私保护提示',
    content: '使用预约等服务前，请先阅读并同意《隐私保护指引》',
    confirmText: '去阅读',
    cancelText: '暂不',
    success: (r) => {
      if (r.confirm) uni.navigateTo({ url: '/pages/customer/privacy/index' })
    }
  })
  return false
}