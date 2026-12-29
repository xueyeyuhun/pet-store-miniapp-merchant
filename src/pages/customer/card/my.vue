<template>
  <view class="pb-page my-card-page">
    <view class="hero-card">
      <view class="hero-title">💳 我的会员卡</view>
      <view class="hero-sub">{{ logged ? `共 ${cards.length} 张会员卡` : '登录后查看我的会员卡' }}</view>
      <view class="hero-link" hover-class="pb-press" @click="goMall">去卡商城 ›</view>
    </view>

    <!-- C-506 退卡政策 / 有效期规则（门店配置，匿名可读） -->
    <view v-if="policy && (policy.refundPolicy || policy.expireRule)" class="pb-card policy-card">
      <view class="policy-title">📋 退卡与有效期说明</view>
      <view v-if="policy.refundPolicy" class="policy-row">
        <text class="policy-k">退卡政策</text>
        <text class="policy-v">{{ policy.refundPolicy }}</text>
      </view>
      <view v-if="policy.expireRule" class="policy-row">
        <text class="policy-k">有效期规则</text>
        <text class="policy-v">{{ policy.expireRule }}</text>
      </view>
    </view>

    <!-- 未登录 -->
    <view v-if="!logged" class="pb-card login-card">
      <view class="login-tip">登录后即可查看会员卡余额、次数与消费流水</view>
      <wd-button type="primary" block @click="login">手动登录</wd-button>
    </view>

    <template v-else>
      <view class="filter-row">
        <view
          v-for="tab in tabs"
          :key="tab.value"
          class="filter-item"
          :class="{ active: filter === tab.value }"
          @click="filter = tab.value"
        >{{ tab.label }}</view>
      </view>

      <view v-if="loading" class="pb-empty">加载中…</view>
      <view v-else-if="filtered.length === 0" class="pb-empty">
        还没有会员卡，去卡商城逛逛吧～
      </view>

      <view
        v-for="card in filtered"
        :key="card.id"
        class="pb-card card-item"
        :class="{ inactive: card.status === 'EXPIRED' || card.status === 'REFUNDED' }"
        hover-class="pb-press"
        @click="openDetail(card)"
      >
        <view class="card-head">
          <view class="card-name">{{ cardName(card) }}</view>
          <view class="pb-tag" :class="statusClass(card.status)">
            {{ STATUS_LABELS[card.status] || card.status }}
          </view>
        </view>
        <view class="card-meta">
          {{ card.cardType === 'STORED_VALUE' ? '储值卡' : '次卡' }} ·
          {{ card.openSource === 'OFFLINE' ? '线下开卡' : '线上购卡' }}
        </view>

        <view v-if="card.cardType === 'STORED_VALUE'" class="card-balance">
          <view class="balance-main">
            <text class="balance-label">余额</text>
            <text class="balance-symbol">¥</text>
            <text class="balance-num">{{ fenToYuan(totalBalance(card)) }}</text>
          </view>
          <view class="balance-sub">
            本金 ¥{{ fenToYuan(card.principalBalance) }} · 赠送金 ¥{{ fenToYuan(card.bonusBalance) }}
          </view>
        </view>
        <view v-else class="card-balance">
          <view class="balance-main">
            <text class="balance-label">剩余次数</text>
            <text class="balance-num">{{ card.remainTimes }}</text>
            <text class="balance-unit">次</text>
          </view>
          <view class="balance-sub">{{ applicableText(card) }}</view>
        </view>

        <view class="card-foot">
          <view class="card-expire">有效期：{{ expireText(card) }}</view>
          <view class="card-link">查看流水 ›</view>
        </view>
      </view>
    </template>
  </view>
</template>

<script setup lang="ts">
/** C-504 我的会员卡：各状态卡列表 → 卡详情/流水 */
import { ref, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import {
  customerApi,
  type CardTemplate,
  type CardPolicy,
  type CustomerCard,
  type ServiceItem
} from '@/api/customer'
import { fenToYuan } from '@/utils/format'
import { silentLogin, getToken } from '@/utils/auth'

const STATUS_LABELS: Record<string, string> = {
  NORMAL: '正常',
  FROZEN: '已冻结',
  EXPIRED: '已过期',
  REFUNDED: '已退卡'
}

type CardFilter = 'ALL' | 'STORED_VALUE' | 'TIMES'

const tabs: { value: CardFilter; label: string }[] = [
  { value: 'ALL', label: '全部' },
  { value: 'STORED_VALUE', label: '储值卡' },
  { value: 'TIMES', label: '次卡' }
]

const logged = ref(false)
const loading = ref(true)
const filter = ref<CardFilter>('ALL')
const cards = ref<CustomerCard[]>([])
const templates = ref<CardTemplate[]>([])
const services = ref<ServiceItem[]>([])
const policy = ref<CardPolicy | null>(null)

const filtered = computed(() =>
  filter.value === 'ALL'
    ? cards.value
    : cards.value.filter(c => c.cardType === filter.value)
)

const templateMap = computed(() => {
  const map: Record<string, CardTemplate> = {}
  for (const t of templates.value) map[String(t.id)] = t
  return map
})

const serviceMap = computed(() => {
  const map: Record<string, string> = {}
  for (const s of services.value) map[String(s.id)] = s.name
  return map
})

function cardName(card: CustomerCard) {
  if (card.templateName) return card.templateName
  const tpl = templateMap.value[String(card.templateId)]
  if (tpl) return tpl.name
  return card.cardType === 'STORED_VALUE' ? '储值会员卡' : '次卡'
}

function totalBalance(card: CustomerCard) {
  return Number(card.principalBalance || 0) + Number(card.bonusBalance || 0)
}

function statusClass(status: string) {
  if (status === 'NORMAL') return 'status-normal'
  if (status === 'FROZEN') return 'status-frozen'
  if (status === 'EXPIRED') return 'status-expired'
  return 'status-refunded'
}

function expireText(card: CustomerCard) {
  return card.expireAt ? `至 ${String(card.expireAt).replace('T', ' ')}` : '永久有效'
}

function applicableText(card: CustomerCard) {
  if (!card.applicableServiceIds || !card.applicableServiceIds.trim()) return '适用全部门店服务'
  try {
    const ids = JSON.parse(card.applicableServiceIds) as (string | number)[]
    if (!ids || ids.length === 0) return '适用全部门店服务'
    const names = ids.map(id => serviceMap.value[String(id)] || `服务#${id}`)
    return `适用：${names.join('、')}`
  } catch {
    return '适用指定服务'
  }
}

onShow(refresh)

async function refresh() {
  customerApi
    .cardPolicy()
    .then(res => {
      policy.value = res
    })
    .catch(() => {})
  if (!getToken()) {
    logged.value = false
    cards.value = []
    loading.value = false
    return
  }
  loading.value = true
  try {
    const [cardList, tplList, svcList] = await Promise.all([
      customerApi.myCards(),
      customerApi.cardMallList().catch(() => [] as CardTemplate[]),
      customerApi.serviceList().catch(() => [] as ServiceItem[])
    ])
    cards.value = cardList
    templates.value = tplList
    services.value = svcList
    logged.value = true
  } catch {
    loadedFallback()
  } finally {
    loading.value = false
  }
}

/** 拉取失败（如 token 失效且静默重登失败）：回到未登录态，供手动登录重试 */
function loadedFallback() {
  if (!getToken()) {
    logged.value = false
    cards.value = []
  }
}

async function login() {
  const ok = await silentLogin()
  if (!ok) {
    uni.showToast({ title: '登录失败，请确认后端已启动', icon: 'none' })
    return
  }
  await refresh()
}

function goMall() {
  uni.navigateTo({ url: '/pages/customer/card/index' })
}

function openDetail(card: CustomerCard) {
  uni.navigateTo({ url: `/pages/customer/card/detail?cardId=${card.id}` })
}
</script>

<style lang="scss" scoped>
.my-card-page { padding-bottom: 48rpx; }

.hero-card {
  position: relative; overflow: hidden; padding: 36rpx 32rpx;
  border-radius: $pb-radius-card;
  background: linear-gradient(150deg, #ffe3ec 0%, #fff1e0 100%);
  box-shadow: $pb-shadow-card;
}
.hero-title { font-size: 38rpx; font-weight: 700; color: $pb-text; }
.hero-sub { font-size: 24rpx; color: #b08a72; margin-top: 10rpx; }
.hero-link {
  position: absolute; right: 28rpx; top: 34rpx;
  font-size: 24rpx; color: $pb-primary-deep;
  background: rgba(255, 255, 255, 0.85);
  padding: 8rpx 22rpx; border-radius: $pb-radius-pill;
}

.login-card { margin-top: 24rpx; text-align: center; }
.login-tip { font-size: 26rpx; color: $pb-text-sub; margin-bottom: 24rpx; }
.policy-card { margin-top: 20rpx; padding: 24rpx 28rpx; }
.policy-title { font-size: 28rpx; font-weight: 700; color: $pb-text; margin-bottom: 12rpx; }
.policy-row { display: flex; gap: 16rpx; font-size: 24rpx; line-height: 1.7; margin-top: 8rpx; }
.policy-k { flex-shrink: 0; color: $pb-primary-deep; font-weight: 600; }
.policy-v { flex: 1; color: $pb-text-sub; white-space: pre-wrap; }

.filter-row { display: flex; gap: 16rpx; margin: 28rpx 4rpx 20rpx; }
.filter-item {
  padding: 10rpx 32rpx; border-radius: $pb-radius-pill;
  font-size: 26rpx; color: $pb-text-sub; background: #fff;
  box-shadow: $pb-shadow-card;
}
.filter-item.active {
  color: #fff; font-weight: 600;
  background: linear-gradient(135deg, $pb-primary 0%, $pb-primary-deep 100%);
}

.card-item { margin-bottom: 22rpx; padding: 28rpx; }
.card-item.inactive { opacity: 0.55; }
.card-head { display: flex; align-items: center; justify-content: space-between; }
.card-name { flex: 1; min-width: 0; font-size: 32rpx; font-weight: 700; color: $pb-text; margin-right: 16rpx; }
.card-meta { font-size: 22rpx; color: $pb-text-sub; margin-top: 8rpx; }

.status-normal { background: $pb-mint-light; color: #2e9e77; }
.status-frozen { background: $pb-cheese-light; color: #a4762a; }
.status-expired { background: #f1e9e2; color: $pb-text-sub; }
.status-refunded { background: #fdecec; color: #c0392b; }

.card-balance {
  margin-top: 20rpx; padding: 20rpx 22rpx;
  background: $pb-bg; border-radius: 20rpx;
}
.balance-main { display: flex; align-items: baseline; }
.balance-label { font-size: 24rpx; color: $pb-text-sub; margin-right: 12rpx; }
.balance-symbol { font-size: 26rpx; font-weight: 700; color: $pb-primary-deep; }
.balance-num { font-size: 48rpx; font-weight: 800; color: $pb-primary-deep; line-height: 1.2; }
.balance-unit { font-size: 24rpx; color: $pb-text-sub; margin-left: 6rpx; }
.balance-sub { font-size: 22rpx; color: $pb-text-sub; margin-top: 8rpx; line-height: 1.6; }

.card-foot {
  display: flex; align-items: center; justify-content: space-between;
  margin-top: 20rpx; padding-top: 18rpx; border-top: 1rpx solid #fbf0e6;
}
.card-expire { font-size: 22rpx; color: $pb-text-sub; }
.card-link { font-size: 24rpx; color: $pb-primary-deep; }
</style>
