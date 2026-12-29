<template>
  <view class="pb-page card-mall-page">
    <!-- C-501 购卡成功（N-7 开卡/余额变动提醒订阅引导） -->
    <view v-if="successTpl" class="pb-card success-card">
      <view class="success-icon">✓</view>
      <view class="success-title">购卡成功</view>
      <view class="success-sub">{{ successTpl.name }} 已自动开卡，可在「我的会员卡」查看</view>
      <view class="subscribe-box">
        <view class="subscribe-title">🔔 开启开卡/余额变动提醒</view>
        <view class="subscribe-desc">订阅后开卡成功、余额变动将收到微信提醒，订阅消息不可用时自动转为站内信</view>
        <button v-if="subscribeRemain > 0" class="subscribe-btn done" disabled>
          已开启提醒（剩余 {{ subscribeRemain }} 次）
        </button>
        <button v-else class="subscribe-btn" :disabled="subscribeLoading" @click="subscribeReminder">
          {{ subscribeLoading ? '处理中…' : '订阅消息提醒' }}
        </button>
        <view v-if="subscriptionTip" class="subscribe-tip">{{ subscriptionTip }}</view>
      </view>
      <view class="success-actions">
        <wd-button type="primary" block @click="goMy">查看我的会员卡</wd-button>
        <wd-button plain block custom-style="margin-top: 16rpx" @click="continueShopping">继续逛逛</wd-button>
      </view>
    </view>

    <template v-else>
    <!-- C-501 卡商城头部 -->
    <view class="hero-card">
      <view class="hero-title">💳 会员卡商城</view>
      <view class="hero-sub">储值更划算 · 次卡更省心</view>
      <view class="hero-link" hover-class="pb-press" @click="goMy">我的会员卡 ›</view>
    </view>

    <!-- 卡类型筛选 -->
    <view class="filter-row">
      <view
        v-for="tab in tabs"
        :key="tab.value"
        class="filter-item"
        :class="{ active: filter === tab.value }"
        @click="filter = tab.value"
      >{{ tab.label }}</view>
    </view>

    <!-- C-506 退卡政策 / 有效期规则（门店配置） -->
    <view v-if="policy && (policy.refundPolicy || policy.expireRule)" class="pb-card policy-card">
      <view class="policy-title">📋 退卡与有效期说明</view>
      <view v-if="policy.refundPolicy" class="policy-row">
        <text class="policy-k">退卡政策</text>
        <text class="policy-v">{{ policy.refundPolicy }}</text>
      </view>
      <view v-if="policy.expireRule" class="policy-row">
        <text class="policy-k">有效期规则</text>
        <text class="policy-v">{{ policy.expireRule }}</text>
      </view>
    </view>

    <view v-if="loading" class="pb-empty">加载中…</view>
    <view v-else-if="filtered.length === 0" class="pb-empty">
      商家暂未上架会员卡，敬请期待～
    </view>

    <view v-for="tpl in filtered" :key="tpl.id" class="pb-card tpl-card">
      <view class="tpl-head">
        <view class="tpl-name">{{ tpl.name }}</view>
        <view class="pb-tag" :class="tpl.cardType === 'STORED_VALUE' ? 'tag-stored' : 'tag-times'">
          {{ tpl.cardType === 'STORED_VALUE' ? '储值卡' : '次卡' }}
        </view>
      </view>

      <view class="tpl-price">
        <text class="price-symbol">¥</text>
        <text class="price-num">{{ fenToYuan(tpl.salePrice) }}</text>
      </view>

      <view class="tpl-benefits">
        <template v-if="tpl.cardType === 'STORED_VALUE'">
          <view class="benefit-row">到账本金 ¥{{ fenToYuan(tpl.principalAmount) }}</view>
          <view v-if="Number(tpl.bonusAmount) > 0" class="benefit-row bonus">
            🎁 赠送金 ¥{{ fenToYuan(tpl.bonusAmount) }}
          </view>
        </template>
        <template v-else>
          <view class="benefit-row">可用 {{ tpl.totalTimes }} 次</view>
          <view class="benefit-row">{{ applicableText(tpl) }}</view>
        </template>
        <view class="benefit-row">有效期：{{ tpl.validDays ? tpl.validDays + ' 天' : '永久有效' }}</view>
      </view>

      <view class="tpl-actions">
        <button class="buy-btn" :disabled="payingId === tpl.id" @click="buy(tpl)">
          {{ payingId === tpl.id ? '处理中…' : '立即购买' }}
        </button>
      </view>
    </view>
    </template>
  </view>
</template>

<script setup lang="ts">
/** C-501 卡商城：在售卡种列表 → 购卡下单 → 微信支付（dev 走后端 mock）→ 支付成功自动开卡 */
import { ref, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { customerApi, type CardTemplate, type CardPolicy, type PrepayResult, type ServiceItem } from '@/api/customer'
import { fenToYuan } from '@/utils/format'
import { ensurePrivacyAgreed } from '@/utils/privacy'

type CardFilter = 'ALL' | 'STORED_VALUE' | 'TIMES'

const tabs: { value: CardFilter; label: string }[] = [
  { value: 'ALL', label: '全部' },
  { value: 'STORED_VALUE', label: '储值卡' },
  { value: 'TIMES', label: '次卡' }
]

const loading = ref(true)
const payingId = ref('')
const filter = ref<CardFilter>('ALL')
const templates = ref<CardTemplate[]>([])
const services = ref<ServiceItem[]>([])
const policy = ref<CardPolicy | null>(null)
/** 购卡成功态（非空时展示成功页与 N-7 订阅引导） */
const successTpl = ref<CardTemplate | null>(null)
const SUBSCRIBE_SCENES = ['N-7']
const subscribeLoading = ref(false)
const subscribeRemain = ref(0)
const subscriptionTip = ref('')
const subscribeTemplates = ref<Record<string, string>>({})

const filtered = computed(() =>
  filter.value === 'ALL'
    ? templates.value
    : templates.value.filter(t => t.cardType === filter.value)
)

const serviceMap = computed(() => {
  const map: Record<string, string> = {}
  for (const s of services.value) map[String(s.id)] = s.name
  return map
})

function applicableText(tpl: CardTemplate) {
  if (!tpl.applicableServiceIds || !tpl.applicableServiceIds.trim()) return '适用全部门店服务'
  try {
    const ids = JSON.parse(tpl.applicableServiceIds) as (string | number)[]
    if (!ids || ids.length === 0) return '适用全部门店服务'
    const names = ids.map(id => serviceMap.value[String(id)] || `服务#${id}`)
    return `适用：${names.join('、')}`
  } catch {
    return '适用指定服务'
  }
}

async function load() {
  loading.value = true
  try {
    const [tpls, svcs, policyRes] = await Promise.all([
      customerApi.cardMallList(),
      customerApi.serviceList().catch(() => [] as ServiceItem[]),
      customerApi.cardPolicy().catch(() => null)
    ])
    templates.value = tpls
    services.value = svcs
    policy.value = policyRes
  } catch {
    templates.value = []
  } finally {
    loading.value = false
  }
}

onShow(load)

function goMy() {
  uni.navigateTo({ url: '/pages/customer/card/my' })
}

function confirmBuy(tpl: CardTemplate): Promise<void> {
  return new Promise((resolve, reject) => {
    uni.showModal({
      title: '确认购买',
      content: `${tpl.name}，需支付 ¥${fenToYuan(tpl.salePrice)}`,
      confirmText: '去支付',
      success: res => (res.confirm ? resolve() : reject(new Error('cancel'))),
      fail: () => reject(new Error('cancel'))
    })
  })
}

async function buy(tpl: CardTemplate) {
  if (payingId.value) return
  if (!ensurePrivacyAgreed()) return
  try {
    await confirmBuy(tpl)
  } catch {
    return
  }
  payingId.value = tpl.id
  try {
    const order = await customerApi.purchaseCard(tpl.id)
    const prepay = await customerApi.prepay(order.orderId)
    if (prepay.mock) {
      // dev 联调：商户号未开通，后端模拟支付成功并触发回调自动开卡
      await customerApi.mockPaySuccess(order.orderId)
    } else {
      await requestWxPayment(prepay)
    }
    // 支付成功：展示购卡成功页并引导订阅 N-7（开卡/余额变动提醒）
    successTpl.value = tpl
    subscribeRemain.value = 0
    subscriptionTip.value = ''
    uni.pageScrollTo({ scrollTop: 0, duration: 0 })
  } catch (e) {
    if ((e as Error)?.message === '支付未完成') {
      uni.showToast({ title: '支付未完成，可稍后在「我的会员卡」查看', icon: 'none' })
    }
    // 其余业务错误请求层已 toast；未登录由请求层静默重登后重试
  } finally {
    payingId.value = ''
  }
}

/** 继续逛逛：回到卡商城列表 */
function continueShopping() {
  successTpl.value = null
  subscribeRemain.value = 0
  subscriptionTip.value = ''
  load()
}

/** N-7 订阅引导：小程序拉起订阅弹窗并上报授权额度；非微信端模拟授权 1 次 */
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
      subscriptionTip.value = '已开启提醒，开卡成功与余额变动时将微信通知您'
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

/** 真机微信支付（H5/其他端不支持，dev 环境走上面的 mock 分支） */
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
    reject(new Error('当前环境不支持微信支付，请联系门店'))
    // #endif
  })
}
</script>

<style lang="scss" scoped>
.card-mall-page { padding-bottom: 48rpx; }

.hero-card {
  position: relative; overflow: hidden; padding: 36rpx 32rpx;
  border-radius: $pb-radius-card;
  background: linear-gradient(150deg, #ffe3ec 0%, #fff1e0 100%);
  box-shadow: $pb-shadow-card;
}
.hero-title { font-size: 38rpx; font-weight: 700; color: $pb-text; }
.hero-sub { font-size: 24rpx; color: #b08a72; margin-top: 10rpx; }
.hero-link {
  position: absolute; right: 28rpx; top: 34rpx;
  font-size: 24rpx; color: $pb-primary-deep;
  background: rgba(255, 255, 255, 0.85);
  padding: 8rpx 22rpx; border-radius: $pb-radius-pill;
}

.filter-row { display: flex; gap: 16rpx; margin: 28rpx 4rpx 20rpx; }
.policy-card { margin-bottom: 22rpx; padding: 24rpx 28rpx; }
.policy-title { font-size: 28rpx; font-weight: 700; color: $pb-text; margin-bottom: 12rpx; }
.policy-row { display: flex; gap: 16rpx; font-size: 24rpx; line-height: 1.7; margin-top: 8rpx; }
.policy-k { flex-shrink: 0; color: $pb-primary-deep; font-weight: 600; }
.policy-v { flex: 1; color: $pb-text-sub; white-space: pre-wrap; }
.filter-item {
  padding: 10rpx 32rpx; border-radius: $pb-radius-pill;
  font-size: 26rpx; color: $pb-text-sub; background: #fff;
  box-shadow: $pb-shadow-card;
}
.filter-item.active {
  color: #fff; font-weight: 600;
  background: linear-gradient(135deg, $pb-primary 0%, $pb-primary-deep 100%);
}

.tpl-card { margin-bottom: 22rpx; }
.tpl-head { display: flex; align-items: center; justify-content: space-between; }
.tpl-name { flex: 1; min-width: 0; font-size: 32rpx; font-weight: 700; color: $pb-text; margin-right: 16rpx; }
.tag-stored { background: $pb-cheese-light; color: #a4762a; }
.tag-times { background: $pb-sky-light; color: #3d7fc4; }

.tpl-price { margin-top: 18rpx; display: flex; align-items: baseline; color: $pb-primary-deep; }
.price-symbol { font-size: 26rpx; font-weight: 700; }
.price-num { font-size: 56rpx; font-weight: 800; line-height: 1.1; }

.tpl-benefits {
  margin-top: 18rpx; padding: 18rpx 22rpx;
  background: $pb-bg; border-radius: 20rpx;
}
.benefit-row { font-size: 24rpx; color: $pb-text; line-height: 1.9; }
.benefit-row.bonus { color: $pb-primary-deep; font-weight: 600; }

.tpl-actions { margin-top: 24rpx; }
.buy-btn {
  background: linear-gradient(135deg, $pb-primary 0%, $pb-primary-deep 100%);
  color: #fff; font-size: 28rpx; font-weight: 600;
  border-radius: $pb-radius-pill; line-height: 80rpx; border: none;
}
.buy-btn::after { border: none; }
.buy-btn[disabled] { opacity: 0.6; }

/* 购卡成功 + N-7 订阅引导 */
.success-card { text-align: center; padding-top: 48rpx; }
.success-icon {
  width: 88rpx; height: 88rpx; line-height: 88rpx; margin: 0 auto 16rpx;
  border-radius: 50%; background: $pb-mint-light; color: #2e9e77; font-size: 48rpx;
}
.success-title { font-size: 36rpx; font-weight: 700; color: $pb-text; }
.success-sub { font-size: 24rpx; color: $pb-text-sub; margin: 12rpx 0 24rpx; }
.subscribe-box {
  margin-top: 8rpx; padding: 24rpx; border-radius: 20rpx;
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
.success-actions { margin-top: 32rpx; }
</style>
