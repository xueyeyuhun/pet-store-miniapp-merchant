<template>
  <view class="pb-page deactivate-page">
    <view class="pb-card notice-card">
      <view class="notice-title">📋 注销须知</view>
      <view class="notice-item">· 申请后进入 7 天冷静期，期间可随时撤销</view>
      <view class="notice-item">· 冷静期届满后账号注销，无法再登录</view>
      <view class="notice-item">· 宠物档案将匿名化删除，昵称/头像/手机号清除</view>
      <view class="notice-item">· 订单与支付流水依法留存，不随注销删除</view>
      <view class="notice-item">· 有未完成预约、卡内余额或在住寄养时无法注销，请先完成或联系门店处理</view>
    </view>

    <!-- 冷静期中：展示截止时间 + 撤销入口 -->
    <view v-if="profile?.status === 'CANCEL_PENDING'" class="pending-card">
      <view class="pending-title">⏳ 注销申请已受理</view>
      <view class="pending-sub">冷静期截止：{{ formatTime(profile.cancelDeadline) }}</view>
      <view class="pending-sub">届满后账号将自动注销；在此之前可撤销申请恢复正常使用。</view>
      <button class="btn revoke" :loading="submitting" @click="revoke">撤销注销申请</button>
    </view>

    <!-- 正常状态：申请入口 -->
    <view v-else class="pb-card apply-card">
      <view class="apply-sub">当前账号状态正常。如确认不再使用，可提交注销申请。</view>
      <button class="btn danger" :loading="submitting" @click="apply">申请注销账号</button>
      <view v-if="blockReason" class="block-reason">{{ blockReason }}</view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { customerApi, type CustomerProfile } from '@/api/customer'

const profile = ref<CustomerProfile>()
const submitting = ref(false)
const blockReason = ref('')

onShow(refresh)

async function refresh() {
  try {
    profile.value = await customerApi.me()
  } catch { /* 请求层已提示 */ }
}

function formatTime(value?: string) {
  return value ? value.replace('T', ' ').substring(0, 16) : ''
}

/** C-707 申请注销：二次确认；阻断原因（预约/卡/寄养）展示在按钮下方 */
function apply() {
  uni.showModal({
    title: '确认申请注销？',
    content: '申请后进入 7 天冷静期，届满账号将注销且无法登录。',
    confirmText: '确认申请',
    confirmColor: '#fa4350',
    success: async (res) => {
      if (!res.confirm) return
      submitting.value = true
      blockReason.value = ''
      try {
        await customerApi.cancelApply()
        uni.showToast({ title: '申请已受理', icon: 'success' })
        await refresh()
      } catch (e) {
        // 阻断时后端返回具体原因（10001），请求层 toast 之外再常驻展示
        blockReason.value = e instanceof Error ? e.message : '申请失败，请稍后重试'
      } finally {
        submitting.value = false
      }
    }
  })
}

/** 冷静期内撤销 */
function revoke() {
  uni.showModal({
    title: '撤销注销申请？',
    content: '撤销后账号恢复正常使用。',
    success: async (res) => {
      if (!res.confirm) return
      submitting.value = true
      try {
        await customerApi.cancelRevoke()
        uni.showToast({ title: '已撤销', icon: 'success' })
        await refresh()
      } catch { /* 请求层已提示 */ } finally {
        submitting.value = false
      }
    }
  })
}
</script>

<style lang="scss" scoped>
.deactivate-page { padding-bottom: 48rpx; }
.notice-title { font-size: 30rpx; font-weight: 700; color: $pb-text; margin-bottom: 16rpx; }
.notice-item { font-size: 24rpx; color: $pb-text-sub; line-height: 1.9; }
.pending-card {
  background: $pb-cheese-light; border-radius: $pb-radius-card;
  padding: 32rpx; margin-top: 24rpx; box-shadow: $pb-shadow-card;
}
.pending-title { font-size: 30rpx; font-weight: 700; color: #a4762a; }
.pending-sub { font-size: 24rpx; color: #8a6d3b; margin-top: 12rpx; line-height: 1.7; }
.apply-card { margin-top: 24rpx; padding: 32rpx; }
.apply-sub { font-size: 24rpx; color: $pb-text-sub; margin-bottom: 24rpx; line-height: 1.6; }
.btn {
  border-radius: $pb-radius-pill; font-size: 28rpx; font-weight: 600;
  line-height: 80rpx; border: none;
}
.btn::after { border: none; }
.btn.danger { background: linear-gradient(135deg, $pb-primary 0%, #e5484d 100%); color: #fff; }
.btn.revoke {
  background: linear-gradient(135deg, $pb-primary 0%, $pb-primary-deep 100%);
  color: #fff; margin-top: 24rpx;
}
.block-reason {
  margin-top: 20rpx; font-size: 24rpx; color: #c0392b;
  background: #fdecec; border-radius: 20rpx; padding: 16rpx 20rpx; line-height: 1.7;
}
</style>