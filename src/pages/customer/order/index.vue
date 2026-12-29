<template>
  <view class="pb-page order-page">
    <!-- C-701 Tab：全部 / 待支付 / 已完成 / 已取消 -->
    <view class="tab-row">
      <view
        v-for="t in tabs"
        :key="t.value"
        class="tab-item"
        :class="{ active: tab === t.value }"
        @click="switchTab(t.value)"
      >{{ t.label }}</view>
    </view>
    <view class="type-row">
      <view
        v-for="ty in typeOptions"
        :key="ty.value"
        class="type-item"
        :class="{ active: orderType === ty.value }"
        @click="switchType(ty.value)"
      >{{ ty.label }}</view>
    </view>

    <view v-if="loading && list.length === 0" class="pb-empty">加载中…</view>
    <view v-else-if="!loading && list.length === 0" class="pb-empty">暂无相关订单</view>

    <view
      v-for="item in list"
      :key="item.id"
      class="pb-card order-card"
      hover-class="pb-press"
      @click="goDetail(item)"
    >
      <view class="order-head">
        <view class="order-type">{{ item.orderTypeLabel || orderTypeLabel(item.orderType) }}</view>
        <view class="pb-tag" :class="statusClass(item.status)">{{ statusLabel(item.status) }}</view>
      </view>
      <view class="order-no">订单号：{{ item.orderNo }}</view>
      <view class="order-lines">
        <view v-for="(line, idx) in snapshotLines(item)" :key="idx" class="order-line">{{ line }}</view>
      </view>
      <view class="order-foot">
        <view class="order-amount">
          <text class="amount-label">实付</text>
          <text class="amount-num">¥{{ fenToYuan(item.payAmount) }}</text>
          <text v-if="Number(item.refundedAmount || 0) > 0" class="amount-refund">已退 ¥{{ fenToYuan(item.refundedAmount) }}</text>
        </view>
        <view class="order-ops" @click.stop>
          <button
            v-if="item.status === 'UNPAID' && item.payMethod === 'WECHAT'"
            class="pay-btn"
            :disabled="payingId === item.id"
            @click="pay(item)"
          >{{ payingId === item.id ? '支付中…' : '去支付' }}</button>
          <view class="detail-link" @click="goDetail(item)">详情 ›</view>
        </view>
      </view>
    </view>

    <view v-if="list.length > 0 && loadingMore" class="pb-empty">加载中…</view>
    <view v-else-if="noMore && list.length > 0" class="list-end">— 没有更多了 —</view>
  </view>
</template>

<script setup lang="ts">
/** C-701 统一订单中心：全部/待支付/已完成/已取消 tab + 类型筛选 + 分页 */
import { ref } from 'vue'
import { onShow, onReachBottom } from '@dcloudio/uni-app'
import {
  customerApi,
  type CustomerOrderView,
  type PrepayResult
} from '@/api/customer'
import { fenToYuan } from '@/utils/format'

const tabs = [
  { value: 'ALL', label: '全部' },
  { value: 'UNPAID', label: '待支付' },
  { value: 'DONE', label: '已完成' },
  { value: 'CANCELED', label: '已取消' }
]
const typeOptions = [
  { value: '', label: '全部类型' },
  { value: 'APPOINTMENT', label: '服务预约' },
  { value: 'BOARDING', label: '寄养' },
  { value: 'CARD_PURCHASE', label: '购卡' }
]

const STATUS_LABELS: Record<string, string> = {
  UNPAID: '待支付',
  PAID: '已支付',
  FINISHED: '已完成',
  CANCELED: '已取消',
  REFUNDED: '已退款'
}
const PAY_LABELS: Record<string, string> = {
  WECHAT: '微信支付',
  CARD_BALANCE: '储值卡余额',
  CARD_TIMES: '次卡扣次',
  PAY_AT_STORE: '到店支付'
}
const TYPE_LABELS: Record<string, string> = {
  APPOINTMENT: '服务预约',
  BOARDING: '寄养预订',
  CARD_PURCHASE: '会员卡购买',
  SUPPLEMENT: '补差价',
  CASHIER: '收银订单'
}

const tab = ref('ALL')
const orderType = ref('')
const loading = ref(true)
const loadingMore = ref(false)
const list = ref<CustomerOrderView[]>([])
const total = ref(0)
const pageNum = ref(1)
const pageSize = 10
const noMore = ref(false)
const payingId = ref('')

function statusLabel(status?: string | null) {
  return status ? STATUS_LABELS[status] || status : '—'
}
function statusClass(status?: string | null) {
  if (status === 'UNPAID') return 'tag-unpaid'
  if (status === 'PAID') return 'tag-paid'
  if (status === 'FINISHED') return 'tag-done'
  if (status === 'REFUNDED') return 'tag-refund'
  return 'tag-canceled'
}
function orderTypeLabel(type?: string | null) {
  return type ? TYPE_LABELS[type] || type : '订单'
}
function payLabel(method?: string | null) {
  return method ? PAY_LABELS[method] || method : '—'
}

/** 各订单类型快照摘要 */
function snapshotLines(item: CustomerOrderView): string[] {
  const s = item.snapshot || {}
  if (item.orderType === 'APPOINTMENT') {
    const lines: string[] = []
    const svc = [s.serviceName, s.petName].filter(Boolean).join(' · ')
    if (svc) lines.push(svc)
    if (s.appointDate) {
      lines.push(`预约时间：${s.appointDate} ${s.startTime || ''}${s.endTime ? '~' + s.endTime : ''}`)
    }
    if (s.staffName) lines.push(`技师：${s.staffName}`)
    return lines.length ? lines : ['服务预约订单']
  }
  if (item.orderType === 'BOARDING') {
    const lines: string[] = []
    if (s.roomTypeName) lines.push(`房型：${s.roomTypeName}`)
    if (s.checkInDate && s.checkOutDate) {
      lines.push(`寄养日期：${s.checkInDate} 至 ${s.checkOutDate}${s.nights ? `（${s.nights} 晚）` : ''}`)
    }
    const pets = Array.isArray(s.petNames) && s.petNames.length
      ? s.petNames.join('、')
      : s.petCount ? `共 ${s.petCount} 只` : ''
    if (pets) lines.push(`宠物：${pets}`)
    return lines.length ? lines : ['寄养预订订单']
  }
  if (item.orderType === 'CARD_PURCHASE') {
    const lines: string[] = []
    if (s.cardName) lines.push(`卡种：${s.cardName}`)
    if (s.scene === 'CARD_OPEN_OFFLINE') lines.push('线下开卡')
    else if (s.scene === 'CARD_RECHARGE') lines.push('线下充值')
    return lines.length ? lines : ['会员卡订单']
  }
  if (s.serviceName) return [String(s.serviceName)]
  return ['订单信息以详情为准']
}

async function load(reset = false) {
  if (reset) {
    pageNum.value = 1
    noMore.value = false
    loading.value = true
  } else {
    loadingMore.value = true
  }
  try {
    const res = await customerApi.orderList({
      tab: tab.value,
      orderType: orderType.value || undefined,
      pageNum: pageNum.value,
      pageSize
    })
    total.value = Number(res?.total || 0)
    const rows = res?.list || []
    list.value = reset ? rows : [...list.value, ...rows]
    noMore.value = list.value.length >= total.value || rows.length < pageSize
  } catch {
    if (reset) {
      list.value = []
      total.value = 0
    }
  } finally {
    loading.value = false
    loadingMore.value = false
  }
}

function switchTab(value: string) {
  if (tab.value === value) return
  tab.value = value
  load(true)
}
function switchType(value: string) {
  if (orderType.value === value) return
  orderType.value = value
  load(true)
}

onShow(() => load(true))
onReachBottom(() => {
  if (loading.value || loadingMore.value || noMore.value) return
  pageNum.value += 1
  load(false)
})

function goDetail(item: CustomerOrderView) {
  uni.navigateTo({ url: `/pages/customer/order/detail?orderId=${item.id}` })
}

async function pay(item: CustomerOrderView) {
  if (payingId.value) return
  payingId.value = item.id
  try {
    const prepay = await customerApi.prepay(item.id)
    if (prepay.mock) {
      await customerApi.mockPaySuccess(item.id)
    } else {
      await requestWxPayment(prepay)
    }
    uni.showToast({ title: '支付成功', icon: 'success' })
    await load(true)
  } catch (e) {
    if ((e as Error)?.message === '支付未完成') {
      uni.showToast({ title: '支付未完成，请稍后重试', icon: 'none' })
    }
  } finally {
    payingId.value = ''
  }
}

function requestWxPayment(p: PrepayResult): Promise<void> {
  return new Promise((resolve, reject) => {
    // #ifdef MP-WEIXIN
    uni.requestPayment({
      provider: 'wxpay',
      orderInfo: '',
      timeStamp: p.timeStamp,
      nonceStr: p.nonceStr,
      package: p.package,
      signType: p.signType,
      paySign: p.paySign,
      success: () => resolve(),
      fail: () => reject(new Error('支付未完成'))
    } as UniApp.RequestPaymentOptions)
    // #endif
    // #ifndef MP-WEIXIN
    reject(new Error('支付未完成'))
    // #endif
  })
}
</script>

<style lang="scss" scoped>
.order-page { padding-bottom: 48rpx; }
.tab-row { display: flex; gap: 14rpx; margin-bottom: 16rpx; }
.tab-item {
  flex: 1; text-align: center; padding: 14rpx 0; border-radius: $pb-radius-pill;
  font-size: 26rpx; color: $pb-text-sub; background: #fff; box-shadow: $pb-shadow-card;
}
.tab-item.active {
  color: #fff; font-weight: 600;
  background: linear-gradient(135deg, $pb-primary 0%, $pb-primary-deep 100%);
}
.type-row { display: flex; gap: 12rpx; margin-bottom: 20rpx; flex-wrap: wrap; }
.type-item {
  padding: 6rpx 22rpx; border-radius: $pb-radius-pill; font-size: 22rpx;
  color: $pb-text-sub; background: #fff; border: 1rpx solid #f3e3d8;
}
.type-item.active { color: $pb-primary-deep; border-color: $pb-primary; font-weight: 600; background: $pb-pink-light; }

.order-card { margin-bottom: 20rpx; padding: 24rpx 28rpx; }
.order-head { display: flex; align-items: center; justify-content: space-between; }
.order-type { font-size: 30rpx; font-weight: 700; color: $pb-text; }
.order-no { font-size: 22rpx; color: $pb-text-sub; margin-top: 8rpx; }
.order-lines { margin-top: 12rpx; }
.order-line { font-size: 24rpx; color: $pb-text; line-height: 1.8; }
.order-foot {
  display: flex; align-items: center; justify-content: space-between;
  margin-top: 16rpx; padding-top: 16rpx; border-top: 1rpx solid #fbf0e6;
}
.order-amount { display: flex; align-items: baseline; gap: 8rpx; }
.amount-label { font-size: 22rpx; color: $pb-text-sub; }
.amount-num { font-size: 34rpx; font-weight: 700; color: $pb-primary-deep; }
.amount-refund { font-size: 20rpx; color: #c0392b; margin-left: 6rpx; }
.order-ops { display: flex; align-items: center; gap: 16rpx; }
.pay-btn {
  background: linear-gradient(135deg, $pb-primary 0%, $pb-primary-deep 100%);
  color: #fff; font-size: 24rpx; font-weight: 600; border: none;
  border-radius: $pb-radius-pill; line-height: 56rpx; padding: 0 28rpx; margin: 0;
}
.pay-btn::after { border: none; }
.pay-btn[disabled] { opacity: 0.6; }
.detail-link { font-size: 24rpx; color: $pb-text-sub; }
.list-end { text-align: center; font-size: 22rpx; color: $pb-text-sub; padding: 20rpx 0; }
.pb-tag { font-size: 20rpx; padding: 4rpx 16rpx; border-radius: $pb-radius-pill; }
.tag-unpaid { background: $pb-cheese-light; color: #a4762a; }
.tag-paid { background: $pb-sky-light; color: #3a86d4; }
.tag-done { background: $pb-mint-light; color: #2e9e77; }
.tag-refund { background: #fdecec; color: #c0392b; }
.tag-canceled { background: #f2f2f2; color: #999; }
</style>
