<template>
  <view class="pb-page home">
    <!-- C-201 门店信息栏（T2.10 实时读 store.settings，改动即时生效） -->
    <view class="store-hero">
      <text class="hero-paw">🐾</text>
      <view class="store-head">
        <view class="logo-wrap">
          <image v-if="store?.logoUrl" class="store-logo" :src="store.logoUrl" mode="aspectFill" />
          <text v-else class="logo-fallback">🐶</text>
        </view>
        <view class="store-title">
          <view class="store-name">{{ store?.name || 'PetBell 宠物生活馆' }}</view>
          <view class="store-status" :class="store?.openNow ? 'open' : 'closed'">
            {{ store?.openNow ? '☀️ 营业中' : '🌙 已打烊' }}
          </view>
        </view>
      </view>
      <view class="store-sub">
        ⏰ {{ todayHoursText }}<template v-if="!store?.openNow"> · 可预约次日时段</template>
      </view>
      <view class="store-actions">
        <view v-if="store?.phone" class="store-action" hover-class="pb-press" @click="callStore">
          📞 {{ store.phone }}
        </view>
        <view v-if="store?.address" class="store-action address" hover-class="pb-press" @click="openLocation">
          📍 {{ store.address }}
        </view>
      </view>
    </view>

    <!-- C-204 公告条 -->
    <view v-if="store?.announcement?.enabled && store?.announcement?.text" class="announcement">
      <text class="announcement-icon">📣</text>
      <text class="announcement-text">{{ store.announcement.text }}</text>
    </view>

    <!-- C-202 Banner（无配置显示默认品牌占位） -->
    <swiper v-if="store && store.banners.length > 0" class="banner-swiper" indicator-dots
      indicator-active-color="#FF7D9C" autoplay circular>
      <swiper-item v-for="(banner, index) in store.banners" :key="index" @click="tapBanner(banner)">
        <image class="banner-image" :src="banner.imageUrl" mode="aspectFill" />
      </swiper-item>
    </swiper>
    <view v-else class="banner-placeholder">
      <text class="placeholder-pets">🐶🐱</text>
      <view class="placeholder-slogan">PetBell · 让每一只宠物被温柔以待</view>
      <view class="placeholder-sub">洗澡澡 · 做造型 · 住小屋</view>
    </view>

    <!-- 后端联通状态（T2.2 验收：页面骨架可跑通后端） -->
    <view class="health" :class="healthOk ? 'ok' : 'bad'">
      {{ healthOk ? '🟢' : '🔴' }} 后端状态：{{ healthText }}
    </view>

    <!-- C-203 功能入口四宫格 -->
    <view class="grid">
      <view class="grid-item" hover-class="pb-press" @click="goAppointment">
        <view class="grid-icon pink">🛁</view>
        <view class="grid-label">洗护预约</view>
      </view>
      <view class="grid-item" hover-class="pb-press" @click="goBoarding">
        <view class="grid-icon cheese">🏡</view>
        <view class="grid-label">寄养预订</view>
      </view>
      <view class="grid-item" hover-class="pb-press" @click="go('/pages/customer/card/index')">
        <view class="grid-icon mint">💳</view>
        <view class="grid-label">会员卡</view>
      </view>
      <view class="grid-item" hover-class="pb-press" @click="go('/pages/customer/pet/index')">
        <view class="grid-icon sky">🐾</view>
        <view class="grid-label">我的宠物</view>
      </view>
    </view>

    <!-- C-301 服务列表（实时调后端 /api/customer/service/list） -->
    <view class="pb-section-title">🐾 在售服务<text class="pb-section-sub">给毛孩子的温柔呵护</text></view>
    <view v-if="loading" class="pb-empty">加载中…</view>
    <view v-else-if="services.length === 0" class="pb-empty">
      暂无数据（需先导入 sql/schema.sql + seed.sql）
    </view>
    <view v-for="(item, index) in services" :key="item.id" class="pb-card service-card"
      hover-class="pb-press" @click="go(`/pages/customer/service/detail?id=${item.id}`)">
      <view class="service-emoji" :class="['pink', 'cheese', 'mint', 'sky'][index % 4]">
        {{ serviceEmoji(index) }}
      </view>
      <view class="service-info">
        <view class="service-name">{{ item.name }}</view>
        <view class="service-meta">⏱ {{ item.durationMinutes }} 分钟</view>
      </view>
      <view class="service-price">
        <text class="price-num">¥{{ fenToYuan(item.basePrice) }}</text>
        <text class="price-suffix">起</text>
      </view>
      <text class="service-arrow">›</text>
    </view>

    <!-- C-104 首启隐私弹窗 -->
    <privacy-popup />
  </view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { customerApi, type ServiceItem, type StoreHome, type StoreBanner } from '@/api/customer'
import { fenToYuan } from '@/utils/format'
import { ensurePrivacyAgreed } from '@/utils/privacy'
import PrivacyPopup from '@/components/privacy-popup/privacy-popup.vue'

const healthOk = ref(false)
const healthText = ref('检测中…')
const services = ref<ServiceItem[]>([])
const loading = ref(true)
const store = ref<StoreHome | null>(null)
const healthChecked = ref(false)

const todayHoursText = computed(() => {
  const hours = store.value?.todayHours
  if (hours && hours.length === 2) {
    return `今日营业 ${hours[0]}-${hours[1]}`
  }
  return '今日闭店'
})

/** 服务卡片萌系占位图标（无服务图时循环使用） */
const serviceEmojis = ['🛁', '✂️', '🧴', '🐩']
function serviceEmoji(index: number) {
  return serviceEmojis[index % serviceEmojis.length]
}

// onShow 刷新：后台改配置后回到首页即时可见（验收 ≤5 分钟，实际即时）
onShow(async () => {
  try {
    store.value = await customerApi.storeHome()
  } catch {
    store.value = null
  }
  try {
    services.value = await customerApi.serviceList()
  } catch {
    services.value = []
  } finally {
    loading.value = false
  }
  if (!healthChecked.value) {
    healthChecked.value = true
    try {
      const status = await customerApi.health()
      healthOk.value = status === 'UP'
      healthText.value = healthOk.value ? '已连接（/health UP）' : `异常：${status}`
    } catch {
      healthText.value = '未连接（请启动后端 :8080）'
    }
  }
})

function go(url: string) {
  uni.navigateTo({ url })
}
/** C-104：未同意隐私协议仅可浏览，预约前引导同意；先进入服务列表选择洗护项目 */
function goAppointment() {
  if (!ensurePrivacyAgreed()) return
  uni.switchTab({ url: '/pages/customer/service/index' })
}
/** C-601~609 寄养预订入口 */
function goBoarding() {
  if (!ensurePrivacyAgreed()) return
  go('/pages/customer/boarding/book')
}
function tip(name: string) {
  uni.showToast({ title: `${name}：后续里程碑实现`, icon: 'none' })
}

/** C-201 电话一键拨打 */
function callStore() {
  if (!store.value?.phone) return
  uni.makePhoneCall({ phoneNumber: store.value.phone, fail: () => {} })
}

/** C-201 地址导航（H5 无 openLocation 时降级提示） */
function openLocation() {
  const s = store.value
  if (!s?.address) return
  if (s.latitude && s.longitude) {
    uni.openLocation({
      latitude: s.latitude,
      longitude: s.longitude,
      name: s.name,
      address: s.address,
      fail: () => uni.showToast({ title: s.address || '', icon: 'none' })
    })
  } else {
    uni.showToast({ title: s.address, icon: 'none' })
  }
}

/** C-202 Banner 跳转：服务详情/卡商城可跳；富文本后续里程碑接入 */
function tapBanner(banner: StoreBanner) {
  if (banner.jumpType === 'SERVICE' && banner.jumpTarget) {
    go(`/pages/customer/service/detail?id=${banner.jumpTarget}`)
  } else if (banner.jumpType === 'CARD') {
    go('/pages/customer/card/index')
  } else if (banner.jumpType === 'RICH_TEXT') {
    tip('活动详情（后续里程碑）')
  }
}
</script>

<style lang="scss" scoped>
/* 门店英雄卡：粉→蜜桃暖渐变 + 角落爪印 */
.store-hero {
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
.store-head { display: flex; align-items: center; }
.logo-wrap {
  width: 104rpx; height: 104rpx; border-radius: 50%;
  background: #fff; border: 4rpx solid #fff;
  box-shadow: 0 6rpx 16rpx rgba(242, 94, 134, 0.18);
  display: flex; align-items: center; justify-content: center;
  overflow: hidden; flex-shrink: 0; margin-right: 22rpx;
}
.store-logo { width: 100%; height: 100%; }
.logo-fallback { font-size: 56rpx; }
.store-title { flex: 1; min-width: 0; }
.store-name {
  font-size: 38rpx; font-weight: 700; color: $pb-text;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.store-status {
  display: inline-flex; align-items: center; margin-top: 10rpx;
  font-size: 22rpx; padding: 4rpx 18rpx; border-radius: $pb-radius-pill;
}
.store-status.open { background: $pb-mint-light; color: #2e9e77; }
.store-status.closed { background: #f1e9e2; color: $pb-text-sub; }
.store-sub { font-size: 24rpx; color: #b08a72; margin-top: 18rpx; }
.store-actions { display: flex; flex-wrap: wrap; margin-top: 18rpx; gap: 14rpx; }
.store-action {
  font-size: 24rpx; color: $pb-primary-deep;
  background: rgba(255, 255, 255, 0.85);
  padding: 10rpx 22rpx; border-radius: $pb-radius-pill;
}
.store-action.address {
  max-width: 100%;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}

/* 公告：奶酪黄暖条 */
.announcement {
  display: flex; align-items: center; margin-top: 20rpx;
  background: $pb-cheese-light; border-radius: 22rpx; padding: 18rpx 24rpx;
}
.announcement-icon { font-size: 28rpx; margin-right: 14rpx; flex-shrink: 0; }
.announcement-text {
  font-size: 24rpx; color: #a4762a;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}

/* Banner */
.banner-swiper {
  margin-top: 20rpx; height: 300rpx;
  border-radius: $pb-radius-card; overflow: hidden;
  box-shadow: $pb-shadow-card;
}
.banner-image { width: 100%; height: 300rpx; }
.banner-placeholder {
  margin-top: 20rpx; height: 300rpx; border-radius: $pb-radius-card;
  background: linear-gradient(135deg, #ff9ebb 0%, $pb-peach 100%);
  box-shadow: $pb-shadow-card;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
}
.placeholder-pets { font-size: 72rpx; }
.placeholder-slogan { margin-top: 14rpx; color: #fff; font-size: 30rpx; font-weight: 600; }
.placeholder-sub { margin-top: 8rpx; color: rgba(255, 255, 255, 0.85); font-size: 22rpx; letter-spacing: 2rpx; }

/* 后端状态：低调小胶囊（联调提示） */
.health {
  margin: 20rpx auto 0; width: fit-content;
  padding: 8rpx 24rpx; border-radius: $pb-radius-pill; font-size: 22rpx;
}
.health.ok { background: $pb-mint-light; color: #2e9e77; }
.health.bad { background: #fdecec; color: #c0392b; }

/* 四宫格：粉彩圆底 emoji 图标 */
.grid { display: flex; margin-top: 32rpx; }
.grid-item { flex: 1; display: flex; flex-direction: column; align-items: center; }
.grid-icon {
  width: 100rpx; height: 100rpx; border-radius: 36rpx;
  display: flex; align-items: center; justify-content: center;
  font-size: 52rpx; box-shadow: $pb-shadow-card;
}
.grid-icon.pink, .service-emoji.pink { background: $pb-pink-light; }
.grid-icon.cheese, .service-emoji.cheese { background: $pb-cheese-light; }
.grid-icon.mint, .service-emoji.mint { background: $pb-mint-light; }
.grid-icon.sky, .service-emoji.sky { background: $pb-sky-light; }
.grid-label { margin-top: 14rpx; font-size: 24rpx; color: $pb-text; }

/* 服务卡片：emoji 圆标 + 名称/时长 + 粉色价格 */
.service-card {
  display: flex; align-items: center;
  margin-bottom: 20rpx; padding: 26rpx 28rpx;
}
.service-emoji {
  width: 88rpx; height: 88rpx; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  font-size: 44rpx; flex-shrink: 0; margin-right: 22rpx;
}
.service-info { flex: 1; min-width: 0; }
.service-name {
  font-size: 30rpx; font-weight: 600; color: $pb-text;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.service-meta { font-size: 22rpx; color: $pb-text-sub; margin-top: 8rpx; }
.service-price { flex-shrink: 0; margin-left: 16rpx; }
.price-num { font-size: 34rpx; font-weight: 700; color: $pb-primary-deep; }
.price-suffix { font-size: 20rpx; color: $pb-text-sub; margin-left: 4rpx; }
.service-arrow { font-size: 36rpx; color: #dcc8bd; margin-left: 12rpx; }
</style>