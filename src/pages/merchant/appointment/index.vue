<template>
  <view class="page">
    <!-- 顶部日期栏 -->
    <view class="topbar">
      <picker mode="date" :value="date" @change="onDateChange">
        <view class="date-btn">📅 {{ date }}</view>
      </picker>
      <view class="top-actions">
        <view class="mini-btn" @click="goToday">今天</view>
        <view class="mini-btn primary" @click="refresh">刷新</view>
      </view>
    </view>

    <!-- B-M1 看板 / B-M2 核销 -->
    <view class="mode-tabs">
      <view class="mode-tab" :class="{ active: mode === 'BOARD' }" @click="switchMode('BOARD')">今日预约</view>
      <view class="mode-tab" :class="{ active: mode === 'VERIFY' }" @click="switchMode('VERIFY')">扫码核销</view>
    </view>

    <!-- ============ B-M1 预约看板 ============ -->
    <template v-if="mode === 'BOARD'">
      <scroll-view scroll-x class="status-row">
        <view
          v-for="s in statusFilters"
          :key="s.value"
          class="status-chip"
          :class="{ active: statusFilter === s.value }"
          @click="switchStatus(s.value)"
        >{{ s.label }}</view>
      </scroll-view>

      <view v-if="loading" class="empty">加载中…</view>
      <view v-else-if="appointments.length === 0" class="empty">当日暂无预约</view>

      <view v-for="item in appointments" :key="item.id" class="card">
        <view class="card-head">
          <view class="time">{{ item.startTime }} - {{ item.endTime }}</view>
          <view class="badge" :class="statusClass(item.status)">{{ statusLabel(item.status) }}</view>
        </view>
        <view class="service">{{ item.serviceName || '服务项目' }}<text v-if="item.durationMinutes"> · {{ item.durationMinutes }} 分钟</text></view>
        <view class="meta-row">
          <text class="pet">🐾 {{ item.petName || '—' }}</text>
          <text v-if="item.sizeType" class="size">{{ item.sizeType }}</text>
        </view>
        <view class="meta-row muted">
          <text>顾客：{{ item.customerNickname || '散客' }}</text>
          <!-- B-107 一键拨打：商家端返完整号，真机直接唤起拨号盘 -->
          <text v-if="item.customerPhone" class="phone call" @click="callCustomer(item.customerPhone)">📱 {{ item.customerPhone }} ›拨打</text>
        </view>
        <view class="meta-row muted">
          <text>技师：{{ item.staffName || '—' }}</text>
          <text>预约号：{{ item.appointNo }}</text>
        </view>
        <view v-if="item.payMethod || item.payAmount" class="meta-row muted">
          <text>支付：{{ payLabel(item.payMethod) }} ¥{{ fenToYuan(item.payAmount) }}</text>
          <text v-if="item.orderStatus">订单：{{ orderStatusLabel(item.orderStatus) }}</text>
        </view>
        <!-- C-405 性格提示 -->
        <view v-if="item.temperamentNote" class="temperament">
          ⚠️ 性格提示：{{ item.temperamentNote }}
        </view>
        <view v-if="item.remark" class="remark">备注：{{ item.remark }}</view>

        <view class="actions">
          <wd-button v-if="item.status === 'BOOKED'" size="small" type="primary" @click="transit(item, 'ARRIVED')">到店签到</wd-button>
          <wd-button v-if="item.status === 'ARRIVED'" size="small" type="primary" @click="transit(item, 'IN_SERVICE')">开始服务</wd-button>
          <wd-button v-if="item.status === 'IN_SERVICE'" size="small" type="primary" @click="openDoneDialog(item)">完成服务</wd-button>
          <wd-button v-if="item.status === 'BOOKED'" size="small" plain @click="noShow(item)">标记爽约</wd-button>
          <!-- B-404/B-806 对比照与作品集（仅 DONE，旗舰版） -->
          <wd-button v-if="item.status === 'DONE'" size="small" plain @click="openComparison(item)">对比照/作品集</wd-button>
        </view>
      </view>
    </template>

    <!-- ============ B-M2 扫码核销（手机号后四位核销 + 防串单） ============ -->
    <template v-else>
      <view class="card verify-search">
        <view class="verify-title">核销查询（手机号后四位）</view>
        <view class="verify-sub">扫码不可用时输入顾客手机尾号 + 日期，核对宠物与服务项目后再核销，避免串单</view>
        <view class="verify-row">
          <input
            v-model="phoneTail"
            class="tail-input"
            type="number"
            maxlength="4"
            placeholder="手机号后四位"
          />
          <wd-button size="small" type="primary" :loading="candidateLoading" @click="searchCandidates">查询</wd-button>
        </view>
        <view v-if="searched" class="verify-result-title">
          候选预约（{{ candidates.length }}）
        </view>
        <view v-if="searched && candidates.length === 0" class="empty small">未找到匹配的待核销预约</view>
      </view>

      <view v-for="item in candidates" :key="item.id" class="card">
        <view class="card-head">
          <view class="time">{{ item.startTime }} - {{ item.endTime }} · {{ item.appointDate }}</view>
          <view class="badge" :class="statusClass(item.status)">{{ statusLabel(item.status) }}</view>
        </view>
        <view class="service">{{ item.serviceName || '服务项目' }}</view>
        <view class="meta-row">
          <text class="pet">🐾 {{ item.petName || '—' }}</text>
          <text v-if="item.sizeType" class="size">{{ item.sizeType }}</text>
        </view>
        <view class="meta-row muted">
          <text>顾客：{{ item.customerNickname || '—' }}</text>
          <!-- B-107 一键拨打：核销候选同样可拨号联系 -->
          <text v-if="item.customerPhone" class="phone call" @click="callCustomer(item.customerPhone)">📱 {{ item.customerPhone }} ›拨打</text>
        </view>
        <view class="meta-row muted">
          <text>技师：{{ item.staffName || '—' }}</text>
          <text>尾号：{{ item.customerPhoneTail || '—' }}</text>
        </view>
        <view v-if="item.temperamentNote" class="temperament">
          ⚠️ 性格提示：{{ item.temperamentNote }}
        </view>
        <view class="actions">
          <wd-button v-if="item.status === 'BOOKED'" size="small" type="primary" @click="verifyArrive(item)">核对到店</wd-button>
          <wd-button v-if="item.status === 'ARRIVED'" size="small" type="primary" @click="transitAndReload(item, 'IN_SERVICE')">开始服务</wd-button>
          <wd-button v-if="item.status === 'IN_SERVICE'" size="small" type="primary" @click="openDoneDialog(item)">完成并回填体重</wd-button>
        </view>
      </view>
    </template>

    <!-- 完成服务 + 体重回填弹窗（C-406，可跳过） -->
    <view v-if="doneDialog" class="mask" @click.self="doneDialog = false">
      <view class="dialog">
        <view class="dialog-title">完成服务</view>
        <view class="dialog-sub">{{ doneTarget?.petName || '宠物' }} · {{ doneTarget?.serviceName || '' }}</view>
        <view class="weight-label">本次测量体重（kg，选填，0.1~200）</view>
        <input v-model="weightInput" class="weight-input" type="digit" placeholder="如 4.5，不填则跳过" />
        <view class="dialog-tip">填写后将写入体重记录并同步更新宠物档案</view>
        <view class="dialog-actions">
          <wd-button plain @click="doneDialog = false">取消</wd-button>
          <wd-button plain @click="confirmDone(true)">跳过体重并完成</wd-button>
          <wd-button type="primary" :loading="submitting" @click="confirmDone(false)">确认完成</wd-button>
        </view>
      </view>
    </view>

    <!-- B-404/B-806 对比照 + 作品集弹窗（仅 DONE，旗舰版） -->
    <view v-if="comparisonDialog" class="mask" @click.self="closeComparison">
      <view class="dialog comparison-dialog">
        <view class="dialog-title">对比照 · 作品集</view>
        <view class="dialog-sub">{{ comparisonTarget?.petName || '宠物' }} · {{ comparisonTarget?.serviceName || '' }}</view>

        <view class="weight-label">服务前（最多 3 张）</view>
        <view class="photo-grid">
          <view v-for="(img, i) in beforeList" :key="'b' + i" class="photo-item">
            <image :src="img" mode="aspectFill" class="photo-img" />
            <view class="photo-remove" @click="removePhoto('before', i)">×</view>
          </view>
          <view v-if="beforeList.length < 3" class="photo-add" @click="addPhotos('before')">＋</view>
        </view>

        <view class="weight-label">服务后（最多 3 张）</view>
        <view class="photo-grid">
          <view v-for="(img, i) in afterList" :key="'a' + i" class="photo-item">
            <image :src="img" mode="aspectFill" class="photo-img" />
            <view class="photo-remove" @click="removePhoto('after', i)">×</view>
          </view>
          <view v-if="afterList.length < 3" class="photo-add" @click="addPhotos('after')">＋</view>
        </view>

        <view class="portfolio-row" @click="togglePortfolioSwitch">
          <view class="portfolio-text">
            <view class="portfolio-title">设为作品集</view>
            <view class="portfolio-tip">开启后对比照展示在服务详情页（每技师限 9 张）；未勾选默认不外露</view>
          </view>
          <view class="switch-box" :class="{ on: portfolioOn }">
            <view class="switch-dot"></view>
          </view>
        </view>

        <view class="dialog-actions">
          <wd-button plain @click="closeComparison">关闭</wd-button>
          <wd-button type="primary" :loading="comparisonSaving" @click="saveComparison">保存</wd-button>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
/** 商家端 B-M1 今日预约看板 + B-M2 核销（状态流转、体重回填、爽约、防串单、性格提示） */
import { ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { merchantApi, type MerchantAppointmentView } from '@/api/merchant'
import { fenToYuan } from '@/utils/format'
import { uploadMerchantImage } from '@/utils/upload'

const STATUS_LABELS: Record<string, string> = {
  BOOKED: '待服务',
  ARRIVED: '已到店',
  IN_SERVICE: '服务中',
  DONE: '已完成',
  NO_SHOW: '爽约',
  CANCELED: '已取消'
}
const PAY_LABELS: Record<string, string> = {
  WECHAT: '微信支付',
  CARD_BALANCE: '储值卡',
  CARD_TIMES: '次卡',
  PAY_AT_STORE: '到店付',
  CASH: '现金',
  POS: 'POS',
  MIXED: '组合支付'
}
const ORDER_STATUS_LABELS: Record<string, string> = {
  UNPAID: '待支付',
  PAID: '已支付',
  FINISHED: '已完成',
  CANCELED: '已取消',
  REFUNDED: '已退款'
}

const statusFilters = [
  { value: '', label: '全部' },
  { value: 'BOOKED', label: '待服务' },
  { value: 'ARRIVED', label: '已到店' },
  { value: 'IN_SERVICE', label: '服务中' },
  { value: 'DONE', label: '已完成' },
  { value: 'NO_SHOW', label: '爽约' },
  { value: 'CANCELED', label: '已取消' }
]

function fmtDate(d: Date) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}
const todayStr = fmtDate(new Date())

const mode = ref<'BOARD' | 'VERIFY'>('BOARD')
const date = ref(todayStr)
const statusFilter = ref('')
const loading = ref(false)
const appointments = ref<MerchantAppointmentView[]>([])

const phoneTail = ref('')
const candidateLoading = ref(false)
const searched = ref(false)
const candidates = ref<MerchantAppointmentView[]>([])

const doneDialog = ref(false)
const doneTarget = ref<MerchantAppointmentView | null>(null)
const weightInput = ref('')
const submitting = ref(false)

// ===== B-404/B-806 对比照与作品集 =====
const comparisonDialog = ref(false)
const comparisonTarget = ref<MerchantAppointmentView | null>(null)
const beforeList = ref<string[]>([])
const afterList = ref<string[]>([])
const portfolioOn = ref(false)
const comparisonSaving = ref(false)

function statusLabel(status?: string | null) {
  return status ? STATUS_LABELS[status] || status : '—'
}
function statusClass(status?: string | null) {
  if (status === 'BOOKED') return 'st-booked'
  if (status === 'ARRIVED') return 'st-arrived'
  if (status === 'IN_SERVICE') return 'st-service'
  if (status === 'DONE') return 'st-done'
  if (status === 'NO_SHOW') return 'st-noshow'
  return 'st-canceled'
}
function payLabel(method?: string | null) {
  return method ? PAY_LABELS[method] || method : '—'
}
function orderStatusLabel(status?: string | null) {
  return status ? ORDER_STATUS_LABELS[status] || status : '—'
}

async function loadAppointments() {
  loading.value = true
  try {
    appointments.value = await merchantApi.listAppointments({
      date: date.value,
      status: statusFilter.value || undefined
    })
  } catch {
    appointments.value = []
  } finally {
    loading.value = false
  }
}

function refresh() {
  if (mode.value === 'BOARD') loadAppointments()
  else if (searched.value) searchCandidates()
}

function onDateChange(e: { detail: { value: string } }) {
  date.value = e.detail.value
  if (mode.value === 'BOARD') loadAppointments()
  else if (searched.value) searchCandidates()
}
function goToday() {
  date.value = todayStr
  refresh()
}
function switchMode(m: 'BOARD' | 'VERIFY') {
  mode.value = m
  if (m === 'BOARD') loadAppointments()
}
function switchStatus(v: string) {
  statusFilter.value = v
  loadAppointments()
}

let merchantLoadedOnce = false

onLoad((query?: Record<string, string | undefined>) => {
  if (query?.tab === 'verify') mode.value = 'VERIFY'
})

onShow(() => {
  // 返回本页时刷新（待办中心跳转核销等）
  if (!merchantLoadedOnce) {
    merchantLoadedOnce = true
    if (mode.value === 'BOARD') loadAppointments()
  } else {
    refresh()
  }
})

async function transit(item: MerchantAppointmentView, target: string, weight?: string) {
  if (submitting.value) return
  submitting.value = true
  try {
    const res = await merchantApi.transitAppointment(item.id, target, weight)
    item.status = res?.status || target
    uni.showToast({ title: '已更新为' + statusLabel(item.status), icon: 'success' })
    await loadAppointments()
    if (searched.value) await searchCandidates()
  } catch {
    // 请求层已提示（非法流转等）
  } finally {
    submitting.value = false
  }
}

function transitAndReload(item: MerchantAppointmentView, target: string) {
  transit(item, target)
}

function verifyArrive(item: MerchantAppointmentView) {
  uni.showModal({
    title: '核对到店',
    content: `请核对顾客手机尾号与宠物「${item.petName || '—'}」信息后确认到店（${item.serviceName || ''}）`,
    confirmText: '确认到店',
    confirmColor: '#FF7D9C',
    success: res => {
      if (res.confirm) transit(item, 'ARRIVED')
    }
  })
}

function noShow(item: MerchantAppointmentView) {
  uni.showModal({
    title: '标记爽约',
    content: `确认将「${item.customerNickname || '该顾客'}」的预约标记为爽约？将累加爽约次数并通知顾客。`,
    confirmText: '确认爽约',
    confirmColor: '#E64340',
    success: async res => {
      if (!res.confirm || submitting.value) return
      submitting.value = true
      try {
        await merchantApi.markNoShow(item.id)
        uni.showToast({ title: '已标记爽约', icon: 'success' })
        await loadAppointments()
      } catch {
        // 请求层已提示
      } finally {
        submitting.value = false
      }
    }
  })
}

function openDoneDialog(item: MerchantAppointmentView) {
  doneTarget.value = item
  weightInput.value = ''
  doneDialog.value = true
}

// B-107 一键拨打顾客：真机直接唤起拨号盘（号码已完整返回，G-8 仅顾客端/技师端脱敏）
function callCustomer(phone: string) {
  if (!phone) return
  uni.makePhoneCall({
    phoneNumber: phone,
    fail: () => uni.showToast({ title: '拨打失败', icon: 'none' }),
  })
}

async function confirmDone(skipWeight: boolean) {
  const item = doneTarget.value
  if (!item || submitting.value) return
  let weight: string | undefined
  if (!skipWeight) {
    const raw = weightInput.value.trim()
    if (raw) {
      const num = Number(raw)
      if (!Number.isFinite(num) || num < 0.1 || num > 200) {
        uni.showToast({ title: '体重需在 0.1~200 kg 之间', icon: 'none' })
        return
      }
      weight = raw
    }
  }
  submitting.value = true
  try {
    const res = await merchantApi.transitAppointment(item.id, 'DONE', weight)
    item.status = res?.status || 'DONE'
    doneDialog.value = false
    uni.showToast({ title: weight ? '服务完成，体重已回填' : '服务已完成', icon: 'success' })
    await loadAppointments()
    if (searched.value) await searchCandidates()
  } catch {
    // 请求层已提示
  } finally {
    submitting.value = false
  }
}

async function searchCandidates() {
  const tail = phoneTail.value.trim()
  if (!/^\d{4}$/.test(tail)) {
    uni.showToast({ title: '请输入手机号后四位', icon: 'none' })
    return
  }
  if (candidateLoading.value) return
  candidateLoading.value = true
  try {
    candidates.value = await merchantApi.collisionCandidates(tail, date.value)
    searched.value = true
  } catch {
    candidates.value = []
    searched.value = true
  } finally {
    candidateLoading.value = false
  }
}

// ===== B-404/B-806 对比照与作品集 =====
function parsePhotos(json?: string | null): string[] {
  if (!json) return []
  try {
    const parsed = JSON.parse(json)
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : []
  } catch {
    return []
  }
}

function openComparison(item: MerchantAppointmentView) {
  comparisonTarget.value = item
  beforeList.value = parsePhotos(item.beforePhotos)
  afterList.value = parsePhotos(item.afterPhotos)
  portfolioOn.value = Number(item.portfolioEnabled || 0) === 1
  comparisonDialog.value = true
}

function closeComparison() {
  comparisonDialog.value = false
  comparisonTarget.value = null
}

function removePhoto(which: 'before' | 'after', index: number) {
  if (which === 'before') beforeList.value.splice(index, 1)
  else afterList.value.splice(index, 1)
}

function addPhotos(which: 'before' | 'after') {
  const list = which === 'before' ? beforeList.value : afterList.value
  const remain = 3 - list.length
  uni.chooseImage({
    count: remain,
    success: async (res) => {
      for (const path of res.tempFilePaths) {
        const uploaded = await uploadMerchantImage(path).catch(() => null)
        if (!uploaded) continue
        // dev/mock 无 COS 密钥时返回本地预览路径（persisted=false），仅预览展示不入库
        list.push(uploaded.url)
      }
    }
  })
}

function togglePortfolioSwitch() {
  if (!portfolioOn.value && beforeList.value.length === 0 && afterList.value.length === 0) {
    uni.showToast({ title: '请先添加对比照', icon: 'none' })
    return
  }
  portfolioOn.value = !portfolioOn.value
}

async function saveComparison() {
  const item = comparisonTarget.value
  if (!item || comparisonSaving.value) return
  comparisonSaving.value = true
  try {
    await merchantApi.saveComparisonPhotos(item.id, {
      beforePhotos: beforeList.value,
      afterPhotos: afterList.value
    })
    const portfolioChanged = portfolioOn.value !== (Number(item.portfolioEnabled || 0) === 1)
    if (portfolioChanged) {
      await merchantApi.togglePortfolio(item.id, portfolioOn.value)
    }
    uni.showToast({ title: '已保存', icon: 'success' })
    closeComparison()
    await loadAppointments()
  } catch {
    // 请求层已提示（G-12 违规 / 超限 / 旗舰版门控等）
  } finally {
    comparisonSaving.value = false
  }
}
</script>

<style scoped>
.page { padding: 24rpx; padding-bottom: 80rpx; }
.topbar { display: flex; align-items: center; justify-content: space-between; margin-bottom: 20rpx; }
.date-btn {
  background: #fff; border-radius: 999rpx; padding: 12rpx 28rpx;
  font-size: 28rpx; color: #333; font-weight: 600;
}
.top-actions { display: flex; gap: 16rpx; }
.mini-btn {
  background: #fff; border-radius: 999rpx; padding: 12rpx 24rpx;
  font-size: 24rpx; color: #666;
}
.mini-btn.primary { color: #fff; background: linear-gradient(135deg, #ff9ebb 0%, #ff7d9c 100%); font-weight: 600; }

.mode-tabs { display: flex; background: #fff; border-radius: 16rpx; padding: 8rpx; margin-bottom: 20rpx; }
.mode-tab {
  flex: 1; text-align: center; padding: 16rpx 0; font-size: 28rpx;
  color: #666; border-radius: 12rpx;
}
.mode-tab.active { background: #fff0f5; color: #ff7d9c; font-weight: 700; }

.status-row { white-space: nowrap; margin-bottom: 20rpx; }
.status-chip {
  display: inline-block; padding: 10rpx 26rpx; margin-right: 14rpx;
  background: #fff; border-radius: 999rpx; font-size: 24rpx; color: #666;
}
.status-chip.active { background: #ff7d9c; color: #fff; font-weight: 600; }

.card {
  background: #fff; border-radius: 16rpx; padding: 24rpx; margin-bottom: 20rpx;
}
.card-head { display: flex; align-items: center; justify-content: space-between; }
.time { font-size: 30rpx; font-weight: 700; color: #222; }
.badge { font-size: 22rpx; padding: 4rpx 16rpx; border-radius: 999rpx; }
.st-booked { background: #e8f3ff; color: #3a86d4; }
.st-arrived { background: #fff3e0; color: #d2852c; }
.st-service { background: #fff0f5; color: #ff7d9c; }
.st-done { background: #e6f7f0; color: #2e9e77; }
.st-noshow { background: #fdecec; color: #c0392b; }
.st-canceled { background: #f2f2f2; color: #999; }

.service { font-size: 28rpx; color: #333; font-weight: 600; margin-top: 12rpx; }
.meta-row { display: flex; justify-content: space-between; gap: 16rpx; font-size: 24rpx; color: #444; margin-top: 8rpx; }
.meta-row.muted { color: #888; }
.pet { font-weight: 600; color: #333; }
.size { background: #f5f6f7; padding: 2rpx 12rpx; border-radius: 8rpx; font-size: 22rpx; color: #666; }
.phone { color: #ff7d9c; font-weight: 600; }
.phone.call { margin-left: 16rpx; }
.temperament {
  margin-top: 12rpx; background: #fff7e6; color: #a15c00;
  border-radius: 12rpx; padding: 14rpx 18rpx; font-size: 24rpx; line-height: 1.5;
}
.remark { margin-top: 10rpx; font-size: 22rpx; color: #999; }
.actions { display: flex; gap: 16rpx; margin-top: 18rpx; flex-wrap: wrap; }

.verify-title { font-size: 30rpx; font-weight: 700; color: #222; }
.verify-sub { font-size: 22rpx; color: #999; margin: 8rpx 0 18rpx; line-height: 1.6; }
.verify-row { display: flex; align-items: center; gap: 16rpx; }
.tail-input {
  flex: 1; background: #f5f6f7; border-radius: 12rpx; padding: 18rpx 24rpx;
  font-size: 30rpx; letter-spacing: 6rpx; color: #333;
}
.verify-result-title { margin-top: 20rpx; font-size: 24rpx; color: #666; font-weight: 600; }

.empty { text-align: center; color: #999; font-size: 24rpx; padding: 60rpx 0; }
.empty.small { padding: 20rpx 0; }

.mask {
  position: fixed; inset: 0; z-index: 999; background: rgba(0, 0, 0, 0.45);
  display: flex; align-items: center; justify-content: center;
}
.dialog { width: 620rpx; background: #fff; border-radius: 20rpx; padding: 36rpx 32rpx; }
.dialog-title { font-size: 32rpx; font-weight: 700; color: #222; text-align: center; }
.dialog-sub { font-size: 24rpx; color: #888; text-align: center; margin-top: 8rpx; }
.weight-label { font-size: 26rpx; color: #333; margin-top: 28rpx; font-weight: 600; }
.weight-input {
  margin-top: 14rpx; background: #f5f6f7; border-radius: 12rpx;
  padding: 20rpx 24rpx; font-size: 30rpx; color: #222;
}
.dialog-tip { font-size: 22rpx; color: #999; margin-top: 12rpx; }
.dialog-actions { display: flex; flex-direction: column; gap: 16rpx; margin-top: 28rpx; }

.comparison-dialog { max-height: 84vh; overflow-y: auto; }
.photo-grid { display: flex; flex-wrap: wrap; gap: 14rpx; margin-top: 14rpx; }
.photo-item { position: relative; width: 160rpx; height: 160rpx; border-radius: 12rpx; overflow: hidden; }
.photo-img { width: 100%; height: 100%; }
.photo-remove {
  position: absolute; top: 0; right: 0; width: 40rpx; height: 40rpx; line-height: 36rpx;
  text-align: center; background: rgba(0, 0, 0, 0.55); color: #fff;
  border-radius: 0 12rpx 0 12rpx; font-size: 28rpx;
}
.photo-add {
  width: 160rpx; height: 160rpx; border: 2rpx dashed #ddd; border-radius: 12rpx;
  display: flex; align-items: center; justify-content: center;
  font-size: 48rpx; color: #bbb; box-sizing: border-box;
}
.portfolio-row {
  display: flex; align-items: center; justify-content: space-between;
  margin-top: 24rpx; background: #fff7fa; border-radius: 12rpx; padding: 18rpx 20rpx;
}
.portfolio-title { font-size: 26rpx; color: #333; font-weight: 600; }
.portfolio-tip { font-size: 20rpx; color: #999; margin-top: 4rpx; line-height: 1.5; }
.switch-box {
  width: 88rpx; height: 48rpx; border-radius: 999rpx; background: #e5e5e5;
  position: relative; flex-shrink: 0; transition: background 0.2s;
}
.switch-box.on { background: #ff7d9c; }
.switch-dot {
  position: absolute; top: 4rpx; left: 4rpx; width: 40rpx; height: 40rpx;
  border-radius: 50%; background: #fff; transition: left 0.2s;
}
.switch-box.on .switch-dot { left: 44rpx; }
</style>
