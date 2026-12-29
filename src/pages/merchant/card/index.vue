<template>
  <view class="page">
    <view class="head-title">会员卡查询</view>
    <view class="head-sub">输入顾客手机号 / 昵称 / 手机尾号，查询持卡余额与流水</view>

    <view class="search-card">
      <input
        v-model="keyword"
        class="search-input"
        placeholder="手机号 / 昵称 / 手机尾号"
        confirm-type="search"
        @confirm="search"
      />
      <wd-button size="small" type="primary" :loading="searching" @click="search">查询</wd-button>
    </view>

    <view v-if="searching" class="empty">加载中…</view>
    <view v-else-if="searched && customers.length === 0" class="empty">未找到匹配的顾客</view>

    <view v-for="c in customers" :key="c.id" class="card customer-card" @click="openDetail(c)">
      <view class="customer-head">
        <view class="c-name">{{ c.nickname || '顾客' }}</view>
        <view class="c-tail">尾号 {{ c.phoneTail || '—' }}</view>
      </view>
      <view class="c-meta">
        <text v-if="c.phone">📱 {{ c.phone }}</text>
        <text v-if="c.lastVisitAt" class="muted">上次到店 {{ fmtDate(c.lastVisitAt) }}</text>
      </view>
    </view>

    <!-- 客户详情 + 持卡摘要 -->
    <view v-if="detailLoading" class="empty">正在加载客户详情…</view>
    <template v-else-if="detail">
      <view class="card detail-card">
        <view class="detail-head">
          <view class="d-name">{{ detail.nickname || '顾客' }}</view>
          <view class="mini-link" @click="closeDetail">收起</view>
        </view>
        <view class="d-row"><text class="d-k">手机号</text><text class="d-v">{{ detail.phone || '—' }}（尾号 {{ detail.phoneTail || '—' }}）</text></view>
        <view class="d-row"><text class="d-k">状态</text><text class="d-v">{{ detail.status || '—' }}</text></view>
        <view v-if="detail.lastVisitAt" class="d-row"><text class="d-k">上次到店</text><text class="d-v">{{ fmtDate(detail.lastVisitAt) }}</text></view>
        <view v-if="(detail.pets || []).length > 0" class="d-row">
          <text class="d-k">宠物</text>
          <text class="d-v">{{ detail.pets?.map(p => p.name).join('、') }}</text>
        </view>
        <view v-if="(detail.pets || []).some(p => p.temperamentNote)" class="temperament">
          <view v-for="p in (detail.pets || []).filter(p => p.temperamentNote)" :key="p.id">
            ⚠️ {{ p.name }}：{{ p.temperamentNote }}
          </view>
        </view>
      </view>

      <view class="section-title">持卡（{{ (detail.cards || []).length }} 张）</view>
      <view v-if="(detail.cards || []).length === 0" class="empty small">该顾客暂未持有会员卡</view>

      <view v-for="card in detail.cards || []" :key="card.id" class="card card-item">
        <view class="card-top">
          <view class="card-name">{{ card.templateName || (card.cardType === 'STORED_VALUE' ? '储值卡' : '次卡') }}</view>
          <view class="badge" :class="cardStatusClass(card.status)">{{ cardStatusLabel(card.status) }}</view>
        </view>
        <view v-if="card.cardType === 'STORED_VALUE'" class="card-balance">
          余额 ¥{{ fenToYuan(totalBalance(card)) }}
          <text class="sub">（本金 ¥{{ fenToYuan(card.principalBalance) }} · 赠送金 ¥{{ fenToYuan(card.bonusBalance) }}）</text>
        </view>
        <view v-else class="card-balance">
          剩余 {{ card.remainTimes }} 次
        </view>
        <view class="card-meta">
          {{ card.openSource === 'OFFLINE' ? '线下开卡' : '线上购卡' }} · 有效期：{{ card.expireAt ? fmtDate(card.expireAt) : '永久有效' }}
        </view>
        <view class="card-actions">
          <wd-button size="small" plain :loading="txLoadingId === card.id" @click="toggleTransactions(card)">
            {{ expandedCardId === card.id ? '收起流水' : '查看流水' }}
          </wd-button>
        </view>

        <view v-if="expandedCardId === card.id" class="tx-panel">
          <view v-if="txLoadingId === card.id" class="empty small">流水加载中…</view>
          <view v-else-if="txForbidden" class="empty small">当前账号无权查看卡流水（需店长及以上权限）</view>
          <view v-else-if="(transactions[card.id] || []).length === 0" class="empty small">暂无流水</view>
          <view v-for="tx in transactions[card.id] || []" :key="tx.id" class="tx-item">
            <view class="tx-head">
              <text class="tx-type">{{ transLabel(tx.transType) }}</text>
              <text class="tx-time">{{ fmtDateTime(tx.createdAt) }}</text>
            </view>
            <view class="tx-change">
              <text v-if="Number(tx.principalChange) !== 0">本金 {{ signedYuan(tx.principalChange) }}</text>
              <text v-if="Number(tx.bonusChange) !== 0"> 赠送金 {{ signedYuan(tx.bonusChange) }}</text>
              <text v-if="Number(tx.timesChange) !== 0"> 次数 {{ Number(tx.timesChange) > 0 ? '+' : '' }}{{ tx.timesChange }}</text>
            </view>
            <view class="tx-after">
              操作后：本金 ¥{{ fenToYuan(tx.principalAfter) }} · 赠送金 ¥{{ fenToYuan(tx.bonusAfter) }} · 次数 {{ tx.timesAfter }}
            </view>
            <view v-if="tx.remark" class="tx-remark">备注：{{ tx.remark }}</view>
          </view>
        </view>
      </view>
    </template>
  </view>
</template>

<script setup lang="ts">
/** 商家端 B-M4 会员卡查询：客户检索 → 持卡摘要 → 卡流水（只读，流水需店长权限） */
import { ref } from 'vue'
import {
  merchantApi,
  type MerchantCustomerSummary,
  type MerchantCustomerDetail,
  type MerchantCustomerCard,
  type MerchantCardTransaction
} from '@/api/merchant'
import { fenToYuan } from '@/utils/format'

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
const CARD_STATUS_LABELS: Record<string, string> = {
  NORMAL: '正常',
  FROZEN: '已冻结',
  EXPIRED: '已过期',
  REFUNDED: '已退卡'
}

const keyword = ref('')
const searching = ref(false)
const searched = ref(false)
const customers = ref<MerchantCustomerSummary[]>([])

const detailLoading = ref(false)
const detail = ref<MerchantCustomerDetail | null>(null)

const expandedCardId = ref('')
const txLoadingId = ref('')
const transactions = ref<Record<string, MerchantCardTransaction[]>>({})
const txForbidden = ref(false)

function fmtDate(value?: string | null) {
  return value ? String(value).replace('T', ' ').substring(0, 10) : '—'
}
function fmtDateTime(value?: string | null) {
  return value ? String(value).replace('T', ' ').substring(5, 16) : ''
}
function signedYuan(v?: string | number | null) {
  const n = Number(v || 0)
  return `${n > 0 ? '+' : ''}¥${fenToYuan(n)}`
}
function totalBalance(card: MerchantCustomerCard) {
  return Number(card.principalBalance || 0) + Number(card.bonusBalance || 0)
}
function cardStatusLabel(s?: string | null) {
  return s ? CARD_STATUS_LABELS[s] || s : '—'
}
function cardStatusClass(s?: string | null) {
  if (s === 'NORMAL') return 'st-normal'
  if (s === 'FROZEN') return 'st-frozen'
  if (s === 'REFUNDED') return 'st-refund'
  return 'st-done'
}
function transLabel(t?: string | null) {
  return t ? TRANS_LABELS[t] || t : '流水'
}

async function search() {
  const kw = keyword.value.trim()
  if (!kw) {
    // 空关键词返回门店客户列表（后端支持空关键词分页浏览）
  }
  searching.value = true
  detail.value = null
  closeTransactions()
  try {
    const res = await merchantApi.customerList(kw, 1, 20)
    customers.value = res?.list || []
    searched.value = true
  } catch {
    customers.value = []
    searched.value = true
  } finally {
    searching.value = false
  }
}

async function openDetail(c: MerchantCustomerSummary) {
  closeTransactions()
  detail.value = null
  detailLoading.value = true
  try {
    detail.value = await merchantApi.customerDetail(c.id)
  } catch {
    detail.value = null
  } finally {
    detailLoading.value = false
  }
}

function closeDetail() {
  detail.value = null
  closeTransactions()
}

function closeTransactions() {
  expandedCardId.value = ''
  txLoadingId.value = ''
  transactions.value = {}
  txForbidden.value = false
}

async function toggleTransactions(card: MerchantCustomerCard) {
  if (expandedCardId.value === card.id) {
    closeTransactions()
    return
  }
  closeTransactions()
  expandedCardId.value = card.id
  if (transactions.value[card.id]) return
  txLoadingId.value = card.id
  try {
    const list = await merchantApi.cardTransactions(card.id)
    transactions.value = { ...transactions.value, [card.id]: list || [] }
  } catch (e) {
    const code = (e as { code?: number })?.code
    // 10003=无权访问（流水仅店长及以上）
    txForbidden.value = code === 10003
    transactions.value = { ...transactions.value, [card.id]: [] }
  } finally {
    txLoadingId.value = ''
  }
}
</script>

<style scoped>
.page { padding: 24rpx; padding-bottom: 80rpx; }
.head-title { font-size: 34rpx; font-weight: 700; color: #222; }
.head-sub { font-size: 22rpx; color: #999; margin: 8rpx 0 20rpx; line-height: 1.5; }
.search-card { display: flex; align-items: center; gap: 16rpx; background: #fff; border-radius: 16rpx; padding: 20rpx; margin-bottom: 20rpx; }
.search-input { flex: 1; background: #f5f6f7; border-radius: 12rpx; padding: 18rpx 22rpx; font-size: 26rpx; color: #222; }

.card { background: #fff; border-radius: 16rpx; padding: 24rpx; margin-bottom: 18rpx; }
.customer-card { padding: 24rpx; }
.customer-head { display: flex; justify-content: space-between; align-items: center; }
.c-name { font-size: 28rpx; font-weight: 700; color: #222; }
.c-tail { font-size: 22rpx; color: #ff7d9c; background: #fff0f5; padding: 4rpx 14rpx; border-radius: 999rpx; }
.c-meta { display: flex; justify-content: space-between; gap: 16rpx; margin-top: 10rpx; font-size: 24rpx; color: #444; }
.muted { color: #999; }

.detail-card { border: 2rpx solid #ffe3ec; }
.detail-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10rpx; }
.d-name { font-size: 30rpx; font-weight: 700; color: #222; }
.mini-link { font-size: 24rpx; color: #ff7d9c; }
.d-row { display: flex; justify-content: space-between; gap: 16rpx; font-size: 24rpx; line-height: 1.9; }
.d-k { color: #888; flex-shrink: 0; }
.d-v { color: #222; text-align: right; word-break: break-all; }
.temperament { margin-top: 12rpx; background: #fff7e6; color: #a15c00; border-radius: 12rpx; padding: 14rpx 18rpx; font-size: 24rpx; line-height: 1.6; }

.section-title { font-size: 26rpx; font-weight: 700; color: #333; margin: 16rpx 4rpx 12rpx; }
.card-top { display: flex; justify-content: space-between; align-items: center; }
.card-name { font-size: 28rpx; font-weight: 700; color: #222; }
.badge { font-size: 22rpx; padding: 4rpx 14rpx; border-radius: 999rpx; }
.st-normal { background: #e6f7f0; color: #2e9e77; }
.st-frozen { background: #fff7e6; color: #a15c00; }
.st-refund { background: #fdecec; color: #c0392b; }
.st-done { background: #f2f2f2; color: #888; }
.card-balance { font-size: 28rpx; font-weight: 700; color: #ff7d9c; margin-top: 12rpx; }
.card-balance .sub { font-size: 22rpx; font-weight: 400; color: #888; }
.card-meta { font-size: 22rpx; color: #888; margin-top: 8rpx; }
.card-actions { margin-top: 16rpx; display: flex; justify-content: flex-end; }
.tx-panel { margin-top: 16rpx; border-top: 1rpx solid #f0f0f0; padding-top: 12rpx; }
.tx-item { background: #f9f9f9; border-radius: 12rpx; padding: 16rpx 18rpx; margin-top: 10rpx; }
.tx-head { display: flex; justify-content: space-between; }
.tx-type { font-size: 24rpx; font-weight: 600; color: #222; }
.tx-time { font-size: 22rpx; color: #999; }
.tx-change { font-size: 24rpx; color: #333; margin-top: 6rpx; }
.tx-after { font-size: 22rpx; color: #888; margin-top: 6rpx; }
.tx-remark { font-size: 22rpx; color: #999; margin-top: 4rpx; }

.empty { text-align: center; color: #999; font-size: 24rpx; padding: 50rpx 0; }
.empty.small { padding: 20rpx 0; }
</style>
