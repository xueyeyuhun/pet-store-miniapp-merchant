<template>
  <view class="pb-page appointment-list-page">
    <!-- C-310 我的预约：待服务 / 已完成 / 已取消（含爽约） -->
    <view class="tab-row">
      <view
        v-for="tab in tabs"
        :key="tab.value"
        class="tab-item"
        :class="{ active: activeTab === tab.value }"
        hover-class="pb-press"
        @click="switchTab(tab.value)"
      >{{ tab.label }}</view>
    </view>

    <view v-if="loading" class="pb-empty">加载中…</view>
    <view v-else-if="list.length === 0" class="pb-empty">暂无预约记录</view>

    <view v-for="item in list" :key="item.id" class="pb-card appt-card">
      <view class="appt-head">
        <view class="appt-service">{{ item.serviceName }}</view>
        <view class="pb-tag" :class="statusClass(item.status)">{{ statusLabel(item.status) }}</view>
      </view>
      <view class="appt-meta">
        <view>预约单号：{{ item.appointNo }}</view>
        <view>时间：{{ item.appointDate }} {{ item.startTime }}-{{ item.endTime }}</view>
        <view>宠物：{{ item.petName }}{{ item.sizeType ? `（${item.sizeType}）` : '' }}</view>
        <view>技师：{{ item.staffName || '门店安排' }}</view>
        <view>金额：<text class="price">¥{{ fenToYuan(item.price) }}</text> · 支付：{{ payLabel(item.payMethod) }}</view>
        <view v-if="item.remark">备注：{{ item.remark }}</view>
        <view v-if="Number(item.rescheduleCount || 0) > 0" class="reschedule-count">
          已改期 {{ item.rescheduleCount }} 次（每单最多 2 次）
        </view>
      </view>
      <view v-if="item.status === 'BOOKED'" class="appt-actions">
        <button class="action-btn ghost" @click="openReschedule(item)">申请改期</button>
        <button class="action-btn danger" @click="cancelBooking(item)">取消预约</button>
      </view>
    </view>

    <!-- C-310 申请改期弹层 -->
    <view v-if="rescheduleTarget" class="mask" @click.self="closeReschedule">
      <view class="dialog">
        <view class="dialog-title">申请改期</view>
        <view class="dialog-sub">
          {{ rescheduleTarget.serviceName }}（{{ rescheduleTarget.petName }}）
          <view>原时间：{{ rescheduleTarget.appointDate }} {{ rescheduleTarget.startTime }}</view>
        </view>

        <view class="field-label">选择新日期</view>
        <scroll-view scroll-x class="date-scroll" :show-scrollbar="false">
          <view class="date-list">
            <view
              v-for="d in dateOptions"
              :key="d.date"
              class="date-item"
              :class="{ selected: targetDate === d.date }"
              @click="selectTargetDate(d.date)"
            >
              <view class="date-week">{{ d.weekLabel }}</view>
              <view class="date-day">{{ d.dayLabel }}</view>
            </view>
          </view>
        </scroll-view>

        <view class="field-label">选择新时段</view>
        <view v-if="slotsLoading" class="hint">正在查询可约时段…</view>
        <view v-else-if="slots.length === 0" class="hint">当日暂无可约时段，请更换日期</view>
        <view v-else class="slot-grid">
          <view
            v-for="slot in slots"
            :key="slot"
            class="slot-item"
            :class="{ selected: targetSlot === slot }"
            @click="targetSlot = slot"
          >{{ slot }}</view>
        </view>

        <view class="field-label">改期说明（选填）</view>
        <textarea
          v-model="rescheduleReason"
          class="reason-input"
          maxlength="200"
          placeholder="如：临时有事需要调整时间"
        />

        <view class="dialog-actions">
          <button class="btn ghost" @click="closeReschedule">取消</button>
          <button class="btn primary" :disabled="submitting" @click="submitReschedule">
            {{ submitting ? '提交中…' : '提交改期' }}
          </button>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
/** C-310 我的预约列表 + 取消/改期（改期窗口内直接改期，窗口外进待办中心审批） */
import { ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import {
  customerApi,
  type CustomerAppointmentView,
  type PrepayResult,
  type StoreHome
} from '@/api/customer'
import { fenToYuan } from '@/utils/format'

type TabValue = 'UNDONE' | 'DONE' | 'CANCELED'

const tabs: { value: TabValue; label: string }[] = [
  { value: 'UNDONE', label: '待服务' },
  { value: 'DONE', label: '已完成' },
  { value: 'CANCELED', label: '已取消' }
]

const PAY_LABELS: Record<string, string> = {
  WECHAT: '微信支付',
  PAY_AT_STORE: '到店支付',
  CARD_BALANCE: '会员卡余额',
  CARD_TIMES: '会员卡扣次'
}

const STATUS_LABELS: Record<string, string> = {
  BOOKED: '待服务',
  ARRIVED: '已到店',
  IN_SERVICE: '服务中',
  DONE: '已完成',
  CANCELED: '已取消',
  NO_SHOW: '爽约'
}

const activeTab = ref<TabValue>('UNDONE')
const loading = ref(true)
const list = ref<CustomerAppointmentView[]>([])
const storeHome = ref<StoreHome | null>(null)

// ===== 改期弹层 =====
const rescheduleTarget = ref<CustomerAppointmentView | null>(null)
const dateOptions = ref<{ date: string; weekLabel: string; dayLabel: string }[]>([])
const targetDate = ref('')
const targetSlot = ref('')
const slots = ref<string[]>([])
const slotsLoading = ref(false)
const rescheduleReason = ref('')
const submitting = ref(false)

function statusLabel(status: string) {
  return STATUS_LABELS[status] || status
}

function statusClass(status: string) {
  if (status === 'BOOKED') return 'tag-booked'
  if (status === 'ARRIVED' || status === 'IN_SERVICE') return 'tag-in'
  if (status === 'DONE') return 'tag-done'
  if (status === 'NO_SHOW') return 'tag-noshow'
  return 'tag-canceled'
}

function payLabel(method?: string | null) {
  return method ? (PAY_LABELS[method] || method) : '—'
}

function fmtDate(d: Date) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function buildDateOptions(days: number) {
  const week = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
  const out: { date: string; weekLabel: string; dayLabel: string }[] = []
  const today = new Date()
  for (let i = 0; i < Math.max(days, 1); i++) {
    const d = new Date(today)
    d.setDate(today.getDate() + i)
    out.push({
      date: fmtDate(d),
      weekLabel: i === 0 ? '今天' : week[d.getDay()],
      dayLabel: `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    })
  }
  return out
}

async function loadList() {
  loading.value = true
  try {
    list.value = await customerApi.appointmentList(activeTab.value)
  } catch {
    list.value = []
  } finally {
    loading.value = false
  }
}

function switchTab(tab: TabValue) {
  if (activeTab.value === tab) return
  activeTab.value = tab
  loadList()
}

async function cancelBooking(item: CustomerAppointmentView) {
  if (submitting.value) return
  try {
    await new Promise<void>((resolve, reject) => {
      uni.showModal({
        title: '取消预约',
        content: `确认取消 ${item.appointDate} ${item.startTime} 的「${item.serviceName}」预约？距预约开始不足门店免费取消时长时将按规则处理。`,
        confirmText: '确认取消',
        success: res => (res.confirm ? resolve() : reject(new Error('cancel'))),
        fail: () => reject(new Error('cancel'))
      })
    })
  } catch {
    return
  }
  submitting.value = true
  try {
    await customerApi.cancelAppointment(item.id)
    uni.showToast({ title: '已取消预约', icon: 'none' })
    await loadList()
  } catch {
    // 请求层已提示
  } finally {
    submitting.value = false
  }
}

async function openReschedule(item: CustomerAppointmentView) {
  if (Number(item.rescheduleCount || 0) >= 2) {
    uni.showToast({ title: '每单限改期 2 次，无法再次改期', icon: 'none' })
    return
  }
  rescheduleTarget.value = item
  targetSlot.value = ''
  rescheduleReason.value = ''
  if (!storeHome.value) {
    storeHome.value = await customerApi.storeHome().catch(() => null)
  }
  const days = storeHome.value?.switches.bookableDays || 14
  dateOptions.value = buildDateOptions(days)
  targetDate.value = dateOptions.value[0]?.date || ''
  await loadSlots()
}

function closeReschedule() {
  rescheduleTarget.value = null
  slots.value = []
}

function selectTargetDate(date: string) {
  if (targetDate.value === date) return
  targetDate.value = date
  targetSlot.value = ''
  loadSlots()
}

async function loadSlots() {
  const item = rescheduleTarget.value
  if (!item || !targetDate.value) {
    slots.value = []
    return
  }
  slotsLoading.value = true
  try {
    const params: { staffId?: string; date: string; serviceItemId: string } = {
      date: targetDate.value,
      serviceItemId: item.serviceItemId
    }
    if (item.staffId) params.staffId = item.staffId
    slots.value = await customerApi.appointmentSlots(params)
  } catch {
    slots.value = []
  } finally {
    slotsLoading.value = false
  }
}

async function submitReschedule() {
  const item = rescheduleTarget.value
  if (!item) return
  if (!targetDate.value) {
    uni.showToast({ title: '请选择改期日期', icon: 'none' })
    return
  }
  if (!targetSlot.value) {
    uni.showToast({ title: '请选择改期时段', icon: 'none' })
    return
  }
  submitting.value = true
  try {
    const payload: { appointDate: string; startTime: string; staffId?: string; reason?: string } = {
      appointDate: targetDate.value,
      startTime: targetSlot.value
    }
    if (item.staffId) payload.staffId = item.staffId
    const reason = rescheduleReason.value.trim()
    if (reason) payload.reason = reason
    const result = await customerApi.rescheduleAppointment(item.id, payload)
    closeReschedule()
    if (result.mode === 'PENDING_APPROVAL') {
      uni.showToast({ title: '已提交改期申请，等待门店确认', icon: 'none' })
    } else {
      const newAppt = result.appointment
      if (newAppt?.orderId && newAppt.orderStatus === 'UNPAID' && newAppt.payMethod === 'WECHAT') {
        await payOrder(newAppt.orderId)
      }
      uni.showToast({ title: '改期成功', icon: 'success' })
    }
    await loadList()
  } catch {
    // 请求层已提示（如「原时段已被占用」）
  } finally {
    submitting.value = false
  }
}

/** 改期后新订单为微信预付且未支付时：发起预付并完成支付 */
async function payOrder(orderId: string) {
  try {
    const prepay = await customerApi.prepay(orderId)
    if (prepay.mock) {
      await customerApi.mockPaySuccess(orderId)
      return
    }
    await requestWxPayment(prepay)
  } catch (e) {
    if ((e as Error)?.message === '支付未完成') {
      uni.showToast({ title: '支付未完成，可稍后联系门店处理', icon: 'none' })
    }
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

onShow(loadList)
</script>

<style lang="scss" scoped>
.appointment-list-page { padding-bottom: 48rpx; }
.tab-row { display: flex; gap: 16rpx; margin-bottom: 20rpx; }
.tab-item {
  flex: 1; text-align: center; padding: 16rpx 0; border-radius: $pb-radius-pill;
  font-size: 26rpx; color: $pb-text-sub; background: #fff; box-shadow: $pb-shadow-card;
}
.tab-item.active {
  color: #fff; font-weight: 600;
  background: linear-gradient(135deg, $pb-primary 0%, $pb-primary-deep 100%);
}
.appt-card { margin-bottom: 20rpx; }
.appt-head { display: flex; align-items: center; justify-content: space-between; }
.appt-service { font-size: 30rpx; font-weight: 700; color: $pb-text; }
.appt-meta { margin-top: 12rpx; font-size: 24rpx; color: $pb-text-sub; line-height: 1.9; }
.appt-meta .price { color: $pb-primary-deep; font-weight: 700; }
.appt-meta .reschedule-count { color: #a4762a; }
.appt-actions { display: flex; gap: 16rpx; margin-top: 18rpx; }
.action-btn {
  flex: 1; font-size: 26rpx; font-weight: 600; border-radius: $pb-radius-pill;
  line-height: 72rpx; border: none;
}
.action-btn::after { border: none; }
.action-btn.ghost { background: $pb-pink-light; color: $pb-primary-deep; }
.action-btn.danger { background: #fff0f0; color: #c0392b; }
.action-btn[disabled] { opacity: 0.6; }
.pb-tag { font-size: 20rpx; padding: 4rpx 16rpx; border-radius: $pb-radius-pill; }
.tag-booked { background: $pb-sky-light; color: #3a86d4; }
.tag-in { background: $pb-mint-light; color: #2e9e77; }
.tag-done { background: $pb-bg; color: $pb-text-sub; }
.tag-canceled { background: #f2f2f2; color: #999; }
.tag-noshow { background: #fff0f0; color: #c0392b; }

.mask {
  position: fixed; inset: 0; z-index: 999; background: rgba(74, 59, 54, 0.45);
  display: flex; align-items: center; justify-content: center;
}
.dialog {
  width: 640rpx; max-height: 84vh; overflow-y: auto;
  background: #fff; border-radius: $pb-radius-card;
  padding: 32rpx 28rpx; box-shadow: $pb-shadow-card;
}
.dialog-title { font-size: 32rpx; font-weight: 700; color: $pb-text; text-align: center; margin-bottom: 12rpx; }
.dialog-sub { font-size: 24rpx; color: $pb-text-sub; line-height: 1.6; margin-bottom: 12rpx; }
.field-label { font-size: 24rpx; color: $pb-text-sub; margin: 16rpx 0 10rpx; }
.date-scroll { width: 100%; }
.date-list { display: flex; }
.date-item {
  flex-shrink: 0; width: 110rpx; padding: 12rpx 0; margin-right: 12rpx;
  text-align: center; border: 2rpx solid #fbf0e6; border-radius: 18rpx;
}
.date-item.selected { border-color: $pb-primary; background: $pb-pink-light; }
.date-week { font-size: 20rpx; color: $pb-text-sub; }
.date-day { font-size: 26rpx; font-weight: 700; margin-top: 4rpx; color: $pb-text; }
.date-item.selected .date-day { color: $pb-primary-deep; }
.hint { font-size: 22rpx; color: $pb-text-sub; padding: 12rpx 0; }
.slot-grid { display: flex; flex-wrap: wrap; }
.slot-item {
  width: calc(25% - 12rpx); margin: 0 16rpx 14rpx 0; padding: 12rpx 0;
  text-align: center; font-size: 24rpx; color: $pb-text;
  border: 2rpx solid #fbf0e6; border-radius: 14rpx; box-sizing: border-box;
}
.slot-item:nth-child(4n) { margin-right: 0; }
.slot-item.selected {
  border-color: $pb-primary; color: #fff; font-weight: 600;
  background: linear-gradient(135deg, $pb-primary 0%, $pb-primary-deep 100%);
}
.reason-input {
  width: 100%; min-height: 110rpx; box-sizing: border-box;
  background: $pb-bg; border-radius: 16rpx; padding: 14rpx 18rpx;
  font-size: 26rpx; color: $pb-text;
}
.dialog-actions { display: flex; gap: 20rpx; margin-top: 24rpx; }
.btn { flex: 1; font-size: 28rpx; border-radius: $pb-radius-pill; line-height: 80rpx; padding: 0; border: none; }
.btn::after { border: none; }
.btn.ghost { background: #f6ece4; color: $pb-text-sub; }
.btn.primary {
  background: linear-gradient(135deg, $pb-primary 0%, $pb-primary-deep 100%);
  color: #fff; font-weight: 600;
}
.btn[disabled] { opacity: 0.7; }
</style>
