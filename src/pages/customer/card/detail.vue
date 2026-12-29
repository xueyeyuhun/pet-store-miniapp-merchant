<template>
  <view class="pb-page card-detail-page">
    <view v-if="loading" class="pb-empty">加载中…</view>
    <view v-else-if="!card" class="pb-empty">会员卡不存在或无权查看</view>

    <template v-else>
      <!-- 卡片概览 -->
      <view class="hero-card" :class="{ inactive: card.status === 'EXPIRED' || card.status === 'REFUNDED' }">
        <view class="hero-head">
          <view class="hero-name">{{ cardName }}</view>
          <view class="pb-tag" :class="statusClass(card.status)">
            {{ STATUS_LABELS[card.status] || card.status }}
          </view>
        </view>

        <view v-if="card.cardType === 'STORED_VALUE'" class="hero-balance">
          <view class="hero-balance-label">可用余额（元）</view>
          <view class="hero-amount">¥{{ fenToYuan(totalBalance) }}</view>
          <view class="hero-split">
            <view class="split-item">
              <view class="split-label">本金</view>
              <view class="split-value">¥{{ fenToYuan(card.principalBalance) }}</view>
            </view>
            <view class="split-item">
              <view class="split-label">赠送金</view>
              <view class="split-value">¥{{ fenToYuan(card.bonusBalance) }}</view>
            </view>
          </view>
        </view>
        <view v-else class="hero-balance">
          <view class="hero-balance-label">剩余次数</view>
          <view class="hero-amount">{{ card.remainTimes }} <text class="hero-amount-unit">次</text></view>
          <view class="hero-desc">{{ applicableText }}</view>
        </view>

        <view class="hero-info">
          <view class="hero-row"><text class="hero-k">卡类型</text><text class="hero-v">{{ card.cardType === 'STORED_VALUE' ? '储值卡' : '次卡' }}</text></view>
          <view class="hero-row"><text class="hero-k">开卡来源</text><text class="hero-v">{{ card.openSource === 'OFFLINE' ? '线下开卡' : '线上购卡' }}</text></view>
          <view class="hero-row"><text class="hero-k">有效期</text><text class="hero-v">{{ expireText }}</text></view>
          <view class="hero-row"><text class="hero-k">卡号</text><text class="hero-v">{{ card.id }}</text></view>
        </view>
      </view>

      <!-- 流水（append-only 只读） -->
      <view class="pb-section-title">📒 卡流水<text class="pb-section-sub">按时间倒序，只读</text></view>
      <view v-if="txLoading" class="pb-empty">加载中…</view>
      <view v-else-if="transactions.length === 0" class="pb-empty">暂无流水记录</view>
      <view v-for="tx in transactions" :key="tx.id" class="pb-card tx-item">
        <view class="tx-head">
          <view class="tx-type">{{ transLabel(tx.transType) }}</view>
          <view class="tx-time">{{ fmtTime(tx.createdAt) }}</view>
        </view>
        <view class="tx-changes">
          <text v-if="Number(tx.principalChange) !== 0" class="change" :class="Number(tx.principalChange) > 0 ? 'in' : 'out'">
            本金 {{ signedYuan(tx.principalChange) }}
          </text>
          <text v-if="Number(tx.bonusChange) !== 0" class="change" :class="Number(tx.bonusChange) > 0 ? 'in' : 'out'">
            赠送金 {{ signedYuan(tx.bonusChange) }}
          </text>
          <text v-if="Number(tx.timesChange) !== 0" class="change" :class="Number(tx.timesChange) > 0 ? 'in' : 'out'">
            次数 {{ Number(tx.timesChange) > 0 ? '+' : '' }}{{ tx.timesChange }}
          </text>
          <text v-if="isNoChange(tx)" class="change plain">{{ transLabel(tx.transType) }}</text>
        </view>
        <view class="tx-after">
          操作后：本金 ¥{{ fenToYuan(tx.principalAfter) }} · 赠送金 ¥{{ fenToYuan(tx.bonusAfter) }} · 次数 {{ tx.timesAfter }}
        </view>
        <view v-if="tx.remark" class="tx-remark">备注：{{ tx.remark }}</view>
        <view v-if="tx.orderId || tx.operatorStaffId" class="tx-ref">
          <text v-if="tx.orderId">订单 {{ tx.orderId }}</text>
          <text v-if="tx.orderId && tx.operatorStaffId"> · </text>
          <text v-if="tx.operatorStaffId">员工 {{ tx.operatorStaffId }}</text>
        </view>
      </view>
    </template>
  </view>
</template>

<script setup lang="ts">
/** C-504 卡详情 + 流水查询（只读 append-only，越权由后端校验） */
import { ref, computed } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import {
  customerApi,
  type CardTemplate,
  type CardTransaction,
  type CustomerCard,
  type ServiceItem
} from '@/api/customer'
import { fenToYuan } from '@/utils/format'

const STATUS_LABELS: Record<string, string> = {
  NORMAL: '正常',
  FROZEN: '已冻结',
  EXPIRED: '已过期',
  REFUNDED: '已退卡'
}

const TRANS_LABELS: Record<string, string> = {
  OPEN: '开卡',
  RECHARGE: '充值',
  CONSUME: '消费',
  REFUND_BACK: '消费回退',
  ADJUST: '人工调整',
  CARD_REFUND: '退卡',
  FREEZE: '冻结',
  UNFREEZE: '解冻'
}

const loading = ref(true)
const txLoading = ref(true)
const cardId = ref('')
const card = ref<CustomerCard | null>(null)
const cardName = ref('会员卡')
const transactions = ref<CardTransaction[]>([])
const applicableText = ref('')

const totalBalance = computed(() =>
  card.value ? Number(card.value.principalBalance || 0) + Number(card.value.bonusBalance || 0) : 0
)
const expireText = computed(() =>
  card.value?.expireAt ? `至 ${String(card.value.expireAt).replace('T', ' ')}` : '永久有效'
)

function statusClass(status: string) {
  if (status === 'NORMAL') return 'status-normal'
  if (status === 'FROZEN') return 'status-frozen'
  if (status === 'EXPIRED') return 'status-expired'
  return 'status-refunded'
}

function transLabel(type: string) {
  return TRANS_LABELS[type] || type
}

function fmtTime(value: string) {
  return value ? String(value).replace('T', ' ') : ''
}

function signedYuan(fen: string | number) {
  const n = Number(fen) || 0
  return `${n > 0 ? '+' : '-'}¥${fenToYuan(Math.abs(n))}`
}

function isNoChange(tx: CardTransaction) {
  return Number(tx.principalChange) === 0 && Number(tx.bonusChange) === 0 && Number(tx.timesChange) === 0
}

onLoad(async (query) => {
  cardId.value = String(query?.cardId || '')
  if (!cardId.value) {
    loading.value = false
    txLoading.value = false
    return
  }
  try {
    const [cards, templates, services] = await Promise.all([
      customerApi.myCards(),
      customerApi.cardMallList().catch(() => [] as CardTemplate[]),
      customerApi.serviceList().catch(() => [] as ServiceItem[])
    ])
    card.value = cards.find(c => String(c.id) === cardId.value) || null
    if (card.value) {
      const tpl = templates.find(t => String(t.id) === String(card.value!.templateId))
      cardName.value = card.value.templateName
        || tpl?.name
        || (card.value.cardType === 'STORED_VALUE' ? '储值会员卡' : '次卡')
      applicableText.value = resolveApplicable(card.value, services)
    }
  } catch {
    card.value = null
  } finally {
    loading.value = false
  }
  if (!card.value) {
    txLoading.value = false
    return
  }
  try {
    transactions.value = await customerApi.cardTransactions(cardId.value)
  } catch {
    transactions.value = []
  } finally {
    txLoading.value = false
  }
})

function resolveApplicable(c: CustomerCard, services: ServiceItem[]) {
  if (!c.applicableServiceIds || !c.applicableServiceIds.trim()) return '适用全部门店服务'
  try {
    const ids = JSON.parse(c.applicableServiceIds) as (string | number)[]
    if (!ids || ids.length === 0) return '适用全部门店服务'
    const map: Record<string, string> = {}
    for (const s of services) map[String(s.id)] = s.name
    return `适用：${ids.map(id => map[String(id)] || `服务#${id}`).join('、')}`
  } catch {
    return '适用指定服务'
  }
}
</script>

<style lang="scss" scoped>
.card-detail-page { padding-bottom: 48rpx; }

.hero-card {
  padding: 32rpx;
  border-radius: $pb-radius-card;
  background: linear-gradient(150deg, #ffe3ec 0%, #fff1e0 100%);
  box-shadow: $pb-shadow-card;
}
.hero-card.inactive { opacity: 0.6; }
.hero-head { display: flex; align-items: center; justify-content: space-between; }
.hero-name { flex: 1; min-width: 0; font-size: 34rpx; font-weight: 700; color: $pb-text; margin-right: 16rpx; }

.status-normal { background: $pb-mint-light; color: #2e9e77; }
.status-frozen { background: $pb-cheese-light; color: #a4762a; }
.status-expired { background: #f1e9e2; color: $pb-text-sub; }
.status-refunded { background: #fdecec; color: #c0392b; }

.hero-balance { margin-top: 26rpx; }
.hero-balance-label { font-size: 24rpx; color: #b08a72; }
.hero-amount { font-size: 64rpx; font-weight: 800; color: $pb-primary-deep; line-height: 1.25; }
.hero-amount-unit { font-size: 26rpx; font-weight: 500; color: $pb-text-sub; }
.hero-desc { font-size: 24rpx; color: #b08a72; margin-top: 8rpx; }

.hero-split { display: flex; gap: 20rpx; margin-top: 18rpx; }
.split-item {
  flex: 1; background: rgba(255, 255, 255, 0.8);
  border-radius: 20rpx; padding: 16rpx 20rpx;
}
.split-label { font-size: 22rpx; color: $pb-text-sub; }
.split-value { font-size: 30rpx; font-weight: 700; color: $pb-text; margin-top: 4rpx; }

.hero-info {
  margin-top: 24rpx; padding: 16rpx 20rpx;
  background: rgba(255, 255, 255, 0.8); border-radius: 20rpx;
}
.hero-row { display: flex; justify-content: space-between; padding: 10rpx 0; font-size: 24rpx; }
.hero-k { color: $pb-text-sub; flex-shrink: 0; margin-right: 24rpx; }
.hero-v { color: $pb-text; text-align: right; word-break: break-all; }

.tx-item { margin-bottom: 20rpx; padding: 24rpx 28rpx; }
.tx-head { display: flex; align-items: center; justify-content: space-between; }
.tx-type { font-size: 28rpx; font-weight: 700; color: $pb-text; }
.tx-time { font-size: 22rpx; color: $pb-text-sub; }
.tx-changes { display: flex; flex-wrap: wrap; gap: 12rpx; margin-top: 14rpx; }
.change {
  font-size: 26rpx; font-weight: 600;
  padding: 4rpx 16rpx; border-radius: $pb-radius-pill;
}
.change.in { background: $pb-mint-light; color: #2e9e77; }
.change.out { background: $pb-pink-light; color: $pb-primary-deep; }
.change.plain { background: #f1e9e2; color: $pb-text-sub; }
.tx-after { font-size: 22rpx; color: $pb-text-sub; margin-top: 14rpx; line-height: 1.6; }
.tx-remark { font-size: 22rpx; color: $pb-text; margin-top: 6rpx; line-height: 1.6; }
.tx-ref { font-size: 22rpx; color: $pb-text-sub; margin-top: 6rpx; line-height: 1.6; }
</style>
