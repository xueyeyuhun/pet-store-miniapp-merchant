<template>
  <view class="pb-page order-detail-page">
    <view v-if="loading" class="pb-empty">加载中…</view>
    <view v-else-if="!order" class="pb-empty">订单不存在或无权查看</view>

    <template v-else>
      <!-- 状态头部 -->
      <view class="status-card">
        <view class="status-title">{{ statusLabel(order.status) }}</view>
        <view class="status-sub">{{ statusHint(order) }}</view>
        <view class="status-amount">
          <text class="amount-label">实付金额</text>
          <text class="amount-num">¥{{ fenToYuan(order.payAmount) }}</text>
        </view>
        <view v-if="order.status === 'UNPAID' && order.payMethod === 'WECHAT'" class="pay-wrap">
          <button class="pay-btn" :disabled="paying" @click="pay">
            {{ paying ? '支付中…' : '去支付' }}
          </button>
        </view>
      </view>

      <!-- 订单基础信息 -->
      <view class="pb-card info-card">
        <view class="card-title">订单信息</view>
        <view class="info-row"><text class="k">订单类型</text><text class="v">{{ order.orderTypeLabel || typeLabel(order.orderType) }}</text></view>
        <view class="info-row"><text class="k">订单号</text><text class="v">{{ order.orderNo }}</text></view>
        <view class="info-row"><text class="k">支付方式</text><text class="v">{{ payLabel(order.payMethod) }}</text></view>
        <view v-if="order.createdAt" class="info-row"><text class="k">下单时间</text><text class="v">{{ fmtDateTime(order.createdAt) }}</text></view>
        <view v-if="order.paidAt" class="info-row"><text class="k">支付时间</text><text class="v">{{ fmtDateTime(order.paidAt) }}</text></view>
        <view v-if="order.finishedAt" class="info-row"><text class="k">完成时间</text><text class="v">{{ fmtDateTime(order.finishedAt) }}</text></view>
        <view v-if="order.canceledAt" class="info-row"><text class="k">取消时间</text><text class="v">{{ fmtDateTime(order.canceledAt) }}</text></view>
      </view>

      <!-- 金额构成 -->
      <view class="pb-card info-card">
        <view class="card-title">金额构成</view>
        <view class="info-row"><text class="k">原价</text><text class="v">¥{{ fenToYuan(order.originalAmount || order.payAmount) }}</text></view>
        <view class="info-row"><text class="k">优惠金额</text><text class="v">-¥{{ fenToYuan(order.discountAmount || 0) }}</text></view>
        <view class="info-row"><text class="k">实付金额</text><text class="v strong">¥{{ fenToYuan(order.payAmount) }}</text></view>
        <view class="info-row"><text class="k">已退金额</text><text class="v refund">¥{{ fenToYuan(order.refundedAmount || 0) }}</text></view>
        <view v-if="Number(order.refundableAmount || 0) > 0" class="info-row">
          <text class="k">可退金额</text><text class="v">¥{{ fenToYuan(order.refundableAmount) }}</text>
        </view>
      </view>

      <!-- 快照明细 -->
      <view v-if="snapshotRows.length > 0" class="pb-card info-card">
        <view class="card-title">{{ snapshotTitle }}</view>
        <view v-for="(row, idx) in snapshotRows" :key="idx" class="info-row">
          <text class="k">{{ row.k }}</text><text class="v">{{ row.v }}</text>
        </view>
      </view>

      <!-- C-702 支付/退款流水 -->
      <view class="pb-card info-card">
        <view class="card-title">支付 / 退款流水</view>
        <view v-if="(order.paymentRecords || []).length === 0" class="empty-line">暂无流水记录</view>
        <view v-for="rec in order.paymentRecords || []" :key="rec.id" class="record-item">
          <view class="record-top">
            <text class="record-type" :class="{ refund: isRefundRecord(rec) }">{{ recordTypeLabel(rec.recordType) }}</text>
            <text class="record-amount" :class="{ refund: isRefundRecord(rec) }">
              {{ isRefundRecord(rec) ? '-' : '+' }}¥{{ fenToYuan(rec.amount) }}
            </text>
          </view>
          <view class="record-meta">
            {{ payLabel(rec.payMethod) }} · {{ fmtDateTime(rec.createdAt) }}
          </view>
          <view v-if="rec.outRefundNo" class="record-meta">退款单号：{{ rec.outRefundNo }}</view>
          <view v-if="rec.remark" class="record-meta">备注：{{ rec.remark }}</view>
        </view>
      </view>

      <!-- 关联业务单 -->
      <view v-if="relatedText" class="related-wrap">
        <wd-button type="primary" block @click="goRelated">{{ relatedText }}</wd-button>
      </view>
    </template>
  </view>
</template>

<script setup lang="ts">
/** C-702 订单详情：状态/金额构成/业务快照/支付退款流水/关联业务单；N-5 退款通知落地页 */
import { ref, computed } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import {
  customerApi,
  type CustomerOrderDetail,
  type PaymentRecordView,
  type PrepayResult
} from '@/api/customer'
import { fenToYuan } from '@/utils/format'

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
  PAY_AT_STORE: '到店支付',
  CASH: '现金',
  POS: 'POS 刷卡',
  MIXED: '组合支付'
}
const TYPE_LABELS: Record<string, string> = {
  APPOINTMENT: '服务预约',
  BOARDING: '寄养预订',
  CARD_PURCHASE: '会员卡购买',
  SUPPLEMENT: '补差价',
  CASHIER: '收银订单'
}
const RECORD_TYPE_LABELS: Record<string, string> = {
  PAY: '支付',
  REFUND: '退款',
  COLLECT: '到店收款',
  RECHARGE: '充值'
}

const orderId = ref('')
const loading = ref(true)
const paying = ref(false)
const order = ref<CustomerOrderDetail | null>(null)

function statusLabel(status?: string | null) {
  return status ? STATUS_LABELS[status] || status : '—'
}
function typeLabel(type?: string | null) {
  return type ? TYPE_LABELS[type] || type : '订单'
}
function payLabel(method?: string | null) {
  return method ? PAY_LABELS[method] || method : '—'
}
function recordTypeLabel(type?: string | null) {
  return type ? RECORD_TYPE_LABELS[type] || type : '流水'
}
function isRefundRecord(rec: PaymentRecordView) {
  return rec.recordType === 'REFUND'
}
function statusHint(o: CustomerOrderDetail) {
  if (o.status === 'UNPAID') return o.payMethod === 'WECHAT' ? '请尽快完成支付，超时订单将自动取消' : '请于到店时完成支付'
  if (o.status === 'PAID') return o.orderType === 'BOARDING' ? '已支付，请按约定日期携宠物到店办理入住' : '已支付，等待门店提供服务'
  if (o.status === 'FINISHED') return '服务已完成，感谢您的光临'
  if (o.status === 'REFUNDED') return '款项已按支付渠道原路退回'
  return '订单已取消'
}
function fmtDateTime(value?: string | null) {
  return value ? value.replace('T', ' ').substring(0, 16) : '—'
}

const snapshotTitle = computed(() => {
  const type = order.value?.orderType
  if (type === 'APPOINTMENT') return '预约信息'
  if (type === 'BOARDING') return '寄养信息'
  if (type === 'CARD_PURCHASE') return '会员卡信息'
  return '业务明细'
})

const snapshotRows = computed<{ k: string; v: string }[]>(() => {
  const o = order.value
  if (!o) return []
  const s = (o.snapshot || {}) as Record<string, any>
  const rows: { k: string; v: string }[] = []
  const push = (k: string, v: any) => {
    if (v !== undefined && v !== null && String(v).trim() !== '') rows.push({ k, v: String(v) })
  }
  if (o.orderType === 'APPOINTMENT') {
    push('服务项目', s.serviceName)
    push('宠物', s.petName)
    push('体型', s.sizeType)
    push('预约日期', s.appointDate)
    if (s.startTime) push('预约时段', `${s.startTime}${s.endTime ? ' ~ ' + s.endTime : ''}`)
    push('服务时长', s.durationMinutes ? `${s.durationMinutes} 分钟` : '')
    push('技师', s.staffName)
    push('预约单号', s.appointNo)
    push('备注', s.remark)
  } else if (o.orderType === 'BOARDING') {
    push('房型', s.roomTypeName)
    if (s.checkInDate || s.checkOutDate) push('寄养日期', `${s.checkInDate || '—'} 至 ${s.checkOutDate || '—'}`)
    push('晚数', s.nights ? `${s.nights} 晚` : '')
    push('日价', s.dailyPrice ? `¥${fenToYuan(s.dailyPrice)}` : '')
    push('宠物数量', s.petCount ? `${s.petCount} 只` : '')
    if (Array.isArray(s.petNames) && s.petNames.length) push('宠物', s.petNames.join('、'))
    push('寄养单号', s.boardingNo)
    push('特殊交代', s.specialNote)
  } else if (o.orderType === 'CARD_PURCHASE') {
    push('卡种名称', s.cardName)
    push('卡类型', s.cardType === 'STORED_VALUE' ? '储值卡' : s.cardType === 'TIMES' ? '次卡' : s.cardType)
    if (s.scene === 'CARD_OPEN_OFFLINE') push('业务场景', '线下开卡')
    else if (s.scene === 'CARD_RECHARGE') push('业务场景', '线下充值')
    else push('业务场景', '线上购卡')
    push('本金', s.principalAmount ? `¥${fenToYuan(s.principalAmount)}` : '')
    push('赠送金', s.bonusAmount ? `¥${fenToYuan(s.bonusAmount)}` : '')
    push('次数', s.totalTimes ? `${s.totalTimes} 次` : '')
  } else {
    Object.keys(s).forEach(key => {
      const v = s[key]
      if (typeof v !== 'object' && v !== null && v !== undefined && String(v).trim() !== '') {
        push(key, v)
      }
    })
  }
  return rows
})

const relatedText = computed(() => {
  const page = order.value?.relatedPage
  if (!page) return ''
  if (page.includes('appointment')) return '查看关联预约'
  if (page.includes('boarding')) return '查看关联寄养单'
  if (page.includes('card')) return '查看关联会员卡'
  return '查看关联业务单'
})

async function load() {
  if (!orderId.value) {
    loading.value = false
    return
  }
  loading.value = true
  try {
    order.value = await customerApi.orderDetail(orderId.value)
  } catch {
    order.value = null
  } finally {
    loading.value = false
  }
}

onLoad(async (query?: Record<string, string | undefined>) => {
  // N-5 落地：pages/customer/order/detail?orderId=xxx（兼容 id 参数）
  orderId.value = query?.orderId || query?.id || ''
  await load()
})

function goRelated() {
  const page = order.value?.relatedPage
  if (!page) return
  const url = page.startsWith('/') ? page : `/${page}`
  uni.navigateTo({
    url,
    fail: () => {
      // 关联页若是 tabBar 页（如首页），navigateTo 失败改用 switchTab
      uni.switchTab({ url, fail: () => uni.showToast({ title: '页面暂不可用', icon: 'none' }) })
    }
  })
}

async function pay() {
  const o = order.value
  if (!o || paying.value) return
  paying.value = true
  try {
    const prepay = await customerApi.prepay(o.id)
    if (prepay.mock) {
      await customerApi.mockPaySuccess(o.id)
    } else {
      await requestWxPayment(prepay)
    }
    uni.showToast({ title: '支付成功', icon: 'success' })
    await load()
  } catch (e) {
    if ((e as Error)?.message === '支付未完成') {
      uni.showToast({ title: '支付未完成，请稍后重试', icon: 'none' })
    }
  } finally {
    paying.value = false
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
.order-detail-page { padding-bottom: 64rpx; }
.status-card {
  padding: 36rpx 32rpx; border-radius: $pb-radius-card; margin-bottom: 20rpx;
  background: linear-gradient(150deg, #ffe3ec 0%, #fff1e0 100%);
  box-shadow: $pb-shadow-card;
}
.status-title { font-size: 38rpx; font-weight: 700; color: $pb-text; }
.status-sub { font-size: 24rpx; color: #b08a72; margin-top: 8rpx; }
.status-amount { margin-top: 20rpx; display: flex; align-items: baseline; gap: 12rpx; }
.status-amount .amount-label { font-size: 24rpx; color: $pb-text-sub; }
.status-amount .amount-num { font-size: 48rpx; font-weight: 800; color: $pb-primary-deep; }
.pay-wrap { margin-top: 24rpx; }
.pay-btn {
  width: 100%; background: linear-gradient(135deg, $pb-primary 0%, $pb-primary-deep 100%);
  color: #fff; font-size: 28rpx; font-weight: 600; border: none;
  border-radius: $pb-radius-pill; line-height: 80rpx;
}
.pay-btn::after { border: none; }
.pay-btn[disabled] { opacity: 0.6; }

.info-card { margin-bottom: 20rpx; padding: 24rpx 28rpx; }
.card-title { font-size: 28rpx; font-weight: 700; color: $pb-text; margin-bottom: 12rpx; }
.info-row { display: flex; justify-content: space-between; gap: 20rpx; font-size: 24rpx; line-height: 1.9; }
.info-row .k { color: $pb-text-sub; flex-shrink: 0; }
.info-row .v { color: $pb-text; text-align: right; word-break: break-all; }
.info-row .v.strong { color: $pb-primary-deep; font-weight: 700; }
.info-row .v.refund { color: #c0392b; }
.empty-line { font-size: 24rpx; color: $pb-text-sub; text-align: center; padding: 16rpx 0; }

.record-item { background: $pb-bg; border-radius: 16rpx; padding: 18rpx 20rpx; margin-top: 12rpx; }
.record-top { display: flex; align-items: center; justify-content: space-between; }
.record-type { font-size: 26rpx; font-weight: 600; color: $pb-text; }
.record-amount { font-size: 28rpx; font-weight: 700; color: #2e9e77; }
.record-type.refund, .record-amount.refund { color: #c0392b; }
.record-meta { font-size: 22rpx; color: $pb-text-sub; margin-top: 6rpx; line-height: 1.6; word-break: break-all; }
.related-wrap { margin-top: 28rpx; }
</style>
