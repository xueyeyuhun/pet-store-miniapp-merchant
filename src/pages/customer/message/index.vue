<template>
  <view class="pb-page message-page">
    <view class="toolbar">
      <view class="toolbar-title">共 {{ messages.length }} 条 · 未读 {{ unreadCount }}</view>
      <view class="toolbar-action" :class="{ disabled: unreadCount === 0 }" hover-class="pb-press" @click="readAll">全部已读</view>
    </view>

    <view v-if="loading" class="pb-empty">加载中…</view>
    <view v-else-if="messages.length === 0" class="pb-empty">暂无消息</view>

    <view v-for="message in messages" :key="message.id" class="pb-card message-card" hover-class="pb-press" @click="openMessage(message)">
      <view class="message-head">
        <view class="dot" :class="{ unread: !message.readAt }" />
        <view class="category" :class="message.category.toLowerCase()">{{ categoryLabel(message.category) }}</view>
        <view class="title">{{ message.title }}</view>
        <view class="time">{{ formatTime(message.createdAt) }}</view>
      </view>
      <view class="content">{{ message.content }}</view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { customerApi, type CustomerMessage } from '@/api/customer'

const messages = ref<CustomerMessage[]>([])
const loading = ref(true)
/** 未读数以服务端为准（与我的页角标同源） */
const unreadCount = ref(0)

onShow(refresh)

async function refresh() {
  try {
    const [list, countRes] = await Promise.all([
      customerApi.messageList(),
      customerApi.messageUnreadCount().catch(() => ({ count: 0 }))
    ])
    messages.value = list
    unreadCount.value = Number(countRes?.count) || 0
  } catch {
    messages.value = []
    unreadCount.value = 0
  } finally {
    loading.value = false
  }
}

async function refreshUnread() {
  try {
    const res = await customerApi.messageUnreadCount()
    unreadCount.value = Number(res?.count) || 0
  } catch { /* 请求层已提示 */ }
}

function categoryLabel(category: string) {
  const labels: Record<string, string> = {
    APPOINTMENT: '预约', REFUND: '退款', CARD: '会员卡', SYSTEM: '系统'
  }
  return labels[category] || '通知'
}

function formatTime(value?: string) {
  return value ? value.replace('T', ' ').substring(5, 16) : ''
}

/** 点击标已读（幂等）；未读数重取服务端；N-5 退款通知可直达订单详情 */
async function openMessage(message: CustomerMessage) {
  if (!message.readAt) {
    try {
      await customerApi.messageRead(message.id)
      message.readAt = new Date().toISOString()
      await refreshUnread()
    } catch { /* 请求层已提示 */ }
  }
  if (message.bizType === 'ORDER' && message.bizId) {
    uni.navigateTo({ url: `/pages/customer/order/detail?orderId=${message.bizId}` })
  }
}

async function readAll() {
  if (unreadCount.value === 0) return
  try {
    await customerApi.messageReadAll()
    await refresh()
    uni.showToast({ title: '已全部标记已读', icon: 'none' })
  } catch { /* 请求层已提示 */ }
}
</script>

<style lang="scss" scoped>
.message-page { padding-bottom: 48rpx; }
.toolbar { display: flex; align-items: center; justify-content: space-between; padding: 8rpx 8rpx 20rpx; }
.toolbar-title { font-size: 24rpx; color: $pb-text-sub; }
.toolbar-action {
  font-size: 26rpx; color: $pb-primary-deep; font-weight: 600;
  padding: 12rpx 16rpx; margin: -12rpx -16rpx;
}
.toolbar-action.disabled { color: #d8c6bc; }
.message-card { padding: 24rpx 28rpx; margin-bottom: 20rpx; }
.message-head { display: flex; align-items: center; }
.dot { width: 14rpx; height: 14rpx; border-radius: 50%; background: transparent; margin-right: 12rpx; flex-shrink: 0; }
.dot.unread { background: $pb-primary-deep; }
.category {
  font-size: 20rpx; padding: 4rpx 16rpx; border-radius: $pb-radius-pill; margin-right: 12rpx; flex-shrink: 0;
  background: $pb-bg; color: $pb-text-sub;
}
.category.appointment { background: $pb-pink-light; color: $pb-primary-deep; }
.category.refund { background: $pb-cheese-light; color: #a4762a; }
.category.card { background: $pb-sky-light; color: #3a86d4; }
.category.system { background: $pb-mint-light; color: #2e9e77; }
.title { font-size: 28rpx; font-weight: 600; color: $pb-text; flex: 1; }
.time { font-size: 22rpx; color: $pb-text-sub; flex-shrink: 0; }
.content { font-size: 24rpx; color: $pb-text-sub; margin-top: 12rpx; line-height: 1.6; }
</style>