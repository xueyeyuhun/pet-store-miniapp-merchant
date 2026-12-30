<template>
  <view class="pb-page appointment-page">
    <!-- 预约成功（C-306 快照与落库一致） -->
    <view v-if="bookingResult" class="pb-card success-card">
      <view class="success-icon">✓</view>
      <view class="success-title">预约成功</view>
      <view class="success-sub">请按预约时间到店，向门店出示预约单号</view>
      <view class="confirm-list">
        <view class="confirm-row">
          <text class="k">预约单号</text>
          <text class="v">{{ bookingResult.appointNo }}</text>
        </view>
        <view class="confirm-row">
          <text class="k">服务项目</text>
          <text class="v">{{ bookingResult.serviceName }}</text>
        </view>
        <view class="confirm-row">
          <text class="k">宠物</text>
          <text class="v">{{ bookingResult.petName }}（{{ sizeLabel(bookingResult.sizeType || '') }}）</text>
        </view>
        <view class="confirm-row">
          <text class="k">服务技师</text>
          <text class="v">{{ bookingResult.staffName }}</text>
        </view>
        <view class="confirm-row">
          <text class="k">预约时间</text>
          <text class="v">{{ bookingResult.appointDate }} {{ bookingResult.startTime }}-{{ bookingResult.endTime }}</text>
        </view>
        <view class="confirm-row">
          <text class="k">服务时长</text>
          <text class="v">{{ bookingResult.durationMinutes }} 分钟</text>
        </view>
        <view class="confirm-row">
          <text class="k">金额</text>
          <text class="v price">¥{{ fenToYuan(bookingResult.price) }}</text>
        </view>
        <view class="confirm-row">
          <text class="k">支付方式</text>
          <text class="v">{{ payLabel(bookingResult.payMethod) }}</text>
        </view>
        <view v-if="bookingResult.remark" class="confirm-row">
          <text class="k">备注</text>
          <text class="v">{{ bookingResult.remark }}</text>
        </view>
      </view>
      <!-- T4.11 订阅消息高频引导：预约成功页攒授权额度（N-1 预约提醒 / N-2 服务完成） -->
      <view class="subscribe-box">
        <view class="subscribe-title">🔔 开启服务提醒</view>
        <view class="subscribe-desc">订阅后将在预约前 2 小时与服务完成时收到微信提醒，订阅消息不可用时自动转为站内信</view>
        <button v-if="subscribeRemain > 0" class="subscribe-btn done" disabled>
          已开启提醒（剩余 {{ subscribeRemain }} 次）
        </button>
        <button v-else class="subscribe-btn" :disabled="subscribeLoading" @click="subscribeReminder">
          {{ subscribeLoading ? '处理中…' : '订阅消息提醒' }}
        </button>
        <view v-if="subscriptionTip" class="subscribe-tip">{{ subscriptionTip }}</view>
      </view>
      <!-- C-308 添加到日历提示：复制预约信息便于粘贴到系统日历 -->
      <view class="calendar-box">
        <view class="subscribe-title">📅 添加到日历</view>
        <view class="subscribe-desc">
          复制预约信息后粘贴到手机日历，设好提醒避免错过：{{ bookingResult.appointDate }} {{ bookingResult.startTime }}-{{ bookingResult.endTime }} {{ bookingResult.serviceName }}（{{ bookingResult.petName }}）
        </view>
        <button class="subscribe-btn plain" @click="copyBookingInfo">复制预约信息</button>
      </view>
      <view class="confirm-actions">
        <wd-button type="primary" block @click="goHome">返回首页</wd-button>
        <wd-button plain block custom-style="margin-top: 16rpx" @click="bookAgain">再约一单</wd-button>
      </view>
    </view>

    <!-- 预约表单（C-303~C-307） -->
    <template v-else>
      <view v-if="loading" class="pb-empty">加载中…</view>
      <view v-else-if="!detail" class="pb-empty">服务不存在或已停售</view>
      <template v-else>
        <!-- C-315 爽约阻断提示：达到门店阈值禁止线上预约 -->
        <view v-if="restriction?.blocked" class="blocked-banner">
          <view class="blocked-title">⚠️ 暂不支持线上预约</view>
          <view class="blocked-text">{{ restriction.message || '您近期爽约次数较多，暂不支持线上预约，请电话联系门店预约' }}</view>
        </view>
        <!-- 服务摘要 -->
        <view class="pb-card service-card">
          <view class="service-name">{{ detail.item.name }}</view>
          <view class="service-meta">
            {{ detail.item.durationMinutes }} 分钟 · 起步价 ¥{{ fenToYuan(detail.item.basePrice) }}
          </view>
        </view>

        <!-- C-303 选择宠物 -->
        <view class="pb-card">
          <view class="section-title">🐾 选择宠物</view>
          <view v-if="alivePets.length === 0" class="empty-inline">
            <view class="empty-text">还没有宠物档案，请先为爱宠建档</view>
            <wd-button size="small" type="primary" plain @click="goCreatePet">去新建宠物档案</wd-button>
          </view>
          <view v-else class="pet-list">
            <view
              v-for="pet in alivePets"
              :key="pet.id"
              class="pet-item"
              :class="{ selected: selectedPetId === pet.id }"
              hover-class="pb-press"
              @click="selectPet(pet.id)"
            >
              <view class="pet-emoji">{{ speciesEmoji(pet.species) }}</view>
              <view class="pet-info">
                <view class="pet-name">{{ pet.name }}</view>
                <view class="pet-meta">档案体型 {{ pet.sizeType }} · {{ pet.weight }}kg</view>
              </view>
              <view v-if="selectedPetId === pet.id" class="check">✓</view>
            </view>
          </view>
          <view v-if="alivePets.length > 0" class="hint">可临时切换体型：只能升档，不能低于宠物档案体型</view>
        </view>

        <!-- C-303 体型与价格（实时价） -->
        <view v-if="selectedPetId" class="pb-card">
          <view class="section-title">📏 体型与价格</view>
          <view
            v-for="opt in sizeOptions"
            :key="opt.sizeType"
            class="size-row"
            :class="{ selected: selectedSize === opt.sizeType, disabled: !opt.selectable }"
            @click="selectSize(opt)"
          >
            <view class="size-name">{{ sizeLabel(opt.sizeType) }}</view>
            <view class="size-price" :class="{ inquiry: !opt.price }">
              {{ opt.price ? '¥' + fenToYuan(opt.price) : (opt.reason === '低于档案体型' ? '低于档案体型' : '到店询价') }}
            </view>
            <view v-if="selectedSize === opt.sizeType" class="check">✓</view>
          </view>
          <view class="hint">未配置档位需到店询价，暂不支持线上预约</view>
        </view>

        <!-- C-304 选择技师 -->
        <view class="pb-card">
          <view class="section-title">✂️ 选择技师</view>
          <view class="tech-list">
            <view
              class="tech-item"
              :class="{ selected: selectedStaffId === '' }"
              hover-class="pb-press"
              @click="selectStaff('')"
            >
              <view class="tech-avatar">自</view>
              <view class="tech-info">
                <view class="tech-name">不指定技师</view>
                <view class="tech-intro">系统按空闲自动安排</view>
              </view>
              <view v-if="selectedStaffId === ''" class="check">✓</view>
            </view>
            <view
              v-for="tech in technicians"
              :key="tech.id"
              class="tech-item"
              :class="{ selected: selectedStaffId === tech.id, disabled: tech.available === false }"
              hover-class="pb-press"
              @click="selectStaff(tech.id, tech)"
            >
              <image v-if="tech.avatarUrl" class="tech-avatar" :src="tech.avatarUrl" mode="aspectFill" />
              <view v-else class="tech-avatar">{{ tech.name.slice(0, 1) }}</view>
              <view class="tech-info">
                <view class="tech-name">{{ tech.name }}</view>
                <view class="tech-intro">
                  {{ tech.available === false ? '当日暂无可约时段' : (tech.intro || '专业洗护技师') }}
                </view>
              </view>
              <view v-if="selectedStaffId === tech.id" class="check">✓</view>
            </view>
          </view>
          <view v-if="technicians.length === 0" class="hint">当前暂无可预约技师</view>
        </view>

        <!-- C-305 选择日期与时段 -->
        <view class="pb-card">
          <view class="section-title">📅 选择日期</view>
          <scroll-view scroll-x class="date-scroll" :show-scrollbar="false">
            <view class="date-list">
              <view
                v-for="d in dateOptions"
                :key="d.date"
                class="date-item"
                :class="{ selected: selectedDate === d.date }"
                hover-class="pb-press"
                @click="selectDate(d.date)"
              >
                <view class="date-week">{{ d.weekLabel }}</view>
                <view class="date-day">{{ d.dayLabel }}</view>
              </view>
            </view>
          </scroll-view>

          <view class="section-title slot-title">
            <text>⏰ 选择时段</text>
            <text class="slot-rule">
              服务 {{ detail.item.durationMinutes }} 分钟 · {{ slotGranularity }} 分钟一档
            </text>
          </view>
          <view v-if="slotsLoading" class="hint">正在查询可约时段…</view>
          <view v-else-if="slots.length === 0" class="hint">当日暂无可约时段，请更换日期或技师</view>
          <view v-else class="slot-grid">
            <view
              v-for="slot in slots"
              :key="slot"
              class="slot-item"
              :class="{ selected: selectedSlot === slot }"
              hover-class="pb-press"
              @click="selectedSlot = slot"
            >
              {{ slot }}
            </view>
          </view>
        </view>

        <!-- C-306 确认信息：备注与支付方式 -->
        <view class="pb-card">
          <view class="section-title">📝 确认信息</view>
          <view class="summary">
            <view class="summary-row">
              <text class="k">服务</text>
              <text class="v">{{ detail.item.name }}（{{ detail.item.durationMinutes }} 分钟）</text>
            </view>
            <view class="summary-row">
              <text class="k">宠物</text>
              <text class="v">
                {{ selectedPet ? `${selectedPet.name}（${selectedSize || selectedPet.sizeType}）` : '未选择' }}
              </text>
            </view>
            <view class="summary-row">
              <text class="k">技师</text>
              <text class="v">{{ selectedTechnicianName }}</text>
            </view>
            <view class="summary-row">
              <text class="k">时间</text>
              <text class="v">{{ selectedDate }} {{ selectedSlot || '未选择时段' }}</text>
            </view>
            <view class="summary-row">
              <text class="k">金额</text>
              <text class="v price">{{ selectedPrice ? '¥' + fenToYuan(selectedPrice) : '—' }}</text>
            </view>
          </view>

          <view class="field-label">备注（{{ remark.length }}/200）</view>
          <textarea
            v-model="remark"
            class="remark"
            maxlength="200"
            placeholder="如宠物性格、特殊需求等（选填）"
          />

          <view class="field-label">支付方式</view>
          <view class="pay-list">
            <view
              v-for="opt in payOptions"
              :key="opt.value"
              class="pay-item"
              :class="{ selected: payValue === opt.value }"
              hover-class="pb-press"
              @click="selectPay(opt.value)"
            >
              <text>{{ opt.label }}</text>
              <view v-if="payValue === opt.value" class="check">✓</view>
            </view>
          </view>
          <view v-if="storeHome?.switches.forcePrepay" class="hint">门店要求预付，仅支持微信支付/会员卡</view>
          <view v-if="cancelRuleText" class="hint">{{ cancelRuleText }}</view>
        </view>

        <view class="footer">
          <view class="footer-price">
            <text class="footer-label">合计</text>
            <text class="footer-amount">{{ selectedPrice ? '¥' + fenToYuan(selectedPrice) : '—' }}</text>
          </view>
          <button class="book-btn" :disabled="submitting || !!restriction?.blocked" @click="submit">
            {{ restriction?.blocked ? '暂不支持线上预约' : (submitting ? '提交中…' : '确认预约') }}
          </button>
        </view>
      </template>
    </template>
  </view>
</template>

<script setup lang="ts">
/** T3.4 预约下单（C-303~C-307）：选宠 → 体型/实时价 → 选技师 → 选日期/槽位 → 确认提交 */
import { ref, computed, watch } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import {
  customerApi,
  type ServiceDetail,
  type StoreHome,
  type AppointmentTechnician,
  type AppointmentConfirm,
  type AppointmentPayMethod,
  type AppointmentSizeType,
  type AppointmentRestriction,
  type CreateAppointmentPayload,
  type CustomerCard
} from '@/api/customer'
import { petApi, type Pet } from '@/api/pet'
import { fenToYuan } from '@/utils/format'
import { ensurePrivacyAgreed } from '@/utils/privacy'

const SIZES: AppointmentSizeType[] = ['S', 'M', 'L', 'XL']
const SIZE_LABELS: Record<string, string> = {
  S: 'S 小型（≤5kg）',
  M: 'M 中型（5-15kg）',
  L: 'L 大型（15-30kg）',
  XL: 'XL 超大型（>30kg）'
}
const PAY_LABELS: Record<string, string> = {
  WECHAT: '微信支付',
  PAY_AT_STORE: '到店支付',
  CARD_BALANCE: '会员卡余额',
  CARD_TIMES: '会员卡扣次'
}

function sizeLabel(size: string) {
  return SIZE_LABELS[size] || size
}
function sizeIndex(size: string) {
  return SIZES.indexOf(size as AppointmentSizeType)
}
function speciesEmoji(species: string) {
  return species === 'DOG' ? '🐶' : species === 'CAT' ? '🐱' : '🐾'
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
  const list: { date: string; weekLabel: string; dayLabel: string }[] = []
  const today = new Date()
  for (let i = 0; i < Math.max(days, 1); i++) {
    const d = new Date(today)
    d.setDate(today.getDate() + i)
    list.push({
      date: fmtDate(d),
      weekLabel: i === 0 ? '今天' : week[d.getDay()],
      dayLabel: `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    })
  }
  return list
}

let itemId = ''
/** 详情页带入的初始体型（仅对首只宠物生效） */
let initSize = ''

const loading = ref(true)
const slotsLoading = ref(false)
const submitting = ref(false)
const detail = ref<ServiceDetail | null>(null)
const storeHome = ref<StoreHome | null>(null)
const pets = ref<Pet[]>([])
const cards = ref<CustomerCard[]>([])
const technicians = ref<AppointmentTechnician[]>([])
const slots = ref<string[]>([])
const dateOptions = ref<{ date: string; weekLabel: string; dayLabel: string }[]>([])

const selectedPetId = ref('')
const selectedSize = ref('')
const selectedStaffId = ref('')
const selectedDate = ref('')
const selectedSlot = ref('')
const remark = ref('')
/** 当前选中的支付选项 value（卡支付形如 CARD_BALANCE:<cardId> / CARD_TIMES:<cardId>） */
const payValue = ref('')
/** 用户是否手动选择过支付方式；未手动选择时有可用卡则默认推荐卡支付 */
const payTouched = ref(false)
const bookingResult = ref<AppointmentConfirm | null>(null)
/** C-315 爽约阻断状态（达阈值时禁止提交预约） */
const restriction = ref<AppointmentRestriction | null>(null)
/** T4.11 订阅消息：预约成功页引导授权（N-1/N-2），上报剩余额度到 subscribe_authorize_log */
const SUBSCRIBE_SCENES = ['N-1', 'N-2']
const subscribeLoading = ref(false)
const subscribeRemain = ref(0)
const subscriptionTip = ref('')
const subscribeTemplates = ref<Record<string, string>>({})

const alivePets = computed(() => pets.value.filter(p => p.status !== 'DECEASED'))
const selectedPet = computed(() => alivePets.value.find(p => p.id === selectedPetId.value) || null)
const slotGranularity = computed(() => storeHome.value?.switches.slotGranularityMinutes || 30)

interface SizeOption {
  sizeType: AppointmentSizeType
  price?: string
  selectable: boolean
  reason: string
}
const sizeOptions = computed<SizeOption[]>(() => {
  const pet = selectedPet.value
  if (!pet || !detail.value) return []
  const baseIdx = sizeIndex(pet.sizeType)
  return SIZES.map(sizeType => {
    const price = detail.value!.prices.find(p => p.sizeType === sizeType)?.price
    const notSmaller = sizeIndex(sizeType) >= baseIdx
    let reason = ''
    if (!notSmaller) reason = '低于档案体型'
    else if (!price) reason = '到店询价'
    return { sizeType, price, selectable: notSmaller && !!price, reason }
  })
})

const selectedPrice = computed(() => {
  if (!detail.value || !selectedSize.value) return ''
  return detail.value.prices.find(p => p.sizeType === selectedSize.value)?.price || ''
})
const selectedTechnicianName = computed(() => {
  if (!selectedStaffId.value) return '不指定技师（系统安排）'
  return technicians.value.find(t => t.id === selectedStaffId.value)?.name || ''
})
interface PayOption {
  value: string
  label: string
  payMethod: AppointmentPayMethod
  cardId?: string
}
/** C-503 当前服务可用会员卡：NORMAL + 未过期 + 储值卡余额足够 / 次卡有次数且适用该服务 */
const availableCards = computed<CustomerCard[]>(() => {
  if (!itemId || !selectedPrice.value) return []
  const price = Number(selectedPrice.value)
  const now = Date.now()
  return cards.value.filter(card => {
    if (card.status !== 'NORMAL') return false
    // 后端时间已统一为 yyyy-MM-dd HH:mm:ss：iOS 不支持空格格式 new Date，转 ISO 后解析
    if (card.expireAt && new Date(String(card.expireAt).replace(' ', 'T')).getTime() <= now) return false
    if (card.cardType === 'STORED_VALUE') {
      return Number(card.principalBalance || 0) + Number(card.bonusBalance || 0) >= price
    }
    if (card.cardType === 'TIMES') {
      if ((card.remainTimes || 0) < 1) return false
      if (!card.applicableServiceIds) return true
      try {
        const ids = JSON.parse(card.applicableServiceIds)
        return !Array.isArray(ids) || ids.length === 0 || ids.map(String).includes(String(itemId))
      } catch {
        return false
      }
    }
    return false
  })
})
const payOptions = computed<PayOption[]>(() => {
  const sw = storeHome.value?.switches
  if (!sw) return []
  const opts: PayOption[] = []
  // C-307/C-503：有可用会员卡时置顶并默认推荐（卡支付不受到店付/强制预付开关限制）
  for (const card of availableCards.value) {
    const name = card.templateName || '会员卡'
    if (card.cardType === 'STORED_VALUE') {
      const bal = Number(card.principalBalance || 0) + Number(card.bonusBalance || 0)
      opts.push({
        value: `CARD_BALANCE:${card.id}`,
        label: `会员卡余额（${name}，余 ¥${fenToYuan(String(bal))}）`,
        payMethod: 'CARD_BALANCE',
        cardId: card.id
      })
    } else {
      opts.push({
        value: `CARD_TIMES:${card.id}`,
        label: `会员卡扣次（${name}，余 ${card.remainTimes} 次）`,
        payMethod: 'CARD_TIMES',
        cardId: card.id
      })
    }
  }
  if (sw.forcePrepay) {
    opts.push({ value: 'WECHAT', label: '微信支付（预付）', payMethod: 'WECHAT' })
  } else if (sw.allowPayAtStore) {
    opts.push({ value: 'PAY_AT_STORE', label: '到店支付', payMethod: 'PAY_AT_STORE' })
    opts.push({ value: 'WECHAT', label: '微信支付', payMethod: 'WECHAT' })
  } else {
    opts.push({ value: 'WECHAT', label: '微信支付', payMethod: 'WECHAT' })
  }
  return opts
})
const cancelRuleText = computed(() => {
  const hours = storeHome.value?.switches.freeCancelHours
  if (hours === undefined) return ''
  return `取消规则：距预约开始 ${hours} 小时前可免费取消，不足 ${hours} 小时请联系门店`
})

function selectPay(value: string) {
  payTouched.value = true
  payValue.value = value
}

// 可选支付方式变化（卡片加载/体型价格变化/用户切换）时维护选中值：
// 未手动选择时默认推荐首项（有可用卡则为卡支付）；已选项失效则回退首项
watch(payOptions, opts => {
  if (!opts.length) {
    payValue.value = ''
    return
  }
  if (!payTouched.value || !opts.some(o => o.value === payValue.value)) {
    payValue.value = opts[0].value
  }
}, { immediate: true })

function initPayMethod() {
  const opts = payOptions.value
  payValue.value = opts.length ? opts[0].value : ''
}

function initDefaultSizeForPet(pet: Pet | null) {
  if (!pet || !detail.value) {
    selectedSize.value = ''
    return
  }
  const baseIdx = sizeIndex(pet.sizeType)
  // 详情页带入的体型：仅在合法（不降档）且已配置价格时采用
  if (initSize && sizeIndex(initSize) >= baseIdx) {
    const entry = detail.value.prices.find(p => p.sizeType === initSize)
    if (entry?.price) {
      selectedSize.value = initSize
      return
    }
  }
  // 默认取档案体型；该档到店询价则升档到第一个可预约档位
  for (let i = baseIdx; i < SIZES.length; i++) {
    const size = SIZES[i]
    const entry = detail.value.prices.find(p => p.sizeType === size)
    if (entry?.price) {
      selectedSize.value = size
      return
    }
  }
  selectedSize.value = ''
}

function selectPet(petId: string) {
  if (selectedPetId.value === petId) return
  selectedPetId.value = petId
  initDefaultSizeForPet(selectedPet.value)
  initSize = ''
}

function selectSize(opt: SizeOption) {
  if (!opt.selectable) {
    if (opt.reason === '低于档案体型') {
      uni.showToast({ title: '所选体型不能小于宠物档案体型', icon: 'none' })
    } else {
      uni.showToast({ title: '该体型档位需到店询价，暂不支持线上预约', icon: 'none' })
    }
    return
  }
  selectedSize.value = opt.sizeType
}

function selectStaff(staffId: string, tech?: AppointmentTechnician) {
  if (staffId && tech && tech.available === false) {
    uni.showToast({ title: '该技师当日暂无可约时段，请更换技师或日期', icon: 'none' })
    return
  }
  if (selectedStaffId.value === staffId) return
  selectedStaffId.value = staffId
  selectedSlot.value = ''
  loadSlots()
}

function selectDate(date: string) {
  if (selectedDate.value === date) return
  selectedDate.value = date
  selectedSlot.value = ''
  loadSlots()
  loadTechnicians()
}

async function loadTechnicians() {
  try {
    technicians.value = await customerApi.appointmentTechnicians({
      date: selectedDate.value,
      serviceItemId: itemId
    })
    // 已选技师当日变为不可约：回退为「不指定」并刷新槽位
    if (selectedStaffId.value) {
      const current = technicians.value.find(t => t.id === selectedStaffId.value)
      if (!current || current.available === false) {
        selectedStaffId.value = ''
        await loadSlots()
      }
    }
  } catch {
    // 请求层已提示
  }
}

async function loadSlots() {
  if (!selectedDate.value || !itemId) {
    slots.value = []
    return
  }
  slotsLoading.value = true
  try {
    const params: { staffId?: string; date: string; serviceItemId: string } = {
      date: selectedDate.value,
      serviceItemId: itemId
    }
    if (selectedStaffId.value) params.staffId = selectedStaffId.value
    slots.value = await customerApi.appointmentSlots(params)
    if (selectedSlot.value && !slots.value.includes(selectedSlot.value)) {
      selectedSlot.value = ''
    }
  } catch {
    slots.value = []
  } finally {
    slotsLoading.value = false
  }
}

onLoad(async (query) => {
  itemId = String(query?.serviceItemId || '')
  initSize = String(query?.sizeType || '')
  if (!itemId) {
    // 缺少服务项目时回到服务列表选择项目，避免直接落在空白预约页
    uni.switchTab({ url: '/pages/customer/service/index' })
    return
  }
  try {
    const [detailRes, homeRes] = await Promise.all([
      customerApi.serviceDetail(itemId),
      customerApi.storeHome().catch(() => null)
    ])
    detail.value = detailRes
    storeHome.value = homeRes
    initPayMethod()
    const days = homeRes?.switches.bookableDays || 14
    dateOptions.value = buildDateOptions(days)
    selectedDate.value = dateOptions.value[0]?.date || ''

    // 宠物与会员卡列表需登录（无 token 时请求层自动静默登录）
    try {
      const [petList, cardList, restrictionRes] = await Promise.all([
        petApi.list().catch(() => [] as Pet[]),
        customerApi.myCards().catch(() => [] as CustomerCard[]),
        customerApi.appointmentRestriction().catch(() => null)
      ])
      pets.value = petList
      cards.value = cardList
      restriction.value = restrictionRes
    } catch {
      pets.value = []
      cards.value = []
    }
    const firstPet = alivePets.value[0]
    if (firstPet) {
      selectPet(firstPet.id)
    }

    await Promise.all([loadTechnicians(), loadSlots()])
    // 今日无排班或无剩余可约时段时，自动切到首个有可约时段的日期
    if (slots.value.length === 0) {
      for (const option of dateOptions.value.slice(1)) {
        try {
          const available = await customerApi.appointmentSlots({
            date: option.date,
            serviceItemId: itemId
          })
          if (available.length > 0) {
            selectedDate.value = option.date
            selectedSlot.value = ''
            slots.value = available
            await loadTechnicians()
            break
          }
        } catch {
          // 单日查询失败时继续尝试后续日期
        }
      }
    }
  } catch {
    detail.value = null
  } finally {
    loading.value = false
  }
})

async function submit() {
  if (!ensurePrivacyAgreed()) return
  if (restriction.value?.blocked) {
    uni.showToast({ title: restriction.value.message || '暂不支持线上预约，请电话联系门店', icon: 'none' })
    return
  }
  if (alivePets.value.length === 0) {
    uni.showToast({ title: '请先为宠物建档', icon: 'none' })
    return
  }
  if (!selectedPetId.value) {
    uni.showToast({ title: '请选择宠物', icon: 'none' })
    return
  }
  if (!selectedSize.value || !selectedPrice.value) {
    uni.showToast({ title: '请选择可预约的体型档位', icon: 'none' })
    return
  }
  if (!selectedDate.value) {
    uni.showToast({ title: '请选择预约日期', icon: 'none' })
    return
  }
  if (!selectedSlot.value) {
    uni.showToast({ title: '请选择预约时段', icon: 'none' })
    return
  }
  const payOpt = payOptions.value.find(o => o.value === payValue.value)
  if (!payOpt) {
    uni.showToast({ title: '请选择支付方式', icon: 'none' })
    return
  }
  submitting.value = true
  try {
    const payload: CreateAppointmentPayload = {
      serviceItemId: itemId,
      petId: selectedPetId.value,
      appointDate: selectedDate.value,
      startTime: selectedSlot.value,
      sizeType: selectedSize.value as AppointmentSizeType,
      payMethod: payOpt.payMethod
    }
    if (payOpt.cardId) payload.cardId = payOpt.cardId
    if (selectedStaffId.value) payload.staffId = selectedStaffId.value
    const trimmed = remark.value.trim()
    if (trimmed) payload.remark = trimmed
    bookingResult.value = await customerApi.createAppointment(payload)
    uni.pageScrollTo({ scrollTop: 0, duration: 0 })
  } catch {
    // 请求层已 toast 后端 msg（如「该时段刚被约走，请重新选择」）；重新拉取槽位
    await loadSlots()
  } finally {
    submitting.value = false
  }
}

async function bookAgain() {
  bookingResult.value = null
  subscribeRemain.value = 0
  subscriptionTip.value = ''
  selectedSlot.value = ''
  remark.value = ''
  payTouched.value = false
  payValue.value = payOptions.value[0]?.value || ''
  await Promise.all([loadTechnicians(), loadSlots()])
}

async function subscribeReminder() {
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
      subscriptionTip.value = '已开启提醒，预约前 2 小时与服务完成时将微信通知您'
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

/** C-308 复制预约信息，便于顾客粘贴到系统日历添加提醒 */
function copyBookingInfo() {
  const r = bookingResult.value
  if (!r) return
  const text = `【PetBell 预约】${r.appointDate} ${r.startTime}-${r.endTime} ${r.serviceName}（${r.petName}），预约单号 ${r.appointNo}，技师 ${r.staffName}`
  uni.setClipboardData({
    data: text,
    success: () => uni.showToast({ title: '已复制，可粘贴到日历', icon: 'none' })
  })
}

function goHome() {
  uni.switchTab({ url: '/pages/customer/home/index' })
}
function goCreatePet() {
  uni.navigateTo({ url: '/pages/customer/pet/edit' })
}
</script>

<style lang="scss" scoped>
.appointment-page { padding-bottom: 180rpx; }
.service-card { display: block; }
.service-name { font-size: 34rpx; font-weight: 700; color: $pb-text; }
.service-meta { font-size: 26rpx; color: $pb-primary-deep; margin-top: 12rpx; font-weight: 600; }
.pb-card + .pb-card { margin-top: 20rpx; }
.section-title {
  display: flex; align-items: center; justify-content: space-between;
  font-size: 30rpx; font-weight: 700; color: $pb-text; margin-bottom: 16rpx;
}
.slot-title { margin-top: 28rpx; }
.slot-rule { font-size: 22rpx; color: $pb-text-sub; font-weight: 400; }
.hint { font-size: 22rpx; color: $pb-text-sub; margin-top: 12rpx; line-height: 1.5; }
.check { margin-left: 16rpx; color: $pb-primary; font-size: 30rpx; font-weight: 700; }

/* 宠物 */
.empty-inline { text-align: center; padding: 16rpx 0; }
.empty-text { font-size: 26rpx; color: $pb-text-sub; margin-bottom: 16rpx; }
.pet-item {
  display: flex; align-items: center; padding: 20rpx 16rpx;
  border: 2rpx solid #fbf0e6; border-radius: 20rpx; margin-bottom: 12rpx;
}
.pet-item.selected { border-color: $pb-primary; background: $pb-pink-light; }
.pet-emoji {
  width: 76rpx; height: 76rpx; border-radius: 50%; margin-right: 16rpx;
  background: $pb-pink-light; display: flex; align-items: center; justify-content: center;
  font-size: 44rpx; flex-shrink: 0;
}
.pet-item.selected .pet-emoji { background: #fff; }
.pet-info { flex: 1; }
.pet-name { font-size: 28rpx; font-weight: 600; color: $pb-text; }
.pet-meta { font-size: 22rpx; color: $pb-text-sub; margin-top: 4rpx; }

/* 体型 */
.size-row {
  display: flex; align-items: center; padding: 20rpx 12rpx;
  border-bottom: 1rpx solid #fbf0e6; border-radius: 16rpx;
}
.size-row.selected { background: $pb-pink-light; }
.size-row.disabled .size-name { color: #d8c6bc; }
.size-name { flex: 1; font-size: 28rpx; color: $pb-text; }
.size-price { font-size: 28rpx; font-weight: 700; color: $pb-primary-deep; }
.size-price.inquiry { color: $pb-text-sub; font-weight: 400; font-size: 24rpx; }

/* 技师 */
.tech-item {
  display: flex; align-items: center; padding: 20rpx 16rpx;
  border: 2rpx solid #fbf0e6; border-radius: 20rpx; margin-bottom: 12rpx;
}
.tech-item.selected { border-color: $pb-primary; background: $pb-pink-light; }
.tech-item.disabled { opacity: 0.5; }
.tech-avatar {
  width: 76rpx; height: 76rpx; border-radius: 50%; margin-right: 16rpx;
  background: $pb-pink-light; color: $pb-primary-deep; font-size: 30rpx; font-weight: 600;
  display: flex; align-items: center; justify-content: center;
  flex-shrink: 0; overflow: hidden;
}
.tech-info { flex: 1; min-width: 0; }
.tech-name { font-size: 28rpx; font-weight: 600; color: $pb-text; }
.tech-intro {
  font-size: 22rpx; color: $pb-text-sub; margin-top: 4rpx;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}

/* 日期与时段 */
.date-scroll { width: 100%; }
.date-list { display: flex; }
.date-item {
  flex-shrink: 0; width: 116rpx; padding: 16rpx 0; margin-right: 12rpx;
  text-align: center; border: 2rpx solid #fbf0e6; border-radius: 20rpx;
}
.date-item.selected { border-color: $pb-primary; background: $pb-pink-light; }
.date-week { font-size: 22rpx; color: $pb-text-sub; }
.date-item.selected .date-week { color: $pb-primary-deep; }
.date-day { font-size: 28rpx; font-weight: 700; margin-top: 4rpx; color: $pb-text; }
.date-item.selected .date-day { color: $pb-primary-deep; }
.slot-grid { display: flex; flex-wrap: wrap; }
.slot-item {
  width: calc(25% - 12rpx); margin: 0 16rpx 16rpx 0; padding: 14rpx 0;
  text-align: center; font-size: 26rpx; color: $pb-text;
  border: 2rpx solid #fbf0e6; border-radius: 16rpx;
}
.slot-item:nth-child(4n) { margin-right: 0; }
.slot-item.selected {
  border-color: $pb-primary; color: #fff; font-weight: 600;
  background: linear-gradient(135deg, $pb-primary 0%, $pb-primary-deep 100%);
}

/* 确认信息 */
.summary { margin-bottom: 12rpx; }
.summary-row { display: flex; justify-content: space-between; padding: 10rpx 0; font-size: 26rpx; }
.summary-row .k { color: $pb-text-sub; flex-shrink: 0; margin-right: 24rpx; }
.summary-row .v { color: $pb-text; text-align: right; }
.summary-row .v.price { color: $pb-primary-deep; font-weight: 700; }
.field-label { font-size: 26rpx; color: $pb-text-sub; margin: 20rpx 0 12rpx; }
.remark {
  width: 100%; min-height: 120rpx; box-sizing: border-box;
  background: $pb-bg; border-radius: 20rpx; padding: 16rpx 20rpx;
  font-size: 26rpx; color: $pb-text;
}
.pay-item {
  display: flex; align-items: center; justify-content: space-between;
  padding: 20rpx 20rpx; border: 2rpx solid #fbf0e6; border-radius: 20rpx;
  margin-bottom: 12rpx; font-size: 28rpx; color: $pb-text;
}
.pay-item.selected { border-color: $pb-primary; background: $pb-pink-light; }

/* 预约成功 */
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
.confirm-actions { margin-top: 32rpx; }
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
.subscribe-btn.plain { background: #fff; color: $pb-primary-deep; border: 2rpx solid $pb-primary; }
.subscribe-btn[disabled] { opacity: 0.8; }
.subscribe-tip { font-size: 22rpx; color: #2e9e77; margin-top: 12rpx; text-align: center; }
.calendar-box {
  margin-top: 20rpx; padding: 24rpx; border-radius: 20rpx;
  background: $pb-sky-light; text-align: left;
}
.blocked-banner {
  margin-bottom: 20rpx; padding: 24rpx; border-radius: 20rpx;
  background: #fff0f0; border: 2rpx solid #f5c2c7;
}
.blocked-title { font-size: 28rpx; font-weight: 700; color: #c0392b; }
.blocked-text { font-size: 24rpx; color: #a94442; margin-top: 8rpx; line-height: 1.5; }

/* 底部提交栏 */
.footer {
  position: fixed; left: 0; right: 0; bottom: 0;
  display: flex; align-items: center;
  padding: 20rpx 24rpx calc(20rpx + env(safe-area-inset-bottom));
  background: #fff; box-shadow: 0 -8rpx 24rpx rgba(255, 150, 120, 0.12);
}
.footer-price { flex: 1; display: flex; align-items: baseline; }
.footer-label { font-size: 24rpx; color: $pb-text-sub; margin-right: 8rpx; }
.footer-amount { font-size: 36rpx; font-weight: 700; color: $pb-primary-deep; }
.book-btn {
  width: 300rpx; background: linear-gradient(135deg, $pb-primary 0%, $pb-primary-deep 100%);
  color: #fff; font-size: 30rpx; font-weight: 600;
  border-radius: $pb-radius-pill; padding: 10rpx 0; margin: 0; border: none;
}
.book-btn::after { border: none; }
.book-btn[disabled] { background: #f1e4db; color: $pb-text-sub; }
</style>
