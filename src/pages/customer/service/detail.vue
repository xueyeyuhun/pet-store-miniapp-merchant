<template>
  <view class="pb-page detail-page">
    <view v-if="loading" class="pb-empty">加载中…</view>
    <view v-else-if="!detail" class="pb-empty">服务不存在或已停售</view>
    <template v-else>
      <image v-if="detail.item.imageUrl" class="hero" :src="detail.item.imageUrl" mode="aspectFill" />
      <view class="pb-card">
        <view class="name">🛁 {{ detail.item.name }}</view>
        <view class="meta">⏱ {{ detail.item.durationMinutes }} 分钟 · 起步价 ¥{{ fenToYuan(detail.item.basePrice) }}</view>
        <view class="desc">{{ detail.item.description || '暂无介绍' }}</view>
      </view>

      <!-- C-302 体型价目表：未配置档「到店询价」且不可线上预约（B-303） -->
      <view class="pb-card">
        <view class="section-title">📏 体型价目</view>
        <view
          v-for="p in detail.prices"
          :key="p.sizeType"
          class="price-row"
          :class="{ selected: selectedSize === p.sizeType, disabled: !p.price }"
          hover-class="pb-press"
          @click="selectSize(p)"
        >
          <view class="size">{{ sizeLabel(p.sizeType) }}</view>
          <view class="price" :class="{ inquiry: !p.price }">
            {{ p.price ? '¥' + fenToYuan(p.price) : '到店询价' }}
          </view>
          <view v-if="selectedSize === p.sizeType" class="check">✓</view>
        </view>
        <view class="hint">未配置档位需到店询价，暂不支持线上预约</view>
      </view>

      <!-- 立即预约：隐私守卫后进入预约页（T3.4 接单） -->
      <view class="footer">
        <button class="book-btn" :disabled="!selectedSize" @click="book">
          {{ selectedSize ? '立即预约' : '到店询价（暂无可预约档位）' }}
        </button>
      </view>
    </template>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { customerApi, type ServiceDetail, type ServicePriceEntry } from '@/api/customer'
import { fenToYuan } from '@/utils/format'
import { ensurePrivacyAgreed } from '@/utils/privacy'

const detail = ref<ServiceDetail | null>(null)
const loading = ref(true)
const selectedSize = ref('')
let itemId = ''

const SIZE_LABELS: Record<string, string> = {
  S: 'S 小型（≤5kg）',
  M: 'M 中型（5-15kg）',
  L: 'L 大型（15-30kg）',
  XL: 'XL 超大型（>30kg）'
}
function sizeLabel(size: string) {
  return SIZE_LABELS[size] || size
}

onLoad(async (query) => {
  const id = query?.id
  if (id) {
    itemId = id
    try {
      detail.value = await customerApi.serviceDetail(id)
      // 默认选中第一个已配置档位
      const first = detail.value.prices.find(p => p.price)
      if (first) selectedSize.value = first.sizeType
    } catch {
      detail.value = null
    }
  }
  loading.value = false
})

function selectSize(p: ServicePriceEntry) {
  if (!p.price) {
    uni.showToast({ title: '该档位未配置价格，请到店询价', icon: 'none' })
    return
  }
  selectedSize.value = p.sizeType
}

function book() {
  if (!selectedSize.value) return
  if (!ensurePrivacyAgreed()) return
  uni.navigateTo({
    url: `/pages/customer/appointment/index?serviceItemId=${itemId}&sizeType=${selectedSize.value}`
  })
}
</script>

<style lang="scss" scoped>
.detail-page { padding-bottom: 160rpx; }
.hero {
  width: 100%; height: 320rpx; margin-bottom: 20rpx;
  border-radius: $pb-radius-card; box-shadow: $pb-shadow-card;
}
.pb-card + .pb-card { margin-top: 20rpx; }
.name { font-size: 34rpx; font-weight: 700; color: $pb-text; }
.meta { font-size: 26rpx; color: $pb-primary-deep; margin-top: 12rpx; font-weight: 600; }
.desc { font-size: 26rpx; color: $pb-text-sub; margin-top: 16rpx; line-height: 1.6; }
.section-title {
  display: flex; align-items: center;
  font-size: 30rpx; font-weight: 700; color: $pb-text; margin-bottom: 8rpx;
}
.price-row {
  display: flex; align-items: center; padding: 24rpx 16rpx;
  border-bottom: 1rpx solid #fbf0e6; border-radius: 20rpx;
}
.price-row:last-of-type { border-bottom: none; }
.price-row.selected { background: $pb-pink-light; }
.price-row.disabled .size { color: #d8c6bc; }
.size { flex: 1; font-size: 28rpx; color: $pb-text; }
.price { font-size: 30rpx; font-weight: 700; color: $pb-primary-deep; }
.price.inquiry { color: $pb-text-sub; font-weight: 400; font-size: 26rpx; }
.check { margin-left: 16rpx; color: $pb-primary; font-size: 30rpx; font-weight: 700; }
.hint { font-size: 22rpx; color: $pb-text-sub; margin-top: 16rpx; line-height: 1.5; }
.footer {
  position: fixed; left: 0; right: 0; bottom: 0;
  padding: 20rpx 24rpx calc(20rpx + env(safe-area-inset-bottom));
  background: #fff; box-shadow: 0 -8rpx 24rpx rgba(255, 150, 120, 0.12);
}
.book-btn {
  background: linear-gradient(135deg, $pb-primary 0%, $pb-primary-deep 100%);
  color: #fff; font-size: 30rpx; font-weight: 600;
  border-radius: $pb-radius-pill; padding: 12rpx 0; border: none;
}
.book-btn::after { border: none; }
.book-btn[disabled] { background: #f1e4db; color: $pb-text-sub; }
</style>