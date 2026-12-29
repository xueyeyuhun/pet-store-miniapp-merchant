<template>
  <view class="pb-page pet-index-page">
    <view v-if="loading" class="pb-empty">加载中…</view>
    <view v-else-if="pets.length === 0" class="pb-empty">还没有宠物档案，点击下方按钮建档（C-401）</view>

    <view v-for="pet in pets" :key="pet.id" class="pb-card pet-card" hover-class="pb-press" @click="goDetail(pet.id)">
      <view class="pet-emoji">{{ speciesEmoji(pet.species) }}</view>
      <view class="pet-info">
        <view class="pet-name">
          {{ pet.name }}
          <text class="pet-tag">{{ pet.sizeType }}</text>
          <text v-if="pet.neutered" class="pet-tag green">已绝育</text>
        </view>
        <view class="pet-meta">{{ pet.breed }} · {{ pet.gender === 'MALE' ? '弟弟' : '妹妹' }} · {{ pet.weight }}kg</view>
      </view>
      <view class="arrow">›</view>
    </view>

    <view class="new-btn">
      <wd-button type="primary" block :disabled="pets.length >= 10" @click="goCreate">
        {{ pets.length >= 10 ? '已达 10 只上限' : '+ 新建宠物档案' }}
      </wd-button>
    </view>
  </view>
</template>

<script setup lang="ts">
/** T2.8 宠物列表（C-401：一客户最多 10 只） */
import { ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { petApi, type Pet, type Species } from '@/api/pet'

const pets = ref<Pet[]>([])
const loading = ref(true)

onShow(async () => {
  try {
    pets.value = await petApi.list()
  } finally {
    loading.value = false
  }
})

function speciesEmoji(s: Species) {
  return s === 'DOG' ? '🐶' : s === 'CAT' ? '🐱' : '🐾'
}
function goDetail(id: string) {
  uni.navigateTo({ url: `/pages/customer/pet/detail?id=${id}` })
}
function goCreate() {
  uni.navigateTo({ url: '/pages/customer/pet/edit' })
}
</script>

<style lang="scss" scoped>
.pet-index-page { padding-bottom: 48rpx; }
.pet-card {
  display: flex; align-items: center; padding: 26rpx 28rpx; margin-bottom: 20rpx;
}
.pet-emoji {
  width: 92rpx; height: 92rpx; border-radius: 50%; margin-right: 22rpx;
  background: $pb-pink-light; font-size: 52rpx; flex-shrink: 0;
  display: flex; align-items: center; justify-content: center;
}
.pet-info { flex: 1; min-width: 0; }
.pet-name {
  display: flex; align-items: center; font-size: 30rpx; font-weight: 600; color: $pb-text;
}
.pet-tag {
  display: inline-flex; align-items: center; margin-left: 12rpx;
  padding: 2rpx 16rpx; border-radius: $pb-radius-pill; font-size: 20rpx; font-weight: 500;
  background: $pb-pink-light; color: $pb-primary-deep;
}
.pet-tag.green { background: $pb-mint-light; color: #2e9e77; }
.pet-meta { font-size: 24rpx; color: $pb-text-sub; margin-top: 8rpx; }
.arrow { font-size: 36rpx; color: #dcc8bd; }
.new-btn { margin-top: 28rpx; }
</style>