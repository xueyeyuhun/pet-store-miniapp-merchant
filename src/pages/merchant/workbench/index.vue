<template>
  <view class="pb-page workbench">
    <!-- 顶部卡片：延续 C 端粉→蜜桃暖渐变与角落爪印 -->
    <view class="hero">
      <text class="hero-paw">🐾</text>
      <view class="hero-head">
        <view class="hero-avatar">🏪</view>
        <view class="hero-info">
          <view class="hero-title">工作台</view>
          <view class="hero-sub">PetBell 门店经营助手</view>
        </view>
        <view class="logout-pill" hover-class="pb-press" @click="logout">退出</view>
      </view>
      <view class="hero-tip">⏰ 预约核销 · 今日寄养 · 卡查询都在这里</view>
    </view>

    <!-- 常用功能：粉彩圆角图标，与 C 端首页四宫格统一 -->
    <view class="pb-section-title">🐾 常用功能<text class="pb-section-sub">门店日常经营入口</text></view>
    <view class="grid">
      <view class="grid-item" hover-class="pb-press" @click="goAppointment">
        <view class="grid-icon pink">📅</view>
        <view class="grid-label">今日预约</view>
      </view>
      <view class="grid-item" hover-class="pb-press" @click="goVerify">
        <view class="grid-icon mint">✅</view>
        <view class="grid-label">扫码核销</view>
      </view>
      <view class="grid-item" hover-class="pb-press" @click="goBoarding">
        <view class="grid-icon cheese">🏡</view>
        <view class="grid-label">今日寄养</view>
      </view>
      <view class="grid-item todo-entry" hover-class="pb-press" @click="goTodo">
        <view class="icon-wrap">
          <view class="grid-icon sky">📋</view>
          <view v-if="unreadCount > 0" class="badge">{{ unreadCount > 99 ? '99+' : unreadCount }}</view>
        </view>
        <view class="grid-label">待办中心</view>
      </view>
      <view class="grid-item" hover-class="pb-press" @click="tip('收银台（管理后台 B-501）')">
        <view class="grid-icon pink">💰</view>
        <view class="grid-label">收银台</view>
      </view>
      <view class="grid-item" hover-class="pb-press" @click="goCard">
        <view class="grid-icon mint">💳</view>
        <view class="grid-label">卡查询</view>
      </view>
      <view class="grid-item" hover-class="pb-press" @click="goSettings">
        <view class="grid-icon sky">⚙️</view>
        <view class="grid-label">设置</view>
      </view>
    </view>

    <view class="tip-card">
      <text class="tip-icon">💡</text>
      <text class="tip-text">预约核销 · 今日寄养 · 卡查询已接入；收银与卡种管理请在管理后台操作</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, onUnmounted } from 'vue'
import { onHide, onShow } from '@dcloudio/uni-app'
import { clearToken } from '@/utils/auth'
import { merchantApi } from '@/api/merchant'

const unreadCount = ref(0)
let timer: ReturnType<typeof setInterval> | null = null

async function loadUnread() {
  try {
    const summary = await merchantApi.todoSummary()
    unreadCount.value = summary?.unreadCount || 0
  } catch {
    // 请求层已处理（未登录会跳转登录页）
  }
}

function startPolling() {
  loadUnread()
  if (timer) clearInterval(timer)
  // 30 秒刷新一次，保证新待办 1 分钟内出现在角标
  timer = setInterval(loadUnread, 30 * 1000)
}

function stopPolling() {
  if (timer) {
    clearInterval(timer)
    timer = null
  }
}

function logout() {
  clearToken()
  uni.reLaunch({ url: '/pages/merchant/login/index' })
}
function goTodo() {
  uni.navigateTo({ url: '/pages/merchant/todo/index' })
}
/** B-M1 今日预约看板 */
function goAppointment() {
  uni.navigateTo({ url: '/pages/merchant/appointment/index' })
}
/** B-M2 扫码核销（手机尾号核销 + 防串单） */
function goVerify() {
  uni.navigateTo({ url: '/pages/merchant/appointment/index?tab=verify' })
}
/** B-M3 今日寄养清单 / 入住退房 / 日报 */
function goBoarding() {
  uni.navigateTo({ url: '/pages/merchant/boarding/index' })
}
/** B-M4 会员卡查询 */
function goCard() {
  uni.navigateTo({ url: '/pages/merchant/card/index' })
}
/** B-1002 设置页：账号信息、openid 绑定状态、商家订阅消息授权 */
function goSettings() {
  uni.navigateTo({ url: '/pages/merchant/settings/index' })
}
function tip(name: string) {
  uni.showToast({ title: `${name}：后续任务实现`, icon: 'none' })
}

onShow(() => startPolling())
onHide(() => stopPolling())
onUnmounted(() => stopPolling())
</script>

<style lang="scss" scoped>
.workbench { padding-bottom: 48rpx; }

/* 顶部英雄卡：粉→蜜桃暖渐变 + 角落爪印（同 C 端首页门店卡） */
.hero {
  position: relative;
  overflow: hidden;
  border-radius: $pb-radius-card;
  padding: 32rpx;
  background: linear-gradient(150deg, #ffe3ec 0%, #fff1e0 100%);
  box-shadow: $pb-shadow-card;
}
.hero-paw {
  position: absolute;
  top: -10rpx;
  right: 8rpx;
  font-size: 120rpx;
  opacity: 0.15;
  transform: rotate(20deg);
}
.hero-head { position: relative; display: flex; align-items: center; }
.hero-avatar {
  width: 96rpx; height: 96rpx; border-radius: 50%;
  background: #fff; border: 4rpx solid #fff;
  box-shadow: 0 6rpx 16rpx rgba(242, 94, 134, 0.18);
  display: flex; align-items: center; justify-content: center;
  font-size: 48rpx; flex-shrink: 0; margin-right: 22rpx;
}
.hero-info { flex: 1; min-width: 0; }
.hero-title { font-size: 38rpx; font-weight: 700; color: $pb-text; }
.hero-sub { font-size: 24rpx; color: #b08a72; margin-top: 8rpx; }
.logout-pill {
  flex-shrink: 0; align-self: flex-start;
  font-size: 24rpx; color: $pb-primary-deep;
  background: rgba(255, 255, 255, 0.85);
  padding: 10rpx 24rpx; border-radius: $pb-radius-pill;
}
.hero-tip { position: relative; font-size: 24rpx; color: #b08a72; margin-top: 18rpx; }

/* 四宫格：粉彩圆底 emoji 图标（同 C 端首页） */
.grid { display: flex; flex-wrap: wrap; margin: 0 -6rpx; }
.grid-item {
  width: 25%; box-sizing: border-box; padding: 12rpx 0 18rpx;
  display: flex; flex-direction: column; align-items: center;
}
.grid-icon {
  width: 100rpx; height: 100rpx; border-radius: 36rpx;
  display: flex; align-items: center; justify-content: center;
  font-size: 48rpx; box-shadow: $pb-shadow-card;
}
.grid-icon.pink { background: $pb-pink-light; }
.grid-icon.cheese { background: $pb-cheese-light; }
.grid-icon.mint { background: $pb-mint-light; }
.grid-icon.sky { background: $pb-sky-light; }
.grid-label { margin-top: 14rpx; font-size: 24rpx; color: $pb-text; }
.icon-wrap { position: relative; }
.badge {
  position: absolute; top: -8rpx; right: -12rpx;
  min-width: 36rpx; height: 36rpx; line-height: 36rpx; padding: 0 10rpx;
  border-radius: $pb-radius-pill; background: $pb-primary-deep;
  color: #fff; font-size: 20rpx; font-weight: 600; text-align: center;
  box-sizing: border-box; border: 3rpx solid #fff;
}

/* 底部提示：奶酪黄暖条（同 C 端公告条） */
.tip-card {
  display: flex; align-items: flex-start; gap: 14rpx;
  margin-top: 20rpx; padding: 20rpx 24rpx;
  background: $pb-cheese-light; border-radius: 22rpx;
}
.tip-icon { font-size: 28rpx; flex-shrink: 0; }
.tip-text { font-size: 24rpx; color: #a4762a; line-height: 1.6; }
</style>
