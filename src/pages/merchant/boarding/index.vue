<template>
  <view class="page">
    <!-- 顶部日期栏 -->
    <view class="topbar">
      <picker mode="date" :value="date" @change="onDateChange">
        <view class="date-btn">📅 {{ date }}</view>
      </picker>
      <view class="top-actions">
        <view class="mini-btn" @click="goToday">今天</view>
        <view class="mini-btn primary" @click="load">刷新</view>
      </view>
    </view>

    <view v-if="summary" class="summary">
      <view class="sum-item"><view class="sum-num">{{ summary.todayCheckIns.length }}</view><view class="sum-label">今日入住</view></view>
      <view class="sum-item"><view class="sum-num">{{ summary.todayCheckOuts.length }}</view><view class="sum-label">今日退房</view></view>
      <view class="sum-item warn"><view class="sum-num">{{ summary.overdueCheckOuts.length }}</view><view class="sum-label">逾期未退</view></view>
      <view class="sum-item"><view class="sum-num">{{ inHouseCount }}</view><view class="sum-label">在住</view></view>
    </view>

    <view v-if="loading" class="empty">加载中…</view>
    <view v-else-if="sections.length === 0" class="empty">当日暂无寄养安排</view>

    <template v-for="sec in sections" :key="sec.key">
      <view class="section-title" :class="{ warn: sec.warn }">{{ sec.title }}（{{ sec.items.length }}）</view>
      <view v-for="it in sec.items" :key="it.boardingId + sec.key" class="card">
        <view class="card-head">
          <view class="b-no">{{ it.boardingNo }}</view>
          <view class="badge" :class="statusClass(it.status)">{{ statusLabel(it.status) }}</view>
        </view>
        <view class="b-line">
          房型：{{ it.roomTypeName || '—' }}<text v-if="it.roomNo"> · 房间 {{ it.roomNo }}</text>
        </view>
        <view class="b-line">
          日期：{{ it.checkInDate }} 至 {{ it.checkOutDate }} · 共 {{ it.petCount || 0 }} 只
        </view>
        <view class="b-line strong">宠物：{{ petText(it) }}</view>
        <view v-if="it.roomNo" class="b-line muted">房间：{{ it.roomNo }}</view>
        <view v-if="Number(it.overdueDays || 0) > 0" class="overdue">⚠️ 已超期 {{ it.overdueDays }} 天未退房</view>
        <view v-if="it.specialNote" class="note">📝 特殊交代：{{ it.specialNote }}</view>
        <view v-if="it.emergencyContactName" class="b-line muted">
          紧急联系人：{{ it.emergencyContactName }}
          <!-- B-107 一键拨打紧急联系人 -->
          <text v-if="it.emergencyContactPhone" class="phone call" @click="callCustomer(it.emergencyContactPhone)">📱 {{ it.emergencyContactPhone }} ›拨打</text>
        </view>
        <view class="actions">
          <wd-button v-if="it.status === 'BOOKED'" size="small" type="primary" @click="openRoomPicker(it)">办理入住</wd-button>
          <template v-else-if="it.status === 'CHECKED_IN'">
            <wd-button size="small" type="primary" plain @click="openReportDialog(it)">写日报</wd-button>
            <wd-button size="small" type="warning" plain @click="openExtendDialog(it)">延住</wd-button>
            <wd-button size="small" type="warning" plain @click="openEarlyCheckoutDialog(it)">提前离店</wd-button>
            <wd-button size="small" type="primary" @click="confirmCheckOut(it)">办理退房</wd-button>
          </template>
        </view>
      </view>
    </template>

    <!-- 办理入住：分配房间 -->
    <view v-if="roomDialog" class="mask" @click.self="roomDialog = false">
      <view class="dialog">
        <view class="dialog-title">办理入住 · 分配房间</view>
        <view class="dialog-sub">
          {{ roomTarget?.petNames?.join('、') || `共 ${roomTarget?.petCount || 0} 只宠物` }} · {{ roomTarget?.roomTypeName || '房型' }}
        </view>
        <view v-if="roomLoading" class="empty small">正在查询可分配房间…</view>
        <view v-else-if="roomOptions.length === 0" class="empty small">该房型暂无可分配房间，请先在管理后台维护房间或办理退房</view>
        <scroll-view v-else scroll-y class="room-list">
          <view
            v-for="room in roomOptions"
            :key="room.id"
            class="room-option"
            :class="{ selected: selectedRoomId === room.id }"
            @click="selectedRoomId = room.id"
          >
            <text>房间 {{ room.roomNo }}</text>
            <view class="radio" :class="{ checked: selectedRoomId === room.id }">{{ selectedRoomId === room.id ? '✓' : '' }}</view>
          </view>
        </scroll-view>
        <view class="dialog-actions">
          <wd-button plain @click="roomDialog = false">取消</wd-button>
          <wd-button type="primary" :loading="submitting" :disabled="!selectedRoomId" @click="confirmCheckIn">确认入住</wd-button>
        </view>
      </view>
    </view>

    <!-- 写 / 修改寄养日报 -->
    <view v-if="reportDialog" class="mask" @click.self="reportDialog = false">
      <view class="dialog report-dialog">
        <view class="dialog-title">{{ editingReport ? '修改今日日报' : '发布今日日报' }}</view>
        <view class="dialog-sub">{{ reportTarget?.roomTypeName || '' }} · {{ petText(reportTarget) }} · {{ todayStr }}</view>

        <scroll-view scroll-y class="report-body">
          <view class="field-label">进食状态</view>
          <view class="opt-row">
            <view
              v-for="opt in STATUS_OPTIONS"
              :key="opt.value"
              class="opt"
              :class="{ active: feedingStatus === opt.value, bad: opt.value === 'ABNORMAL' && feedingStatus === opt.value }"
              @click="feedingStatus = opt.value"
            >{{ opt.label }}</view>
          </view>

          <view class="field-label">排便状态</view>
          <view class="opt-row">
            <view
              v-for="opt in STATUS_OPTIONS"
              :key="opt.value"
              class="opt"
              :class="{ active: stoolStatus === opt.value, bad: opt.value === 'ABNORMAL' && stoolStatus === opt.value }"
              @click="stoolStatus = opt.value"
            >{{ opt.label }}</view>
          </view>

          <view class="field-label">今日记录（文字，{{ content.length }}/1000）</view>
          <textarea
            v-model="content"
            class="report-textarea"
            maxlength="1000"
            placeholder="如：精神良好，按时进食，遛弯 20 分钟…"
          />

          <view class="field-label">异常备注{{ needNote ? '（异常状态必填）' : '（选填）' }}</view>
          <input
            v-model="statusNote"
            class="report-input"
            maxlength="255"
            placeholder="进食/排便异常时说明情况"
          />

          <view class="field-label">照片（最多 9 张，已选 {{ photoUrls.length }} 张）</view>
          <view class="photo-row">
            <view v-for="(url, idx) in photoUrls" :key="idx" class="photo-item">
              <image class="photo-img" :src="url" mode="aspectFill" />
              <view class="photo-del" @click="removePhoto(idx)">×</view>
            </view>
            <view v-if="photoUrls.length < 9" class="photo-add" @click="choosePhotos">
              {{ uploadingPhoto ? '上传中…' : '＋' }}
            </view>
          </view>

          <view class="field-label">视频（选填，≤60 秒）</view>
          <view class="video-row">
            <view v-if="videoUrl" class="video-box">
              <video class="video-view" :src="videoUrl" controls />
              <view class="video-remove" @click="removeVideo">移除视频</view>
            </view>
            <wd-button v-else size="small" plain :loading="uploadingVideo" @click="chooseVideo">选择视频</wd-button>
          </view>

          <view v-if="historyReports.length > 0" class="history-block">
            <view class="field-label">历史日报（{{ historyReports.length }} 份）</view>
            <view v-for="r in historyReports" :key="r.id" class="history-item">
              <view class="history-head">
                <text class="history-date">{{ r.reportDate }}</text>
                <text class="history-status">
                  进食：{{ statusText(r.feedingStatus) }} · 排便：{{ statusText(r.stoolStatus) }}
                </text>
              </view>
              <view v-if="r.content" class="history-content">{{ r.content }}</view>
            </view>
          </view>
        </scroll-view>

        <view class="dialog-actions">
          <wd-button plain @click="reportDialog = false">取消</wd-button>
          <wd-button type="primary" :loading="submitting" @click="publishReport">
            {{ editingReport ? '更新日报' : '发布日报' }}
          </wd-button>
        </view>
      </view>
    </view>

    <!-- 延住：选择新离店日期，按差价自动生成补款单 -->
    <view v-if="extendDialog" class="mask" @click.self="extendDialog = false">
      <view class="dialog">
        <view class="dialog-title">延住补差价</view>
        <view class="dialog-sub">{{ extendTarget?.boardingNo }} · 当前离店 {{ extendTarget?.checkOutDate }}</view>
        <picker
          mode="date"
          :value="extendDate"
          :start="minExtendDate(extendTarget)"
          @change="onExtendDateChange"
        >
          <view class="extend-picker">📅 新的离店日期：{{ extendDate }}</view>
        </picker>
        <view v-if="extendDaysBetween(extendTarget) > 0" class="extend-hint">
          延住 {{ extendDaysBetween(extendTarget) }} 天，确认后自动生成补款单（差价 = 日价 × 占用数 × 天数），顾客可在订单中心支付
        </view>
        <view class="dialog-actions">
          <wd-button plain @click="extendDialog = false">取消</wd-button>
          <wd-button
            type="primary"
            :loading="submitting"
            :disabled="extendDaysBetween(extendTarget) <= 0"
            @click="confirmExtend"
          >确认延住</wd-button>
        </view>
      </view>
    </view>

    <!-- 提前离店：按门店政策退差价或不退 -->
    <view v-if="earlyDialog" class="mask" @click.self="earlyDialog = false">
      <view class="dialog">
        <view class="dialog-title">提前离店</view>
        <view class="dialog-sub">{{ earlyTarget?.boardingNo }} · {{ petText(earlyTarget) }}</view>
        <view class="early-policy">{{ today?.earlyCheckoutPolicyText || '请咨询门店退款政策' }}</view>
        <view v-if="earlyDaysOf(earlyTarget) > 0" class="extend-hint">
          预计提前 {{ earlyDaysOf(earlyTarget) }} 天离店，差价将按上述门店政策结算
        </view>
        <view class="dialog-actions">
          <wd-button plain @click="earlyDialog = false">取消</wd-button>
          <wd-button type="primary" :loading="submitting" @click="confirmEarlyCheckout">确认离店</wd-button>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
/** 商家端 B-M3 今日寄养：清单聚合 / 办理入住选房 / 办理退房（超时补差价提示）/ 日报发布与修改 */
import { ref, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import {
  merchantApi,
  type MerchantBoardingItem,
  type TodayBoardingList,
  type BoardingRoomOption,
  type MerchantDailyReport
} from '@/api/merchant'
import { fenToYuan } from '@/utils/format'
import { uploadMerchantImage, uploadMerchantVideo } from '@/utils/upload'

const STATUS_LABELS: Record<string, string> = {
  BOOKED: '待入住',
  CHECKED_IN: '在住',
  CHECKED_OUT: '已退房',
  CANCELED: '已取消'
}
const STATUS_OPTIONS = [
  { value: 'NORMAL', label: '正常' },
  { value: 'LESS', label: '偏少' },
  { value: 'ABNORMAL', label: '异常' }
]

function fmtDate(d: Date) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}
const todayStr = fmtDate(new Date())

const date = ref(todayStr)
const loading = ref(false)
const submitting = ref(false)
const today = ref<TodayBoardingList | null>(null)

const summary = computed(() => today.value)
const inHouseCount = computed(() =>
  (today.value?.inHouseGroups || []).reduce((sum, g) => sum + (g.items?.length || 0), 0)
)

interface BoardingSection {
  key: string
  title: string
  warn?: boolean
  items: MerchantBoardingItem[]
}
const sections = computed<BoardingSection[]>(() => {
  const t = today.value
  if (!t) return []
  const list: BoardingSection[] = [
    { key: 'checkin', title: '今日入住（待办理）', items: t.todayCheckIns || [] },
    { key: 'overdue', title: '逾期未退房', warn: true, items: t.overdueCheckOuts || [] },
    { key: 'checkout', title: '今日退房', items: t.todayCheckOuts || [] }
  ]
  for (const g of t.inHouseGroups || []) {
    list.push({
      key: `in-${g.roomTypeId || 'x'}`,
      title: `在住 · ${g.roomTypeName || '房型'}`,
      items: g.items || []
    })
  }
  return list.filter(s => (s.items || []).length > 0)
})

function statusLabel(status?: string | null) {
  return status ? STATUS_LABELS[status] || status : '—'
}

// B-107 一键拨打紧急联系人：真机直接唤起拨号盘
function callCustomer(phone: string) {
  if (!phone) return
  uni.makePhoneCall({
    phoneNumber: phone,
    fail: () => uni.showToast({ title: '拨打失败', icon: 'none' }),
  })
}
function statusClass(status?: string | null) {
  if (status === 'CHECKED_IN') return 'st-in'
  if (status === 'BOOKED') return 'st-booked'
  if (status === 'CHECKED_OUT') return 'st-done'
  return 'st-canceled'
}
function statusText(status?: string | null) {
  const map: Record<string, string> = { NORMAL: '正常', LESS: '偏少', ABNORMAL: '异常' }
  return status ? map[status] || status : '—'
}
function petText(it?: MerchantBoardingItem | null) {
  if (!it) return '—'
  const names = (it.petNames || []).filter(Boolean)
  return names.length ? names.join('、') : `共 ${it.petCount || 0} 只`
}

async function load() {
  loading.value = true
  try {
    today.value = await merchantApi.todayBoardings(date.value)
  } catch {
    today.value = null
  } finally {
    loading.value = false
  }
}

function onDateChange(e: { detail: { value: string } }) {
  date.value = e.detail.value
  load()
}
function goToday() {
  date.value = todayStr
  load()
}

onShow(() => load())

// ===== 办理入住 =====
const roomDialog = ref(false)
const roomLoading = ref(false)
const roomTarget = ref<MerchantBoardingItem | null>(null)
const roomOptions = ref<BoardingRoomOption[]>([])
const selectedRoomId = ref('')

function openRoomPicker(it: MerchantBoardingItem) {
  roomTarget.value = it
  selectedRoomId.value = ''
  roomOptions.value = []
  roomDialog.value = true
  roomLoading.value = true
  merchantApi
    .availableBoardingRooms(it.boardingId)
    .then(rooms => {
      roomOptions.value = rooms || []
    })
    .catch(() => {
      roomOptions.value = []
    })
    .finally(() => {
      roomLoading.value = false
    })
}

async function confirmCheckIn() {
  const it = roomTarget.value
  if (!it || !selectedRoomId.value || submitting.value) return
  submitting.value = true
  try {
    await merchantApi.checkInBoarding(it.boardingId, selectedRoomId.value)
    roomDialog.value = false
    uni.showToast({ title: '已办理入住', icon: 'success' })
    await load()
  } catch {
    // 请求层已提示（订单未支付/房间被占用等）
    openRoomPicker(it)
  } finally {
    submitting.value = false
  }
}

// ===== 办理退房 =====
function confirmCheckOut(it: MerchantBoardingItem) {
  if (submitting.value) return
  uni.showModal({
    title: '办理退房',
    content: `确认为「${petText(it)}」办理退房？寄养单号 ${it.boardingNo}`,
    confirmText: '确认退房',
    confirmColor: '#FF7D9C',
    success: async res => {
      if (!res.confirm || submitting.value) return
      submitting.value = true
      try {
        const view = await merchantApi.checkOutBoarding(it.boardingId)
        const timing = (view as any)?.checkOutTiming as
          | { overdueDays?: number; overtime?: boolean; suggestedSupplementAmount?: number | string; tip?: string }
          | undefined
        if (timing && (timing.overtime || timing.tip)) {
          const amount = Number(timing.suggestedSupplementAmount || 0)
          uni.showModal({
            title: timing.overtime ? '已退房（超时离店）' : '已退房',
            content:
              (timing.tip || '请核对实际离店时间。') +
              (amount > 0 ? `\n建议补差价：¥${fenToYuan(amount)}` : ''),
            showCancel: false,
            confirmText: '知道了'
          })
        } else {
          uni.showToast({ title: '已办理退房', icon: 'success' })
        }
        await load()
      } catch {
        // 请求层已提示
      } finally {
        submitting.value = false
      }
    }
  })
}

// ===== 寄养日报 =====
const reportDialog = ref(false)
const reportTarget = ref<MerchantBoardingItem | null>(null)
const historyReports = ref<MerchantDailyReport[]>([])
const editingReport = ref(false)
const feedingStatus = ref('NORMAL')
const stoolStatus = ref('NORMAL')
const content = ref('')
const statusNote = ref('')
const photoUrls = ref<string[]>([])
const videoUrl = ref('')
const videoDurationSeconds = ref<number | undefined>(undefined)
const uploadingPhoto = ref(false)
const uploadingVideo = ref(false)

const needNote = computed(
  () => feedingStatus.value === 'ABNORMAL' || stoolStatus.value === 'ABNORMAL'
)

function openReportDialog(it: MerchantBoardingItem) {
  reportTarget.value = it
  feedingStatus.value = 'NORMAL'
  stoolStatus.value = 'NORMAL'
  content.value = ''
  statusNote.value = ''
  photoUrls.value = []
  videoUrl.value = ''
  videoDurationSeconds.value = undefined
  editingReport.value = false
  historyReports.value = []
  reportDialog.value = true

  merchantApi
    .listDailyReports(it.boardingId)
    .then(reports => {
      const list = reports || []
      historyReports.value = list
      const todayReport = list.find(r => r.reportDate === todayStr)
      if (todayReport) {
        editingReport.value = true
        feedingStatus.value = todayReport.feedingStatus || 'NORMAL'
        stoolStatus.value = todayReport.stoolStatus || 'NORMAL'
        content.value = todayReport.content || ''
        statusNote.value = todayReport.statusNote || ''
        photoUrls.value = [...(todayReport.photoUrls || [])]
        videoUrl.value = todayReport.videoUrl || ''
        videoDurationSeconds.value = todayReport.videoDurationSeconds || undefined
      }
    })
    .catch(() => {
      historyReports.value = []
    })
}

function removePhoto(idx: number) {
  photoUrls.value.splice(idx, 1)
}
function removeVideo() {
  videoUrl.value = ''
  videoDurationSeconds.value = undefined
}

function choosePhotos() {
  if (uploadingPhoto.value) return
  const remain = 9 - photoUrls.value.length
  if (remain <= 0) return
  uni.chooseImage({
    count: remain,
    sizeType: ['compressed'],
    success: async res => {
      const paths = (res.tempFilePaths || []).slice(0, remain)
      if (paths.length === 0) return
      uploadingPhoto.value = true
      try {
        for (const p of paths) {
          const uploaded = await uploadMerchantImage(p)
          if (uploaded.persisted) {
            photoUrls.value.push(uploaded.url)
          } else {
            uni.showToast({ title: '演示环境未配置对象存储，照片不会随日报提交', icon: 'none' })
            break
          }
        }
      } catch (e) {
        uni.showToast({ title: (e as Error).message || '图片上传失败', icon: 'none' })
      } finally {
        uploadingPhoto.value = false
      }
    }
  })
}

function chooseVideo() {
  if (uploadingVideo.value) return
  uni.chooseVideo({
    sourceType: ['album', 'camera'],
    compressed: true,
    maxDuration: 60,
    success: async res => {
      const path = (res as unknown as { tempFilePath: string }).tempFilePath
      const duration = Number((res as unknown as { duration?: number }).duration || 0)
      if (!path) return
      if (duration > 60) {
        uni.showToast({ title: '视频时长不能超过 60 秒', icon: 'none' })
        return
      }
      uploadingVideo.value = true
      try {
        const uploaded = await uploadMerchantVideo(path)
        if (!uploaded.persisted) {
          uni.showToast({ title: '演示环境未配置对象存储，视频不会随日报提交', icon: 'none' })
          return
        }
        videoUrl.value = uploaded.url
        const secs = Math.max(1, Math.round(duration))
        videoDurationSeconds.value = secs <= 60 ? secs : undefined
      } catch (e) {
        uni.showToast({ title: (e as Error).message || '视频上传失败', icon: 'none' })
      } finally {
        uploadingVideo.value = false
      }
    }
  })
}

async function publishReport() {
  const it = reportTarget.value
  if (!it || submitting.value) return
  const text = content.value.trim()
  const note = statusNote.value.trim()
  if (needNote.value && !note) {
    uni.showToast({ title: '进食或排便异常时请填写备注', icon: 'none' })
    return
  }
  if (!text && photoUrls.value.length === 0 && !videoUrl.value) {
    uni.showToast({ title: '请填写文字、照片或视频至少一项', icon: 'none' })
    return
  }
  if (uploadingPhoto.value || uploadingVideo.value) {
    uni.showToast({ title: '媒体上传中，请稍候', icon: 'none' })
    return
  }
  submitting.value = true
  try {
    await merchantApi.publishDailyReport({
      boardingId: it.boardingId,
      reportDate: todayStr,
      content: text || undefined,
      photoUrls: photoUrls.value.length ? [...photoUrls.value] : undefined,
      videoUrl: videoUrl.value || undefined,
      videoDurationSeconds: videoUrl.value ? videoDurationSeconds.value : undefined,
      feedingStatus: feedingStatus.value,
      stoolStatus: stoolStatus.value,
      statusNote: note || undefined
    })
    reportDialog.value = false
    uni.showToast({ title: editingReport.value ? '日报已更新' : '日报已发布', icon: 'success' })
    await load()
  } catch {
    // 请求层已提示（内容安全/参数校验等）
  } finally {
    submitting.value = false
  }
}

// ===== 延住补差价 / 提前离店（C-606 / B-705） =====
const extendDialog = ref(false)
const extendTarget = ref<MerchantBoardingItem | null>(null)
const extendDate = ref('')
const earlyDialog = ref(false)
const earlyTarget = ref<MerchantBoardingItem | null>(null)

/** 延住可选最早日期 = 当前离店日 + 1 天 */
function minExtendDate(it?: MerchantBoardingItem | null) {
  if (!it?.checkOutDate) return todayStr
  const d = new Date(it.checkOutDate.replace(/-/g, '/'))
  d.setDate(d.getDate() + 1)
  return fmtDate(d)
}

function daysBetween(a: string, b: string) {
  const t1 = new Date(a.replace(/-/g, '/')).getTime()
  const t2 = new Date(b.replace(/-/g, '/')).getTime()
  return Math.max(0, Math.round((t2 - t1) / 86400000))
}

/** 所选新离店日期相对当前离店日延长的天数 */
function extendDaysBetween(it?: MerchantBoardingItem | null) {
  if (!it?.checkOutDate) return 0
  return daysBetween(it.checkOutDate, extendDate.value)
}

/** 当前离店日相对今天提前的天数 */
function earlyDaysOf(it?: MerchantBoardingItem | null) {
  if (!it?.checkOutDate) return 0
  return daysBetween(todayStr, it.checkOutDate)
}

function onExtendDateChange(e: { detail: { value: string } }) {
  extendDate.value = e.detail.value
}

function openExtendDialog(it: MerchantBoardingItem) {
  extendTarget.value = it
  extendDate.value = minExtendDate(it)
  extendDialog.value = true
}

async function confirmExtend() {
  const it = extendTarget.value
  if (!it || submitting.value || extendDaysBetween(it) <= 0) return
  submitting.value = true
  try {
    const r = await merchantApi.extendBoarding(it.boardingId, extendDate.value)
    extendDialog.value = false
    const amount = Number(r.supplementAmount || 0)
    uni.showModal({
      title: '延住成功',
      content:
        `离店日期已更新为 ${r.checkOutDate}（延长 ${r.extendDays} 天）。` +
        (amount > 0
          ? `\n已生成补款单 ¥${fenToYuan(amount)}${r.supplementOrderId ? `（单号 ${r.supplementOrderId}）` : ''}，顾客可在订单中心支付。`
          : ''),
      showCancel: false,
      confirmText: '知道了'
    })
    await load()
  } catch {
    // 请求层已提示（日期非法/状态已变更等）
  } finally {
    submitting.value = false
  }
}

function openEarlyCheckoutDialog(it: MerchantBoardingItem) {
  earlyTarget.value = it
  earlyDialog.value = true
}

async function confirmEarlyCheckout() {
  const it = earlyTarget.value
  if (!it || submitting.value) return
  submitting.value = true
  try {
    const r = await merchantApi.earlyCheckOutBoarding(it.boardingId)
    earlyDialog.value = false
    const refund = Number(r.refundedAmount || 0)
    if (refund > 0) {
      uni.showModal({
        title: '已提前离店',
        content: `已办理离店（提前 ${r.earlyDays} 天）。\n差价 ¥${fenToYuan(refund)} 已原路退回。`,
        showCancel: false,
        confirmText: '知道了'
      })
    } else {
      uni.showToast({ title: '已办理离店', icon: 'success' })
    }
    await load()
  } catch {
    // 请求层已提示（无退款权限/状态已变更等）
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.page { padding: 24rpx; padding-bottom: 80rpx; }
.topbar { display: flex; align-items: center; justify-content: space-between; margin-bottom: 20rpx; }
.date-btn { background: #fff; border-radius: 999rpx; padding: 12rpx 28rpx; font-size: 28rpx; color: #333; font-weight: 600; }
.top-actions { display: flex; gap: 16rpx; }
.mini-btn { background: #fff; border-radius: 999rpx; padding: 12rpx 24rpx; font-size: 24rpx; color: #666; }
.mini-btn.primary { color: #fff; background: linear-gradient(135deg, #ff9ebb 0%, #ff7d9c 100%); font-weight: 600; }

.summary { display: flex; gap: 12rpx; margin-bottom: 24rpx; }
.sum-item { flex: 1; background: #fff; border-radius: 16rpx; padding: 20rpx 0; text-align: center; }
.sum-num { font-size: 40rpx; font-weight: 700; color: #ff7d9c; }
.sum-item.warn .sum-num { color: #e64340; }
.sum-label { font-size: 22rpx; color: #888; margin-top: 6rpx; }

.section-title { font-size: 28rpx; font-weight: 700; color: #333; margin: 20rpx 4rpx 14rpx; }
.section-title.warn { color: #e64340; }

.card { background: #fff; border-radius: 16rpx; padding: 24rpx; margin-bottom: 18rpx; }
.card-head { display: flex; align-items: center; justify-content: space-between; }
.b-no { font-size: 28rpx; font-weight: 700; color: #222; }
.badge { font-size: 22rpx; padding: 4rpx 16rpx; border-radius: 999rpx; }
.st-in { background: #e6f7f0; color: #2e9e77; }
.st-booked { background: #e8f3ff; color: #3a86d4; }
.st-done { background: #f2f2f2; color: #666; }
.st-canceled { background: #f2f2f2; color: #999; }
.b-line { font-size: 24rpx; color: #444; margin-top: 8rpx; line-height: 1.6; }
.b-line.strong { font-weight: 600; color: #222; }
.b-line.muted { color: #888; }
.phone.call { color: #ff7d9c; font-weight: 600; margin-left: 12rpx; }
.overdue { margin-top: 10rpx; background: #fdecec; color: #c0392b; border-radius: 12rpx; padding: 12rpx 16rpx; font-size: 24rpx; font-weight: 600; }
.note { margin-top: 10rpx; background: #fff7e6; color: #a15c00; border-radius: 12rpx; padding: 12rpx 16rpx; font-size: 24rpx; line-height: 1.5; }
.actions { display: flex; gap: 16rpx; margin-top: 18rpx; flex-wrap: wrap; }

.empty { text-align: center; color: #999; font-size: 24rpx; padding: 60rpx 0; }
.empty.small { padding: 24rpx 0; }

.mask { position: fixed; inset: 0; z-index: 999; background: rgba(0, 0, 0, 0.45); display: flex; align-items: center; justify-content: center; }
.dialog { width: 640rpx; background: #fff; border-radius: 20rpx; padding: 36rpx 32rpx; }
.dialog-title { font-size: 32rpx; font-weight: 700; color: #222; text-align: center; }
.dialog-sub { font-size: 24rpx; color: #888; text-align: center; margin-top: 8rpx; }
.dialog-actions { display: flex; justify-content: flex-end; gap: 16rpx; margin-top: 24rpx; }

.room-list { max-height: 520rpx; margin-top: 24rpx; }
.room-option {
  display: flex; align-items: center; justify-content: space-between;
  padding: 24rpx; background: #f5f6f7; border-radius: 14rpx; margin-bottom: 14rpx; font-size: 28rpx; color: #333;
}
.room-option.selected { background: #fff0f5; color: #ff7d9c; font-weight: 700; }
.radio {
  width: 36rpx; height: 36rpx; border-radius: 50%; border: 2rpx solid #ccc;
  display: flex; align-items: center; justify-content: center; font-size: 22rpx; color: #fff;
}
.radio.checked { background: #ff7d9c; border-color: #ff7d9c; }

.report-dialog { max-height: 88vh; display: flex; flex-direction: column; }
.report-body { max-height: 60vh; margin-top: 20rpx; }
.field-label { font-size: 24rpx; color: #666; font-weight: 600; margin: 18rpx 0 10rpx; }
.opt-row { display: flex; gap: 14rpx; }
.opt {
  flex: 1; text-align: center; padding: 14rpx 0; border-radius: 999rpx;
  background: #f5f6f7; color: #666; font-size: 24rpx; border: 2rpx solid transparent;
}
.opt.active { background: #fff0f5; color: #ff7d9c; border-color: #ff7d9c; font-weight: 700; }
.opt.active.bad { background: #fdecec; color: #c0392b; border-color: #c0392b; }
.report-textarea {
  width: 100%; box-sizing: border-box; min-height: 160rpx; background: #f5f6f7;
  border-radius: 12rpx; padding: 18rpx 20rpx; font-size: 26rpx; color: #222;
}
.report-input {
  background: #f5f6f7; border-radius: 12rpx; padding: 18rpx 20rpx; font-size: 26rpx; color: #222;
}
.photo-row { display: flex; flex-wrap: wrap; gap: 12rpx; }
.photo-item { position: relative; width: 140rpx; height: 140rpx; border-radius: 12rpx; overflow: hidden; }
.photo-img { width: 100%; height: 100%; }
.photo-del {
  position: absolute; top: 0; right: 0; width: 40rpx; height: 40rpx; line-height: 36rpx; text-align: center;
  background: rgba(0, 0, 0, 0.55); color: #fff; font-size: 28rpx; border-bottom-left-radius: 12rpx;
}
.photo-add {
  width: 140rpx; height: 140rpx; border-radius: 12rpx; background: #f5f6f7; color: #999;
  display: flex; align-items: center; justify-content: center; font-size: 48rpx;
}
.video-row { display: flex; align-items: center; }
.video-box { width: 100%; }
.video-view { width: 100%; height: 300rpx; border-radius: 12rpx; }
.video-remove { margin-top: 10rpx; font-size: 24rpx; color: #c0392b; text-align: right; }
.history-block { margin-top: 24rpx; border-top: 1rpx solid #f0f0f0; padding-top: 8rpx; }
.history-item { background: #f9f9f9; border-radius: 12rpx; padding: 16rpx 18rpx; margin-top: 10rpx; }
.history-head { display: flex; justify-content: space-between; font-size: 22rpx; color: #888; }
.history-date { font-weight: 600; color: #333; }
.history-content { font-size: 22rpx; color: #666; margin-top: 8rpx; line-height: 1.5; }

.extend-picker { margin-top: 24rpx; background: #f5f6f7; border-radius: 12rpx; padding: 20rpx; font-size: 28rpx; color: #333; text-align: center; }
.extend-hint { margin-top: 16rpx; background: #fff7e6; color: #a15c00; border-radius: 12rpx; padding: 14rpx 16rpx; font-size: 24rpx; line-height: 1.5; }
.early-policy { margin-top: 20rpx; background: #fff0f5; color: #b04566; border-radius: 12rpx; padding: 14rpx 16rpx; font-size: 24rpx; line-height: 1.6; }
</style>
