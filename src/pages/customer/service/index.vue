<template>
  <view class="pb-page service-page">
    <!-- C-301 分类 tab（「全部」+ 启用分类，按 sortOrder 排序） -->
    <scroll-view scroll-x class="tabs" :show-scrollbar="false">
      <view
        class="tab"
        :class="{ active: activeCategoryId === '' }"
        hover-class="pb-press"
        @click="switchCategory('')"
      >全部</view>
      <view
        v-for="c in categories"
        :key="c.id"
        class="tab"
        :class="{ active: activeCategoryId === c.id }"
        hover-class="pb-press"
        @click="switchCategory(c.id)"
      >{{ c.name }}</view>
    </scroll-view>

    <view v-if="loading" class="pb-empty">加载中…</view>
    <view v-else-if="services.length === 0" class="pb-empty">该分类暂无在售服务</view>
    <view
      v-for="(item, index) in services"
      :key="item.id"
      class="pb-card service-card"
      hover-class="pb-press"
      @click="goDetail(item.id)"
    >
      <image v-if="item.imageUrl" class="service-img" :src="item.imageUrl" mode="aspectFill" />
      <view v-else class="service-emoji" :class="['pink', 'cheese', 'mint', 'sky'][index % 4]">
        {{ serviceEmoji(index) }}
      </view>
      <view class="service-body">
        <view class="service-name">{{ item.name }}</view>
        <view class="service-desc">{{ item.description || '给毛孩子的温柔呵护' }}</view>
        <view class="service-meta">⏱ {{ item.durationMinutes }} 分钟</view>
      </view>
      <view class="service-price">
        <text class="price-num">¥{{ fenToYuan(item.basePrice) }}</text>
        <text class="price-suffix">起</text>
      </view>
      <text class="service-arrow">›</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { customerApi, type ServiceCategory, type ServiceItem } from '@/api/customer'
import { fenToYuan } from '@/utils/format'

/** 服务卡片萌系占位图标（无服务图时循环使用，与首页一致） */
const serviceEmojis = ['🛁', '✂️', '🧴', '🐩']
function serviceEmoji(index: number) {
  return serviceEmojis[index % serviceEmojis.length]
}

const categories = ref<ServiceCategory[]>([])
const services = ref<ServiceItem[]>([])
const activeCategoryId = ref('')
const loading = ref(true)
const loaded = ref(false)

onLoad(async () => {
  try {
    categories.value = await customerApi.serviceCategories()
  } catch {
    categories.value = []
  }
  await loadItems()
  loaded.value = true
})

// 商家端改价/上下架后返回本页即时刷新（G-2 新单口径）
onShow(() => {
  if (loaded.value) loadItems()
})

async function loadItems() {
  loading.value = true
  try {
    services.value = await customerApi.serviceList(activeCategoryId.value || undefined)
  } catch {
    services.value = []
  } finally {
    loading.value = false
  }
}

function switchCategory(id: string) {
  if (activeCategoryId.value === id) return
  activeCategoryId.value = id
  loadItems()
}

function goDetail(id: string) {
  uni.navigateTo({ url: `/pages/customer/service/detail?id=${id}` })
}
</script>

<style lang="scss" scoped>
.tabs { white-space: nowrap; margin-bottom: 8rpx; }
.tab {
  display: inline-block; padding: 12rpx 32rpx; margin-right: 16rpx;
  background: #fff; border-radius: $pb-radius-pill; font-size: 26rpx;
  color: $pb-text-sub; box-shadow: $pb-shadow-card;
}
.tab.active {
  background: linear-gradient(135deg, $pb-primary 0%, $pb-primary-deep 100%);
  color: #fff; font-weight: 600;
}
.service-card {
  display: flex; align-items: center;
  margin-top: 20rpx; padding: 26rpx 28rpx;
}
.service-img {
  width: 88rpx; height: 88rpx; border-radius: 50%;
  margin-right: 22rpx; flex-shrink: 0;
}
.service-emoji {
  width: 88rpx; height: 88rpx; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  font-size: 44rpx; flex-shrink: 0; margin-right: 22rpx;
}
.service-emoji.pink { background: $pb-pink-light; }
.service-emoji.cheese { background: $pb-cheese-light; }
.service-emoji.mint { background: $pb-mint-light; }
.service-emoji.sky { background: $pb-sky-light; }
.service-body { flex: 1; min-width: 0; }
.service-name {
  font-size: 30rpx; font-weight: 600; color: $pb-text;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.service-desc {
  font-size: 22rpx; color: $pb-text-sub; margin-top: 8rpx;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.service-meta { font-size: 22rpx; color: $pb-text-sub; margin-top: 6rpx; }
.service-price { flex-shrink: 0; margin-left: 16rpx; }
.price-num { font-size: 32rpx; font-weight: 700; color: $pb-primary-deep; }
.price-suffix { font-size: 20rpx; color: $pb-text-sub; margin-left: 4rpx; }
.service-arrow { font-size: 36rpx; color: #dcc8bd; margin-left: 10rpx; }
</style>