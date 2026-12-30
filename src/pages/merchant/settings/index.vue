<template>
  <view class="page">
    <view class="card">
      <view class="card-title">账号信息</view>
      <view v-if="loading" class="muted">加载中…</view>
      <template v-else>
        <view class="row">
          <text class="label">姓名</text>
          <text class="value">{{ me?.user?.nickName || '—' }}</text>
        </view>
        <view class="row">
          <text class="label">角色</text>
          <text class="value">{{ roleLabel }}</text>
        </view>
        <view class="row">
          <text class="label">登录账号</text>
          <text class="value">{{ me?.user?.userName || '—' }}</text>
        </view>
        <view class="row">
          <text class="label">订阅消息微信绑定</text>
          <text class="value" :class="me?.openidBound ? 'ok' : 'warn'">
            {{ me?.openidBound ? '已绑定' : '未绑定' }}
          </text>
        </view>
      </template>
    </view>

    <!-- B-1002 商家订阅消息授权 -->
    <view class="card">
      <view class="card-title">商家通知设置</view>
      <view class="muted desc">
        订阅后，新预约（N-9）、退款/改单待处理（N-10）、爽约预警（N-11）、每日经营简报（N-17）将通过微信服务通知提醒；
        未授权或发送失败时自动由待办中心兜底，不会丢失待处理事项。
      </view>
      <view v-if="!me?.openidBound" class="alert">
        当前账号尚未绑定商家小程序微信，暂时无法接收微信通知。请退出后使用「微信手机号授权登录」重新登录以完成绑定。
      </view>
      <view v-if="subscribeRemain > 0" class="done-tip">已开启商家通知（累计授权剩余 {{ subscribeRemain }} 次）</view>
      <wd-button type="primary" block :loading="subscribing" @click="subscribeNotifications">
        {{ subscribing ? '处理中…' : '开启商家通知' }}
      </wd-button>
      <view v-if="subscribeTip" class="tip">{{ subscribeTip }}</view>
    </view>

    <view class="actions">
      <wd-button v-if="!me?.openidBound" type="info" plain block @click="relogin">退出并重新微信授权登录</wd-button>
      <wd-button type="info" plain block custom-style="margin-top: 16rpx" @click="logout">退出登录</wd-button>
    </view>
  </view>
</template>

<script setup lang="ts">
/** 商家小程序设置页（B-1002）：展示员工信息/openid 绑定状态，引导订阅 N-9~N-11 并上报授权额度 */
import { ref, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { merchantApi, type StaffMe } from '@/api/merchant'
import { clearToken } from '@/utils/auth'

const SUBSCRIBE_SCENES = ['N-9', 'N-10', 'N-11', 'N-17']
const ROLE_LABELS: Record<string, string> = {
  OWNER: '老板',
  MANAGER: '店长',
  TECHNICIAN: '技师'
}

const loading = ref(true)
const me = ref<StaffMe | null>(null)
const subscribing = ref(false)
const subscribeRemain = ref(0)
const subscribeTip = ref('')
const subscribeTemplates = ref<Record<string, string>>({})

const roleLabel = computed(() => {
  const role = me.value?.roles?.[0] || ''
  return ROLE_LABELS[role] || role || '—'
})

async function refresh() {
  loading.value = true
  try {
    me.value = await merchantApi.me()
  } catch {
    me.value = null
  } finally {
    loading.value = false
  }
  try {
    subscribeTemplates.value = (await merchantApi.subscribeTemplates()) || {}
  } catch {
    subscribeTemplates.value = {}
  }
}

/** 引导订阅 N-9~N-11 并逐项上报授权额度；非微信端模拟授权 1 次 */
async function subscribeNotifications() {
  if (subscribing.value) return
  subscribing.value = true
  subscribeTip.value = ''
  try {
    let templates = subscribeTemplates.value
    if (!templates || Object.keys(templates).length === 0) {
      templates = (await merchantApi.subscribeTemplates()) || {}
      subscribeTemplates.value = templates
    }
    const entries = SUBSCRIBE_SCENES
      .map(scene => ({ scene, templateId: templates[scene] || '' }))
      .filter(entry => !!entry.templateId)
    if (entries.length === 0) {
      uni.showToast({ title: '门店暂未配置商家订阅消息', icon: 'none' })
      return
    }
    // #ifdef MP-WEIXIN
    {
      const tmplIds = entries.map(entry => entry.templateId)
      const res: Record<string, string> = await new Promise((resolve, reject) => {
        uni.requestSubscribeMessage({
          tmplIds,
          success: result => resolve(result as unknown as Record<string, string>),
          fail: reject
        })
      })
      const accepted = entries.filter(entry => res[entry.templateId] === 'accept')
      if (accepted.length === 0) {
        subscribeTip.value = '未授权通知，仍可在待办中心查看全部待处理事项'
        return
      }
      let remain = 0
      for (const entry of accepted) {
        const result = await merchantApi.subscribeAuthorize({
          scene: entry.scene,
          templateId: entry.templateId,
          count: 1
        })
        remain += Number(result?.remainCount || 0)
      }
      subscribeRemain.value = remain
      subscribeTip.value = '已开启商家通知，新预约/退款改单/爽约预警/每日经营简报将微信提醒您'
    }
    // #endif
    // #ifndef MP-WEIXIN
    {
      const first = entries[0]
      const result = await merchantApi.subscribeAuthorize({
        scene: first.scene,
        templateId: first.templateId,
        count: 1
      })
      subscribeRemain.value = Number(result?.remainCount || 0)
      subscribeTip.value = '已开启商家通知（开发环境模拟授权 1 次）'
    }
    // #endif
  } catch {
    uni.showToast({ title: '订阅授权未完成，可在待办中心查看通知', icon: 'none' })
  } finally {
    subscribing.value = false
  }
}

function relogin() {
  clearToken()
  uni.reLaunch({ url: '/pages/merchant/login/index' })
}

function logout() {
  clearToken()
  uni.reLaunch({ url: '/pages/merchant/login/index' })
}

onShow(refresh)
</script>

<style scoped>
.page { padding: 24rpx; padding-bottom: 48rpx; }
.card { background: #fff; border-radius: 16rpx; padding: 28rpx; margin-bottom: 20rpx; }
.card-title { font-size: 30rpx; font-weight: 600; margin-bottom: 16rpx; }
.row { display: flex; justify-content: space-between; padding: 14rpx 0; font-size: 28rpx; }
.label { color: #666; }
.value { color: #333; }
.value.ok { color: #07c160; font-weight: 600; }
.value.warn { color: #f56c6c; font-weight: 600; }
.muted { color: #999; font-size: 24rpx; line-height: 1.6; }
.desc { margin-bottom: 20rpx; }
.alert {
  background: #fff7e6; color: #ad6800; font-size: 24rpx; line-height: 1.6;
  padding: 16rpx 20rpx; border-radius: 12rpx; margin-bottom: 20rpx;
}
.done-tip { color: #07c160; font-size: 24rpx; text-align: center; margin-bottom: 16rpx; }
.tip { color: #07c160; font-size: 24rpx; text-align: center; margin-top: 16rpx; line-height: 1.5; }
.actions { margin-top: 12rpx; }
</style>
