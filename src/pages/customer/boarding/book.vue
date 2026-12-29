<template>
  <view class="pb-page boarding-book-page">
    <!-- C-602 预订成功 -->
    <view v-if="successResult" class="pb-card success-card">
      <view class="success-icon">✓</view>
      <view class="success-title">寄养预订成功</view>
      <view class="success-sub">
        {{ successResult.orderStatus === 'UNPAID' ? '订单待支付，请尽快完成支付以锁定房间' : '请按入住日期携宠物到店办理入住' }}
      </view>
      <view class="confirm-list">
        <view class="confirm-row">
          <text class="k">寄养单号</text>
          <text class="v">{{ successResult.boardingNo }}</text>
        </view>
        <view v-if="successResult.orderNo" class="confirm-row">
          <text class="k">订单号</text>
          <text class="v">{{ successResult.orderNo }}</text>
        </view>
        <view class="confirm-row">
          <text class="k">房型</text>
          <text class="v">{{ successResult.roomTypeName || selectedRoomName || '寄养房型' }}</text>
        </view>
        <view class="confirm-row">
          <text class="k">寄养日期</text>
          <text class="v">{{ successResult.checkInDate }} 至 {{ successResult.checkOutDate }}（{{ successNights }} 晚）</text>
        </view>
        <view class="confirm-row">
          <text class="k">宠物</text>
          <text class="v">{{ successPetNames || `共 ${successResult.petCount || 0} 只` }}</text>
        </view>
        <view class="confirm-row">
          <text class="k">金额</text>
          <text class="v price">¥{{ fenToYuan(successResult.totalAmount || successResult.orderAmount) }}</text>
        </view>
        <view class="confirm-row">
          <text class="k">支付方式</text>
          <text class="v">{{ payLabel(successResult.payMethod) }}（{{ orderStatusLabel(successResult.orderStatus) }}）</text>
        </view>
        <view v-if="successResult.agreementVersion" class="confirm-row">
          <text class="k">寄养协议</text>
          <text class="v">已签署 版本 {{ successResult.agreementVersion }}</text>
        </view>
      </view>

      <!-- C-608 SOFT 模式：下单成功仍提示疫苗告警 -->
      <view v-if="(successResult.vaccineWarnings || []).length > 0" class="soft-warn-box">
        <view class="soft-warn-title">⚠️ 疫苗提示（门店软提示，不影响本次预订）</view>
        <view v-for="w in successResult.vaccineWarnings || []" :key="w.petId + w.reason" class="soft-warn-line">
          · {{ w.petName }}：{{ w.message }}
        </view>
      </view>

      <view v-if="successResult.orderStatus === 'UNPAID' && successResult.payMethod === 'WECHAT'" class="pay-again">
        <button class="btn primary" :disabled="paying" @click="payAgain">
          {{ paying ? '支付中…' : '继续支付' }}
        </button>
      </view>

      <view class="confirm-actions">
        <wd-button type="primary" block @click="goMyBoardings">查看我的寄养</wd-button>
        <wd-button v-if="successResult.orderId" plain block custom-style="margin-top: 16rpx" @click="goOrderDetail(successResult.orderId)">
          查看订单详情
        </wd-button>
        <wd-button plain block custom-style="margin-top: 16rpx" @click="goHome">返回首页</wd-button>
      </view>
    </view>

    <!-- C-601~C-609 寄养预订表单 -->
    <template v-else>
      <view v-if="loading" class="pb-empty">加载中…</view>
      <template v-else>
        <!-- C-602 入住/离店日期 -->
        <view class="pb-card">
          <view class="section-title">🏡 寄养日期</view>
          <view class="date-range">
            <picker mode="date" :value="checkInDate" :start="todayStr" @change="onCheckInChange">
              <view class="date-box">
                <view class="date-label">入住日期</view>
                <view class="date-value">{{ checkInDate || '请选择' }}</view>
              </view>
            </picker>
            <view class="range-arrow">→</view>
            <picker mode="date" :value="checkOutDate" :start="minCheckOutDate" @change="onCheckOutChange">
              <view class="date-box">
                <view class="date-label">离店日期</view>
                <view class="date-value">{{ checkOutDate || '请选择' }}</view>
              </view>
            </picker>
          </view>
          <view class="hint">
            共 {{ nights }} 晚 · 按自然天计费，离店日不计费；跨月/节假日统一按日价计算
          </view>
        </view>

        <!-- C-601 房型列表（含区间剩余可订量） -->
        <view class="pb-card">
          <view class="section-title">
            <text>🛏 选择房型</text>
            <text class="section-sub">余量按所选日期实时计算</text>
          </view>
          <view v-if="roomTypesLoading" class="hint">正在查询房型余量…</view>
          <view v-else-if="roomTypes.length === 0" class="hint">门店暂未配置可预订房型</view>
          <view
            v-for="rt in roomTypes"
            :key="rt.id"
            class="room-item"
            :class="{ selected: selectedRoomTypeId === rt.id, full: rt.remainingRooms <= 0 }"
            hover-class="pb-press"
            @click="selectRoomType(rt)"
          >
            <image v-if="rt.imageUrl" class="room-img" :src="rt.imageUrl" mode="aspectFill" />
            <view v-else class="room-img placeholder">🏠</view>
            <view class="room-info">
              <view class="room-name">{{ rt.name }}</view>
              <view class="room-facility">{{ rt.facility || '温馨独立空间，专人照护' }}</view>
              <view class="room-price">
                ¥{{ fenToYuan(rt.dailyPrice) }}<text class="unit">/晚</text>
              </view>
            </view>
            <view class="room-remain" :class="{ full: rt.remainingRooms <= 0 }">
              {{ rt.remainingRooms > 0 ? `余 ${rt.remainingRooms} 间` : '已满房' }}
            </view>
          </view>
          <view v-if="selectedRoomTypeId && nights > 0 && selectedPetIds.length > 0" class="hint">
            预估合计：¥{{ fenToYuan(estimatedTotal) }}（{{ nights }} 晚 × {{ selectedPetIds.length }} 只）
          </view>
        </view>

        <!-- C-602 选择宠物（可多只） + C-608 疫苗校验 -->
        <view class="pb-card">
          <view class="section-title">
            <text>🐾 选择寄养宠物</text>
            <text class="section-sub">可多选，同房同住需门店确认</text>
          </view>
          <view v-if="alivePets.length === 0" class="empty-inline">
            <view class="hint">还没有宠物档案，请先为爱宠建档</view>
            <button class="link-btn" @click="goCreatePet">去新建宠物档案</button>
          </view>
          <view
            v-for="pet in alivePets"
            :key="pet.id"
            class="pet-item"
            :class="{ selected: selectedPetIds.includes(pet.id) }"
            hover-class="pb-press"
            @click="togglePet(pet.id)"
          >
            <view class="pet-emoji">{{ speciesEmoji(pet.species) }}</view>
            <view class="pet-info">
              <view class="pet-name">{{ pet.name }}</view>
              <view class="pet-meta">{{ pet.breed || '爱宠' }} · {{ pet.sizeType }} 体型 · {{ pet.weight }}kg</view>
            </view>
            <view class="pet-check" :class="{ checked: selectedPetIds.includes(pet.id) }">
              {{ selectedPetIds.includes(pet.id) ? '✓' : '' }}
            </view>
          </view>

          <!-- C-608 疫苗校验结果 -->
          <view
            v-if="vaccineResult"
            class="vaccine-box"
            :class="vaccineResult.compliant ? 'ok' : (vaccineResult.mode === 'HARD' ? 'block' : 'warn')"
          >
            <view v-if="vaccineResult.mode === 'OFF'" class="vaccine-line">门店未开启疫苗校验，可直接预订</view>
            <view v-else-if="vaccineResult.compliant" class="vaccine-line">✓ 所选宠物疫苗记录均在有效期内</view>
            <template v-else>
              <view class="vaccine-title">
                {{ vaccineResult.mode === 'HARD' ? '⚠️ 疫苗未在有效期内，无法提交预订' : '⚠️ 疫苗提示（门店软提示，可继续预订）' }}
              </view>
              <view v-for="w in vaccineResult.warnings" :key="w.petId + w.reason" class="vaccine-line">
                · {{ w.petName }}：{{ w.message }}
              </view>
              <view class="vaccine-tip">请前往「我的宠物 - 宠物详情」补充疫苗 / 驱虫记录</view>
            </template>
          </view>
        </view>

        <!-- C-609 紧急联系人 -->
        <view class="pb-card">
          <view class="section-title">
            <text>📞 紧急联系人</text>
            <text class="section-sub">必填，可与主人为同一人</text>
          </view>
          <view class="form-row">
            <text class="form-label">姓名</text>
            <input v-model="emergencyName" class="form-input" maxlength="32" placeholder="请输入紧急联系人姓名" />
          </view>
          <view class="form-row">
            <text class="form-label">电话</text>
            <input v-model="emergencyPhone" class="form-input" type="number" maxlength="32" placeholder="请输入紧急联系人电话" />
          </view>
          <view class="hint">寄养期间出现异常情况时，门店将第一时间联系该联系人</view>
        </view>

        <!-- C-602 特殊交代 -->
        <view class="pb-card">
          <view class="section-title">📝 喂食 / 用药特殊交代</view>
          <textarea
            v-model="specialNote"
            class="note-input"
            maxlength="500"
            placeholder="如：每日喂食两次、需按时服药、怕吹风机等（选填，500 字以内）"
          />
          <view class="note-count">{{ specialNote.length }}/500</view>
        </view>

        <!-- C-602 支付方式（门店开关） -->
        <view class="pb-card">
          <view class="section-title">💳 支付方式</view>
          <view
            v-for="opt in payOptions"
            :key="opt.value"
            class="pay-item"
            :class="{ selected: payValue === opt.value }"
            hover-class="pb-press"
            @click="payValue = opt.value"
          >
            <text>{{ opt.label }}</text>
            <view v-if="payValue === opt.value" class="check">✓</view>
          </view>
          <view v-if="storeHome?.switches.forcePrepay" class="hint">门店要求预付，仅支持微信支付</view>
          <view class="hint">{{ cancelRuleText }}</view>
        </view>

        <!-- C-607 寄养协议确认 -->
        <view v-if="hasAgreement" class="pb-card">
          <view class="section-title">
            <text>📄 寄养协议</text>
            <text v-if="agreement?.version" class="section-sub">版本 {{ agreement.version }}</text>
          </view>
          <scroll-view scroll-y class="agreement-box">
            <text class="agreement-text">{{ agreement?.text }}</text>
          </scroll-view>
          <view class="agree-row" @click="agreementChecked = !agreementChecked">
            <view class="checkbox" :class="{ checked: agreementChecked }">{{ agreementChecked ? '✓' : '' }}</view>
            <text class="agree-text">
              我已阅读并同意《寄养协议》{{ agreement?.version ? `（版本 ${agreement.version}）` : '' }}，知悉宠物健康状况声明与免责条款
            </text>
          </view>
        </view>

        <!-- 底部提交栏 -->
        <view class="footer">
          <view class="footer-price">
            <text class="footer-label">预估合计</text>
            <text class="footer-amount">¥{{ fenToYuan(estimatedTotal) }}</text>
          </view>
          <button class="book-btn" :disabled="submitting || vaccineBlocked" @click="submit">
            {{ vaccineBlocked ? '疫苗未合规，暂不可订' : (submitting ? '提交中…' : '确认预订') }}
          </button>
        </view>
      </template>
    </template>
  </view>
</template>

<script setup lang="ts">
/** C-601~C-609 寄养预订全链路：日期区间 → 房型余量 → 选宠+疫苗校验 → 紧急联系人 → 特殊交代 → 支付 → 协议签署 */
import { ref, computed, watch } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import {
  customerApi,
  type StoreHome,
  type BoardingRoomType,
  type BoardingAgreement,
  type VaccineCheckResult,
  type BoardingDetail,
  type PrepayResult,
  type CreateBoardingPayload,
  type CustomerProfile
} from '@/api/customer'
import { petApi, type Pet } from '@/api/pet'
import { fenToYuan } from '@/utils/format'
import { ensurePrivacyAgreed } from '@/utils/privacy'

const PAY_LABELS: Record<string, string> = {
  WECHAT: '微信支付',
  PAY_AT_STORE: '到店支付'
}
const ORDER_STATUS_LABELS: Record<string, string> = {
  UNPAID: '待支付',
  PAID: '已支付',
  FINISHED: '已完成',
  CANCELED: '已取消',
  REFUNDED: '已退款'
}

function payLabel(method?: string | null) {
  return method ? (PAY_LABELS[method] || method) : '—'
}
function orderStatusLabel(status?: string | null) {
  return status ? (ORDER_STATUS_LABELS[status] || status) : '—'
}
function speciesEmoji(species: string) {
  return species === 'DOG' ? '🐶' : species === 'CAT' ? '🐱' : '🐾'
}
function fmtDate(d: Date) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}
function parseDate(str: string) {
  const [y, m, d] = str.split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1)
}
function addDays(str: string, days: number) {
  const d = parseDate(str)
  d.setDate(d.getDate() + days)
  return fmtDate(d)
}
function diffDays(a: string, b: string) {
  if (!a || !b) return 0
  const ms = parseDate(b).getTime() - parseDate(a).getTime()
  return Math.round(ms / 86400000)
}

const loading = ref(true)
const roomTypesLoading = ref(false)
const submitting = ref(false)
const paying = ref(false)

const storeHome = ref<StoreHome | null>(null)
const agreement = ref<BoardingAgreement | null>(null)
const profile = ref<CustomerProfile | null>(null)
const pets = ref<Pet[]>([])
const roomTypes = ref<BoardingRoomType[]>([])
const vaccineResult = ref<VaccineCheckResult | null>(null)

const todayStr = fmtDate(new Date())
const checkInDate = ref('')
const checkOutDate = ref('')
const selectedRoomTypeId = ref('')
const selectedPetIds = ref<string[]>([])
const emergencyName = ref('')
const emergencyPhone = ref('')
const specialNote = ref('')
const payValue = ref('')
const agreementChecked = ref(false)
const successResult = ref<BoardingDetail | null>(null)

const alivePets = computed(() => pets.value.filter(p => p.status !== 'DECEASED'))
const nights = computed(() => {
  const n = diffDays(checkInDate.value, checkOutDate.value)
  return n > 0 ? n : 0
})
const minCheckOutDate = computed(() => (checkInDate.value ? addDays(checkInDate.value, 1) : todayStr))
const selectedRoom = computed(() => roomTypes.value.find(r => r.id === selectedRoomTypeId.value) || null)
const selectedRoomName = computed(() => selectedRoom.value?.name || '')
const estimatedTotal = computed(() => {
  const room = selectedRoom.value
  if (!room || nights.value <= 0 || selectedPetIds.value.length === 0) return 0
  return Number(room.dailyPrice || 0) * nights.value * selectedPetIds.value.length
})
const hasAgreement = computed(() => !!(agreement.value?.text && agreement.value.text.trim()))
const vaccineBlocked = computed(
  () => !!vaccineResult.value && vaccineResult.value.mode === 'HARD' && !vaccineResult.value.compliant
)
const payOptions = computed(() => {
  const sw = storeHome.value?.switches
  if (!sw) return [{ value: 'WECHAT', label: '微信支付' }]
  if (sw.forcePrepay || !sw.allowPayAtStore) {
    return [{ value: 'WECHAT', label: '微信支付（预付）' }]
  }
  return [
    { value: 'PAY_AT_STORE', label: '到店支付' },
    { value: 'WECHAT', label: '微信支付（预付）' }
  ]
})
const cancelRuleText = computed(() => {
  const hours = storeHome.value?.switches?.freeCancelHours
  const base = '入住前 48 小时（以门店配置为准）免费取消全额退款；不足 48 小时取消将扣首日房费'
  return hours === undefined ? `取消规则：${base}` : `取消规则：${base}`
})

// 支付方式列表变化时保持选中项有效（默认到店付/首项）
watch(
  payOptions,
  opts => {
    if (!opts.length) {
      payValue.value = ''
      return
    }
    if (!opts.some(o => o.value === payValue.value)) {
      payValue.value = opts[0].value
    }
  },
  { immediate: true }
)

const successNights = computed(() =>
  successResult.value ? diffDays(successResult.value.checkInDate, successResult.value.checkOutDate) : 0
)
const successPetNames = computed(() => {
  const list = successResult.value?.pets || []
  const names = list.map(p => p.petNameSnapshot).filter(Boolean)
  return names.join('、')
})

async function loadRoomTypes() {
  if (!checkInDate.value || !checkOutDate.value || nights.value <= 0) {
    roomTypes.value = []
    return
  }
  roomTypesLoading.value = true
  try {
    roomTypes.value = await customerApi.boardingRoomTypes({
      checkIn: checkInDate.value,
      checkOut: checkOutDate.value
    })
    // 已选房型在新区间已满房：取消选择
    const current = roomTypes.value.find(r => r.id === selectedRoomTypeId.value)
    if (selectedRoomTypeId.value && (!current || current.remainingRooms <= 0)) {
      selectedRoomTypeId.value = ''
    }
  } catch {
    roomTypes.value = []
  } finally {
    roomTypesLoading.value = false
  }
}

let checkSeq = 0
async function runVaccineCheck() {
  if (selectedPetIds.value.length === 0) {
    vaccineResult.value = null
    return
  }
  const seq = ++checkSeq
  try {
    const res = await customerApi.boardingVaccineCheck({
      petIds: [...selectedPetIds.value],
      checkInDate: checkInDate.value
    })
    if (seq === checkSeq) vaccineResult.value = res
  } catch {
    if (seq === checkSeq) vaccineResult.value = null
  }
}

async function onCheckInChange(e: { detail: { value: string } }) {
  checkInDate.value = e.detail.value
  if (diffDays(checkInDate.value, checkOutDate.value) <= 0) {
    checkOutDate.value = addDays(checkInDate.value, 1)
  }
  await loadRoomTypes()
  await runVaccineCheck()
}

async function onCheckOutChange(e: { detail: { value: string } }) {
  checkOutDate.value = e.detail.value
  if (diffDays(checkInDate.value, checkOutDate.value) <= 0) {
    uni.showToast({ title: '离店日期需晚于入住日期', icon: 'none' })
    checkOutDate.value = addDays(checkInDate.value, 1)
  }
  await loadRoomTypes()
}

function selectRoomType(rt: BoardingRoomType) {
  if (rt.remainingRooms <= 0) {
    uni.showToast({ title: '该日期区间该房型已满房，请调整日期或选择其他房型', icon: 'none' })
    return
  }
  selectedRoomTypeId.value = rt.id
}

function togglePet(petId: string) {
  const idx = selectedPetIds.value.indexOf(petId)
  if (idx >= 0) selectedPetIds.value.splice(idx, 1)
  else selectedPetIds.value.push(petId)
  runVaccineCheck()
}

function goCreatePet() {
  uni.navigateTo({ url: '/pages/customer/pet/edit' })
}

onLoad(async () => {
  checkInDate.value = todayStr
  checkOutDate.value = addDays(todayStr, 1)
  try {
    const [home, agreementRes, petsRes, profileRes] = await Promise.all([
      customerApi.storeHome().catch(() => null),
      customerApi.boardingAgreement().catch(() => null),
      petApi.list().catch(() => [] as Pet[]),
      customerApi.me().catch(() => null as CustomerProfile | null)
    ])
    storeHome.value = home
    agreement.value = agreementRes
    pets.value = petsRes
    profile.value = profileRes
    if (profileRes) {
      emergencyName.value = profileRes.nickname || ''
      emergencyPhone.value = profileRes.phone || ''
    }
    await loadRoomTypes()
  } finally {
    loading.value = false
  }
})

async function submit() {
  if (!ensurePrivacyAgreed()) return
  if (!selectedRoomTypeId.value) {
    uni.showToast({ title: '请选择寄养房型', icon: 'none' })
    return
  }
  if (!selectedRoom.value || selectedRoom.value.remainingRooms <= 0) {
    uni.showToast({ title: '所选房型在该日期区间已满房', icon: 'none' })
    return
  }
  if (!checkInDate.value || !checkOutDate.value || nights.value <= 0) {
    uni.showToast({ title: '请选择正确的入住/离店日期', icon: 'none' })
    return
  }
  if (selectedPetIds.value.length === 0) {
    uni.showToast({ title: '请至少选择一只寄养宠物', icon: 'none' })
    return
  }
  const name = emergencyName.value.trim()
  const phone = emergencyPhone.value.trim()
  if (!name) {
    uni.showToast({ title: '请填写紧急联系人姓名', icon: 'none' })
    return
  }
  if (!phone) {
    uni.showToast({ title: '请填写紧急联系人电话', icon: 'none' })
    return
  }
  if (hasAgreement.value && !agreementChecked.value) {
    uni.showToast({ title: '请先阅读并同意《寄养协议》', icon: 'none' })
    return
  }
  const payMethod = payValue.value || payOptions.value[0]?.value || 'WECHAT'
  submitting.value = true
  try {
    // C-608 提交前再校验一次（以最新结果为准）
    let check = vaccineResult.value
    try {
      check = await customerApi.boardingVaccineCheck({
        petIds: [...selectedPetIds.value],
        checkInDate: checkInDate.value
      })
      vaccineResult.value = check
    } catch {
      // 校验请求失败时以后端下单校验为准
    }
    if (check && check.mode === 'HARD' && !check.compliant) {
      uni.showToast({ title: '所选宠物疫苗未在有效期内，无法提交预订', icon: 'none' })
      return
    }
    const payload: CreateBoardingPayload = {
      roomTypeId: selectedRoomTypeId.value,
      checkInDate: checkInDate.value,
      checkOutDate: checkOutDate.value,
      petIds: [...selectedPetIds.value],
      payMethod: payMethod as 'WECHAT' | 'PAY_AT_STORE',
      emergencyContactName: name,
      emergencyContactPhone: phone
    }
    const note = specialNote.value.trim()
    if (note) payload.specialNote = note
    if (hasAgreement.value) {
      payload.agreementAccepted = true
      if (agreement.value?.version) payload.agreementVersion = agreement.value.version
    }
    let result = await customerApi.createBoarding(payload)
    if (result.orderId && result.orderStatus === 'UNPAID' && result.payMethod === 'WECHAT') {
      const paid = await payOrder(result.orderId)
      const latest = await customerApi.boardingDetail(result.id).catch(() => null)
      if (latest) result = latest
      if (!paid) {
        uni.showToast({ title: '支付未完成，可在订单中心继续支付', icon: 'none' })
      }
    }
    successResult.value = result
    uni.pageScrollTo({ scrollTop: 0, duration: 0 })
  } catch {
    // 请求层已 toast（满房/协议/疫苗等）；刷新余量
    await loadRoomTypes()
  } finally {
    submitting.value = false
  }
}

async function payOrder(orderId: string): Promise<boolean> {
  try {
    const prepay = await customerApi.prepay(orderId)
    if (prepay.mock) {
      await customerApi.mockPaySuccess(orderId)
      return true
    }
    await requestWxPayment(prepay)
    return true
  } catch {
    return false
  }
}

async function payAgain() {
  const r = successResult.value
  if (!r?.orderId || paying.value) return
  paying.value = true
  try {
    const ok = await payOrder(r.orderId)
    if (ok) {
      uni.showToast({ title: '支付成功', icon: 'success' })
      const latest = await customerApi.boardingDetail(r.id).catch(() => null)
      if (latest) successResult.value = latest
    } else {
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

function goMyBoardings() {
  uni.redirectTo({ url: '/pages/customer/boarding/index' })
}
function goOrderDetail(orderId: string) {
  uni.navigateTo({ url: `/pages/customer/order/detail?orderId=${orderId}` })
}
function goHome() {
  uni.switchTab({ url: '/pages/customer/home/index' })
}
</script>

<style lang="scss" scoped>
.boarding-book-page { padding-bottom: 180rpx; }
.pb-card + .pb-card { margin-top: 20rpx; }
.section-title {
  display: flex; align-items: center; justify-content: space-between;
  font-size: 30rpx; font-weight: 700; color: $pb-text; margin-bottom: 16rpx;
}
.section-sub { font-size: 22rpx; color: $pb-text-sub; font-weight: 400; }
.hint { font-size: 22rpx; color: $pb-text-sub; margin-top: 12rpx; line-height: 1.5; }

/* 日期区间 */
.date-range { display: flex; align-items: center; gap: 16rpx; }
.date-range picker { flex: 1; }
.date-box {
  border: 2rpx solid #fbf0e6; border-radius: 20rpx; padding: 18rpx 20rpx;
  text-align: center; background: $pb-bg;
}
.date-label { font-size: 22rpx; color: $pb-text-sub; }
.date-value { font-size: 30rpx; font-weight: 700; color: $pb-text; margin-top: 6rpx; }
.range-arrow { font-size: 30rpx; color: $pb-primary; flex-shrink: 0; }

/* 房型 */
.room-item {
  display: flex; align-items: center; padding: 18rpx 16rpx;
  border: 2rpx solid #fbf0e6; border-radius: 22rpx; margin-bottom: 14rpx;
}
.room-item.selected { border-color: $pb-primary; background: $pb-pink-light; }
.room-item.full { opacity: 0.55; }
.room-img {
  width: 128rpx; height: 128rpx; border-radius: 18rpx; margin-right: 18rpx;
  flex-shrink: 0; background: $pb-cheese-light;
}
.room-img.placeholder {
  display: flex; align-items: center; justify-content: center; font-size: 56rpx;
}
.room-info { flex: 1; min-width: 0; }
.room-name { font-size: 30rpx; font-weight: 700; color: $pb-text; }
.room-facility {
  font-size: 22rpx; color: $pb-text-sub; margin-top: 6rpx; line-height: 1.4;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.room-price { font-size: 28rpx; font-weight: 700; color: $pb-primary-deep; margin-top: 8rpx; }
.room-price .unit { font-size: 22rpx; font-weight: 400; color: $pb-text-sub; }
.room-remain {
  font-size: 22rpx; color: #2e9e77; background: $pb-mint-light;
  padding: 6rpx 14rpx; border-radius: $pb-radius-pill; flex-shrink: 0; margin-left: 8rpx;
}
.room-remain.full { color: #c0392b; background: #fff0f0; }

/* 宠物 */
.empty-inline { text-align: center; padding: 12rpx 0; }
.link-btn {
  display: inline-block; font-size: 24rpx; color: $pb-primary-deep;
  background: $pb-pink-light; border-radius: $pb-radius-pill;
  line-height: 60rpx; padding: 0 32rpx; border: none; margin-top: 8rpx;
}
.link-btn::after { border: none; }
.pet-item {
  display: flex; align-items: center; padding: 18rpx 16rpx;
  border: 2rpx solid #fbf0e6; border-radius: 20rpx; margin-bottom: 12rpx;
}
.pet-item.selected { border-color: $pb-primary; background: $pb-pink-light; }
.pet-emoji {
  width: 72rpx; height: 72rpx; border-radius: 50%; margin-right: 16rpx;
  background: $pb-pink-light; display: flex; align-items: center; justify-content: center;
  font-size: 40rpx; flex-shrink: 0;
}
.pet-item.selected .pet-emoji { background: #fff; }
.pet-info { flex: 1; min-width: 0; }
.pet-name { font-size: 28rpx; font-weight: 600; color: $pb-text; }
.pet-meta { font-size: 22rpx; color: $pb-text-sub; margin-top: 4rpx; }
.pet-check {
  width: 40rpx; height: 40rpx; line-height: 40rpx; text-align: center;
  border-radius: 50%; border: 2rpx solid #e6d5ca; color: #fff; font-size: 24rpx; flex-shrink: 0;
}
.pet-check.checked { background: $pb-primary; border-color: $pb-primary; }

/* C-608 疫苗校验 */
.vaccine-box {
  margin-top: 14rpx; padding: 18rpx 20rpx; border-radius: 18rpx;
  font-size: 24rpx; line-height: 1.7;
}
.vaccine-box.ok { background: $pb-mint-light; color: #2e9e77; }
.vaccine-box.warn { background: $pb-cheese-light; color: #a4762a; }
.vaccine-box.block { background: #fff0f0; color: #c0392b; }
.vaccine-title { font-weight: 700; margin-bottom: 6rpx; }
.vaccine-line { font-size: 24rpx; }
.vaccine-tip { font-size: 22rpx; margin-top: 8rpx; opacity: 0.85; }

/* 表单 */
.form-row {
  display: flex; align-items: center; padding: 16rpx 0;
  border-bottom: 1rpx solid #fbf0e6;
}
.form-label { width: 120rpx; font-size: 26rpx; color: $pb-text-sub; flex-shrink: 0; }
.form-input { flex: 1; font-size: 28rpx; color: $pb-text; }
.note-input {
  width: 100%; min-height: 160rpx; box-sizing: border-box;
  background: $pb-bg; border-radius: 20rpx; padding: 16rpx 20rpx;
  font-size: 26rpx; color: $pb-text;
}
.note-count { text-align: right; font-size: 22rpx; color: $pb-text-sub; margin-top: 8rpx; }

/* 支付 */
.pay-item {
  display: flex; align-items: center; justify-content: space-between;
  padding: 20rpx 20rpx; border: 2rpx solid #fbf0e6; border-radius: 20rpx;
  margin-bottom: 12rpx; font-size: 28rpx; color: $pb-text;
}
.pay-item.selected { border-color: $pb-primary; background: $pb-pink-light; }
.check { color: $pb-primary; font-size: 30rpx; font-weight: 700; }

/* C-607 协议 */
.agreement-box {
  max-height: 320rpx; background: $pb-bg; border-radius: 18rpx; padding: 18rpx 20rpx;
  box-sizing: border-box;
}
.agreement-text { font-size: 24rpx; color: $pb-text-sub; line-height: 1.7; white-space: pre-wrap; }
.agree-row { display: flex; align-items: flex-start; margin-top: 16rpx; }
.checkbox {
  width: 38rpx; height: 38rpx; line-height: 38rpx; text-align: center;
  border-radius: 10rpx; border: 2rpx solid #e6d5ca; color: #fff; font-size: 24rpx;
  flex-shrink: 0; margin-right: 14rpx;
}
.checkbox.checked { background: $pb-primary; border-color: $pb-primary; }
.agree-text { font-size: 24rpx; color: $pb-text; line-height: 1.6; flex: 1; }

/* 成功页 */
.success-card { text-align: center; padding-top: 40rpx; }
.success-icon {
  width: 88rpx; height: 88rpx; line-height: 88rpx; margin: 0 auto 16rpx;
  border-radius: 50%; background: $pb-mint-light; color: #2e9e77; font-size: 48rpx;
}
.success-title { font-size: 36rpx; font-weight: 700; color: $pb-text; }
.success-sub { font-size: 24rpx; color: $pb-text-sub; margin: 12rpx 0 24rpx; }
.confirm-list { text-align: left; background: $pb-bg; border-radius: 20rpx; padding: 8rpx 20rpx; }
.confirm-row { display: flex; justify-content: space-between; padding: 14rpx 0; font-size: 26rpx; }
.confirm-row .k { color: $pb-text-sub; flex-shrink: 0; margin-right: 24rpx; }
.confirm-row .v { color: $pb-text; text-align: right; }
.confirm-row .v.price { color: $pb-primary-deep; font-weight: 700; }
.soft-warn-box {
  margin-top: 20rpx; padding: 18rpx 20rpx; border-radius: 18rpx;
  background: $pb-cheese-light; color: #a4762a; text-align: left; font-size: 24rpx; line-height: 1.7;
}
.soft-warn-title { font-weight: 700; }
.soft-warn-line { font-size: 24rpx; }
.pay-again { margin-top: 24rpx; }
.pay-again .btn { width: 100%; }
.btn { font-size: 28rpx; border-radius: $pb-radius-pill; line-height: 80rpx; padding: 0; border: none; }
.btn::after { border: none; }
.btn.primary {
  background: linear-gradient(135deg, $pb-primary 0%, $pb-primary-deep 100%);
  color: #fff; font-weight: 600;
}
.btn[disabled] { opacity: 0.7; }
.confirm-actions { margin-top: 32rpx; }

/* 底部提交栏 */
.footer {
  position: fixed; left: 0; right: 0; bottom: 0;
  display: flex; align-items: center;
  padding: 20rpx 24rpx calc(20rpx + env(safe-area-inset-bottom));
  background: #fff; box-shadow: 0 -8rpx 24rpx rgba(255, 150, 120, 0.12);
  z-index: 10;
}
.footer-price { flex: 1; display: flex; align-items: baseline; }
.footer-label { font-size: 24rpx; color: $pb-text-sub; margin-right: 8rpx; }
.footer-amount { font-size: 36rpx; font-weight: 700; color: $pb-primary-deep; }
.book-btn {
  width: 320rpx; background: linear-gradient(135deg, $pb-primary 0%, $pb-primary-deep 100%);
  color: #fff; font-size: 30rpx; font-weight: 600;
  border-radius: $pb-radius-pill; padding: 10rpx 0; margin: 0; border: none;
}
.book-btn::after { border: none; }
.book-btn[disabled] { background: #f1e4db; color: $pb-text-sub; }
</style>
