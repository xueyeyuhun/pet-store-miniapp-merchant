<script setup lang="ts">
import { onLaunch, onShow, onHide } from '@dcloudio/uni-app'
import { ENV } from '@/config/env'
import { silentLogin, getToken } from '@/utils/auth'

onLaunch(() => {
  console.log(`App Launch: ${ENV.side} 端, baseUrl=${ENV.baseUrl || '(H5 代理)'}`)
  // C-101 顾客端静默登录：进入即 wx.login 建档；H5 预览无 uni.login 时自动跳过
  if (ENV.side === 'customer' && !getToken()) {
    silentLogin().then((ok) => console.log('静默登录:', ok ? '成功' : '跳过/失败'))
  }
})
onShow(() => {
  console.log('App Show')
})
onHide(() => {
  console.log('App Hide')
})
</script>
<style lang="scss">
/* PetBell 萌系主题全局样式：C 端页面根节点挂 pb-page 即套用（见 styles/petbell.scss 头部约定） */
@import '@/styles/petbell.scss';
</style>