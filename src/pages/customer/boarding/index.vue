<template>
  <view class="pb-page boarding-page">
    <view class="toolbar">
      <view class="toolbar-title">我的寄养（共 {{ boardings.length }} 单）</view>
      <view class="toolbar-ops">
        <view class="toolbar-book" hover-class="pb-press" @click="goBook">＋ 预订寄养</view>
        <view class="toolbar-action" hover-class="pb-press" @click="refresh">刷新</view>
      </view>
    </view>

    <view v-if="loading" class="pb-empty">加载中…</view>
    <view v-else-if="boardings.length === 0" class="pb-empty">
      暂无寄养记录
      <view class="empty-book-btn" hover-class="pb-press" @click="goBook">去预订寄养 ›</view>
    </view>

    <view v-for="item in boardings" :key="item.boardingId" class="pb-card boarding-card">
      <view class="boarding-head">
        <view class="room-name">{{ item.roomTypeName || '寄养房型' }}</view>
        <view class="pb-tag" :class="statusClass(item.status)">{{ statusLabel(item.status) }}</view>
      </view>
      <view class="boarding-meta">
        <view>单号：{{ item.boardingNo }}</view>
        <view>宠物：{{ (item.petNames || []).join('、') || `共 ${item.petCount || 0} 只` }}</view>
        <view>日期：{{ item.checkInDate }} 至 {{ item.checkOutDate }}</view>
        <view v-if="item.roomNo">房间：{{ item.roomNo }}</view>
        <view v-if="item.actualCheckInAt">实际入住：{{ formatTime(item.actualCheckInAt) }}</view>
        <view v-if="item.actualCheckOutAt">实际退房：{{ formatTime(item.actualCheckOutAt) }}</view>
        <view v-if="Number(item.overdueDays || 0) > 0" class="overdue">已超期 {{ item.overdueDays }} 天未退房</view>
        <view v-if="item.specialNote" class="note">特殊交代：{{ item.specialNote }}</view>
      </view>
      <view class="boarding-actions">
        <button class="report-btn" :disabled="reportLoadingId === item.boardingId" @click="toggleReports(item)">
          {{ expandedId === item.boardingId ? '收起详情' : '查看详情与日报' }}
        </button>
        <button
          v-if="item.status === 'BOOKED'"
          class="cancel-btn"
          :disabled="cancelingId === item.boardingId"
          @click="onCancel(item)"
        >
          {{ cancelingId === item.boardingId ? '取消中…' : '取消预订' }}
        </button>
      </view>

      <!-- C-603/C-604 展开详情 + 寄养日报：按日期倒序 -->
      <view v-if="expandedId === item.boardingId" class="report-panel">
        <view v-if="detailMap[item.boardingId]" class="detail-box">
          <view class="detail-row">
            <text class="detail-k">订单号</text>
            <text class="detail-v">{{ detailMap[item.boardingId]?.orderNo || '—' }}</text>
          </view>
          <view class="detail-row">
            <text class="detail-k">订单金额</text>
            <text class="detail-v price">¥{{ fenToYuan(detailMap[item.boardingId]?.totalAmount || detailMap[item.boardingId]?.orderAmount) }}</text>
          </view>
          <view class="detail-row">
            <text class="detail-k">订单状态</text>
            <text class="detail-v">{{ orderStatusLabel(detailMap[item.boardingId]?.orderStatus) }} · {{ payLabel(detailMap[item.boardingId]?.payMethod) }}</text>
          </view>
          <view v-if="detailMap[item.boardingId]?.pets?.length" class="detail-row">
            <text class="detail-k">寄养宠物</text>
            <text class="detail-v">{{ (detailMap[item.boardingId]?.pets || []).map(p => p.petNameSnapshot).filter(Boolean).join('、') }}</text>
          </view>
          <view v-if="detailMap[item.boardingId]?.emergencyContactName" class="detail-row">
            <text class="detail-k">紧急联系人</text>
            <text class="detail-v">{{ detailMap[item.boardingId]?.emergencyContactName }} {{ detailMap[item.boardingId]?.emergencyContactPhone }}</text>
          </view>
          <view v-if="detailMap[item.boardingId]?.agreementVersion" class="detail-row">
            <text class="detail-k">寄养协议</text>
            <text class="detail-v">已签署 版本 {{ detailMap[item.boardingId]?.agreementVersion }}</text>
          </view>
          <view v-if="detailMap[item.boardingId]?.orderId" class="detail-link" hover-class="pb-press" @click="goOrderDetail(detailMap[item.boardingId]?.orderId || '')">
            查看订单详情 ›
          </view>
        </view>
        <view class="report-title">📅 寄养日报</view>
        <view v-if="reportLoadingId === item.boardingId" class="report-empty">日报加载中…</view>
        <view v-else-if="(reportsMap[item.boardingId] || []).length === 0" class="report-empty">
          商家暂未发布日报，发布后会即时展示在这里
        </view>
        <view v-for="report in reportsMap[item.boardingId] || []" :key="report.id" class="report-item">
          <view class="report-head">
            <view class="report-date">📅 {{ report.reportDate }}</view>
            <view class="report-time">{{ formatTime(report.publishedAt) }}</view>
          </view>
          <view class="report-status">
            <text class="status-chip" :class="feedClass(report.feedingStatus)">进食：{{ feedLabel(report.feedingStatus) }}</text>
            <text class="status-chip" :class="feedClass(report.stoolStatus)">排便：{{ feedLabel(report.stoolStatus) }}</text>
          </view>
          <view v-if="report.content" class="report-content">{{ report.content }}</view>
          <view v-if="report.statusNote" class="report-note">异常备注：{{ report.statusNote }}</view>
          <view v-if="(report.photoUrls || []).length > 0" class="report-photos">
            <image
              v-for="(url, idx) in report.photoUrls || []"
              :key="idx"
              class="report-photo"
              :src="url"
              mode="aspectFill"
              @click="previewPhotos(report.photoUrls || [], idx)"
            />
          </view>
          <video v-if="report.videoUrl" class="report-video" :src="report.videoUrl" controls />
        </view>
      </view>
    </view>

    <!-- T4.11 订阅引导：拥有在住/待入住寄养单时引导订阅 N-3 日报提醒 -->
    <view v-if="hasActiveBoarding" class="subscribe-box">
      <view class="subscribe-title">🔔 开启寄养日报提醒</view>
      <view class="subscribe-desc">订阅后商家发布日报时将收到微信提醒，订阅消息不可用时自动转为站内信</view>
      <button v-if="subscribeRemain > 0" class="subscribe-btn done" disabled>
        已开启提醒（剩余 {{ subscribeRemain }} 次）
      </button>
      <button v-else class="subscribe-btn" :disabled="subscribeLoading" @click="subscribeReport">
        {{ subscribeLoading ? '处理中…' : '订阅日报提醒' }}
      </button>
      <view v-if="subscriptionTip" class="subscribe-tip">{{ subscriptionTip }}</view>
    </view>
  </view>
</template>

<script setup lang="ts">
/** C-603/C-604 我的寄养 + 寄养日报查看（N-3 落地页）+ N-3 订阅引导 */
import { ref, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import {
  customerApi,
  type BoardingListItem,
  type BoardingDailyReport,
  type BoardingDetail
} from '@/api/customer'
import { fenToYuan } from '@/utils/format'
import { ensurePrivacyAgreed } from '@/utils/privacy'

const loading = ref(true)
const boardings = ref<BoardingListItem[]>([])
const expandedId = ref('')
const reportLoadingId = ref('')
const cancelingId = ref('')
const reportsMap = ref<Record<string, BoardingDailyReport[]>>({})
const detailMap = ref<Record<string, BoardingDetail>>({})

const SUBSCRIBE_SCENES = ['N-3']
const subscribeLoading = ref(false)
const subscribeRemain = ref(0)
const subscriptionTip = ref('')
const subscribeTemplates = ref<Record<string, string>>({})

const hasActiveBoarding = computed(() =>
  boardings.value.some(b => b.status === 'BOOKED' || b.status === 'CHECKED_IN'))

function statusLabel(status: string) {
  const labels: Record<string, string> = {
    BOOKED: '待入住',
    CHECKED_IN: '在住',
    CHECKED_OUT: '已退房',
    CANCELED: '已取消'
  }
  return labels[status] || status
}

function statusClass(status: string) {
  if (status === 'CHECKED_IN') return 'tag-in'
  if (status === 'BOOKED') return 'tag-booked'
  if (status === 'CHECKED_OUT') return 'tag-done'
  return 'tag-canceled'
}

function feedLabel(status?: string | null) {
  const labels: Record<string, string> = { NORMAL: '正常', LESS: '偏少', ABNORMAL: '异常' }
  return status ? (labels[status] || status) : '未填写'
}

function feedClass(status?: string | null) {
  if (status === 'ABNORMAL') return 'abnormal'
  if (status === 'LESS') return 'less'
  return 'normal'
}

function formatTime(value?: string | null) {
  return value ? value.replace('T', ' ').substring(5, 16) : ''
}

const PAY_LABELS: Record<string, string> = { WECHAT: '微信支付', PAY_AT_STORE: '到店支付' }
const ORDER_STATUS_LABELS: Record<string, string> = {
  UNPAID: '待支付',
  PAID: '已支付',
  FINISHED: '已完成',
  CANCELED: '已取消',
  REFUNDED: '已退款'
}
function payLabel(method?: string | null) {
  return method ? PAY_LABELS[method] || method : '—'
}
function orderStatusLabel(status?: string | null) {
  return status ? ORDER_STATUS_LABELS[status] || status : '—'
}

function goBook() {
  if (!ensurePrivacyAgreed()) return
  uni.navigateTo({ url: '/pages/customer/boarding/book' })
}

function goOrderDetail(orderId: string) {
  if (!orderId) return
  uni.navigateTo({ url: `/pages/customer/order/detail?orderId=${orderId}` })
}

/** C-605 取消预订：≥48h 全额退（预付原路）/ <48h 扣首日房费；已入住不可取消 */
function onCancel(item: BoardingListItem) {
  if (cancelingId.value) return
  let content = '确认取消该寄养预订吗？入住前 48 小时取消全额退款；不足 48 小时将扣除首日房费。'
  if (item.orderId) content += '预付订单将原路退款。'
  uni.showModal({
    title: '取消寄养预订',
    content,
    confirmText: '确认取消',
    confirmColor: '#F25E86',
    success: async res => {
      if (!res.confirm) return
      cancelingId.value = item.boardingId
      try {
        await customerApi.cancelBoarding(item.boardingId)
        uni.showToast({ title: '已取消预订', icon: 'success' })
        delete detailMap.value[item.boardingId]
        await refresh()
      } catch {
        // 请求层已提示（已入住不可取消等）
      } finally {
        cancelingId.value = ''
      }
    }
  })
}

async function refresh() {
  loading.value = true
  try {
    boardings.value = await customerApi.myBoardings()
  } catch {
    boardings.value = []
  } finally {
    loading.value = false
  }
}

async function toggleReports(item: BoardingListItem) {
  if (expandedId.value === item.boardingId) {
    expandedId.value = ''
    return
  }
  expandedId.value = item.boardingId
  if (!detailMap.value[item.boardingId]) {
    customerApi
      .boardingDetail(item.boardingId)
      .then(detail => {
        if (detail) detailMap.value = { ...detailMap.value, [item.boardingId]: detail }
      })
      .catch(() => {})
  }
  if (reportsMap.value[item.boardingId]) return
  reportLoadingId.value = item.boardingId
  try {
    const reports = await customerApi.boardingDailyReports(item.boardingId)
    reportsMap.value = { ...reportsMap.value, [item.boardingId]: reports || [] }
  } catch {
    reportsMap.value = { ...reportsMap.value, [item.boardingId]: [] }
  } finally {
    reportLoadingId.value = ''
  }
}

function previewPhotos(urls: string[], current: number) {
  uni.previewImage({ urls, current: urls[current] })
}

/** N-3 订阅引导：小程序拉起订阅弹窗并上报授权额度；非微信端模拟授权 1 次 */
async function subscribeReport() {
  if (subscribeLoading.value) return
  subscribeLoading.value = true
  try {
    let templates = subscribeTemplates.value
    if (!templates || Object.keys(templates).length === 0) {
      templates = (await customerApi.subscribeTemplates()) || {}
      subscribeTemplates.value = templates
    }
    const entries = SUBSCRIBE_SCENES
      .map(scene => ({ scene, templateId: templates[scene] || '' }))
      .filter(entry => !!entry.templateId)
    if (entries.length === 0) {
      uni.showToast({ title: '门店暂未配置订阅消息', icon: 'none' })
      return
    }
    // #ifdef MP-WEIXIN
    {
      const tmplIds = entries.map(entry => entry.templateId)
      const res: Record<string, string> = await new Promise((resolve, reject) => {
        uni.requestSubscribeMessage({
          tmplIds,
          success: result => resolve(result as unknown as Record<string, string>),
          fail: reject
        })
      })
      const accepted = entries.filter(entry => res[entry.templateId] === 'accept')
      if (accepted.length === 0) {
        subscriptionTip.value = '未授权提醒，仍可在消息中心查看站内通知'
        return
      }
      let remain = 0
      for (const entry of accepted) {
        const result = await customerApi.subscribeAuthorize({
          scene: entry.scene,
          templateId: entry.templateId,
          count: 1
        })
        remain += Number(result?.remainCount || 0)
      }
      subscribeRemain.value = remain
      subscriptionTip.value = '已开启提醒，商家发布寄养日报时将微信通知您'
    }
    // #endif
    // #ifndef MP-WEIXIN
    {
      const first = entries[0]
      const result = await customerApi.subscribeAuthorize({
        scene: first.scene,
        templateId: first.templateId,
        count: 1
      })
      subscribeRemain.value = Number(result?.remainCount || 0)
      subscriptionTip.value = '已开启提醒（开发环境模拟授权 1 次）'
    }
    // #endif
  } catch {
    uni.showToast({ title: '订阅授权未完成，可在消息中心查看提醒', icon: 'none' })
  } finally {
    subscribeLoading.value = false
  }
}

onShow(refresh)
</script>

<style lang="scss" scoped>
.boarding-page { padding-bottom: 48rpx; }
.toolbar { display: flex; align-items: center; justify-content: space-between; padding: 8rpx 8rpx 20rpx; }
.toolbar-title { font-size: 24rpx; color: $pb-text-sub; }
.toolbar-ops { display: flex; align-items: center; gap: 24rpx; }
.toolbar-book {
  font-size: 26rpx; color: #fff; font-weight: 600;
  background: linear-gradient(135deg, $pb-primary 0%, $pb-primary-deep 100%);
  padding: 10rpx 24rpx; border-radius: $pb-radius-pill;
}
.toolbar-action {
  font-size: 26rpx; color: $pb-primary-deep; font-weight: 600;
  padding: 12rpx 16rpx; margin: -12rpx -16rpx;
}
.empty-book-btn { margin-top: 16rpx; font-size: 26rpx; color: $pb-primary-deep; font-weight: 600; }
.boarding-card { margin-bottom: 20rpx; }
.boarding-head { display: flex; align-items: center; justify-content: space-between; }
.room-name { font-size: 30rpx; font-weight: 700; color: $pb-text; }
.boarding-meta {
  margin-top: 12rpx; font-size: 24rpx; color: $pb-text-sub; line-height: 1.9;
}
.boarding-meta .overdue { color: #c0392b; font-weight: 600; }
.boarding-meta .note { color: $pb-text; }
.boarding-actions { margin-top: 16rpx; display: flex; gap: 16rpx; }
.report-btn {
  flex: 1; background: $pb-pink-light; color: $pb-primary-deep;
  font-size: 26rpx; font-weight: 600; border-radius: $pb-radius-pill;
  line-height: 72rpx; border: none;
}
.report-btn::after { border: none; }
.cancel-btn {
  width: 220rpx; background: #fff; color: #c0392b;
  font-size: 26rpx; font-weight: 600; border-radius: $pb-radius-pill;
  line-height: 72rpx; border: 1rpx solid #f3c6c1;
}
.cancel-btn::after { border: none; }
.cancel-btn[disabled] { opacity: 0.6; }
.report-panel { margin-top: 16rpx; border-top: 1rpx solid #fbf0e6; padding-top: 16rpx; }
.detail-box {
  background: #fffaf3; border-radius: 16rpx; padding: 18rpx 20rpx; margin-bottom: 18rpx;
}
.detail-row { display: flex; justify-content: space-between; gap: 16rpx; font-size: 24rpx; line-height: 1.9; }
.detail-k { color: $pb-text-sub; flex-shrink: 0; }
.detail-v { color: $pb-text; text-align: right; word-break: break-all; }
.detail-v.price { color: $pb-primary-deep; font-weight: 700; }
.detail-link { margin-top: 10rpx; text-align: right; font-size: 24rpx; color: $pb-primary-deep; font-weight: 600; }
.report-title { font-size: 24rpx; color: $pb-text-sub; font-weight: 600; margin-bottom: 8rpx; }
.report-empty { font-size: 24rpx; color: $pb-text-sub; text-align: center; padding: 16rpx 0; }
.report-item {
  background: $pb-bg; border-radius: 16rpx; padding: 18rpx 20rpx; margin-bottom: 14rpx;
}
.report-head { display: flex; align-items: center; justify-content: space-between; }
.report-date { font-size: 26rpx; font-weight: 600; color: $pb-text; }
.report-time { font-size: 20rpx; color: $pb-text-sub; }
.report-status { display: flex; gap: 12rpx; margin-top: 10rpx; }
.status-chip {
  font-size: 20rpx; padding: 4rpx 14rpx; border-radius: $pb-radius-pill;
  background: $pb-mint-light; color: #2e9e77;
}
.status-chip.less { background: $pb-cheese-light; color: #a4762a; }
.status-chip.abnormal { background: #fff0f0; color: #c0392b; }
.report-content { font-size: 24rpx; color: $pb-text; margin-top: 12rpx; line-height: 1.7; white-space: pre-wrap; }
.report-note { font-size: 22rpx; color: #c0392b; margin-top: 8rpx; }
.report-photos { display: flex; flex-wrap: wrap; gap: 10rpx; margin-top: 12rpx; }
.report-photo { width: 150rpx; height: 150rpx; border-radius: 12rpx; }
.report-video { width: 100%; height: 360rpx; margin-top: 12rpx; border-radius: 12rpx; }
.subscribe-box {
  margin-top: 24rpx; padding: 24rpx; border-radius: 20rpx;
  background: $pb-pink-light; text-align: left;
}
.subscribe-title { font-size: 28rpx; font-weight: 600; color: $pb-text; }
.subscribe-desc { font-size: 22rpx; color: $pb-text-sub; margin: 8rpx 0 16rpx; line-height: 1.5; }
.subscribe-btn {
  width: 100%; padding: 16rpx 0; border-radius: $pb-radius-pill; border: none;
  background: linear-gradient(135deg, $pb-primary 0%, $pb-primary-deep 100%);
  color: #fff; font-size: 28rpx; font-weight: 600;
}
.subscribe-btn::after { border: none; }
.subscribe-btn.done { background: $pb-mint-light; color: #2e9e77; }
.subscribe-btn[disabled] { opacity: 0.8; }
.subscribe-tip { font-size: 22rpx; color: #2e9e77; margin-top: 12rpx; text-align: center; }
.pb-tag {
  font-size: 20rpx; padding: 4rpx 16rpx; border-radius: $pb-radius-pill;
}
.tag-in { background: $pb-mint-light; color: #2e9e77; }
.tag-booked { background: $pb-sky-light; color: #3a86d4; }
.tag-done { background: $pb-bg; color: $pb-text-sub; }
.tag-canceled { background: #f2f2f2; color: #999; }
</style>
