<template>
  <view class="page">
    <view class="brand">
      <view class="title">PetBell 商家版</view>
      <view class="sub">员工登录（B-202，密码错误 5 次锁定 15 分钟）</view>
    </view>

    <view class="form">
      <!-- 商家小程序微信授权 + 手机号匹配员工登录（T3.1） -->
      <!-- #ifdef MP-WEIXIN -->
      <button class="wx-btn" open-type="getPhoneNumber" :disabled="wxLoading" @getphonenumber="onGetPhoneNumber">
        {{ wxLoading ? '登录中…' : '微信手机号授权登录' }}
      </button>
      <view class="wx-hint">使用微信绑定手机号匹配门店员工账号</view>
      <!-- #endif -->
      <!-- #ifndef MP-WEIXIN -->
      <view class="field">
        <text class="label">员工手机号（H5 联调 Mock）</text>
        <input v-model="wxPhone" type="number" class="input" placeholder="演示账号：13800008888" />
      </view>
      <wd-button type="primary" block :loading="wxLoading" @click="wxLoginMock">微信授权登录（Mock）</wd-button>
      <view class="wx-hint">真机小程序请使用「微信手机号授权登录」</view>
      <!-- #endif -->

      <view class="divider"><text>或 使用账号密码登录</text></view>

      <view class="field">
        <text class="label">门店 ID</text>
        <input v-model="storeId" type="number" class="input" placeholder="演示门店：1" />
      </view>
      <view class="field">
        <text class="label">手机号</text>
        <input v-model="phone" type="number" class="input" placeholder="演示账号：13800008888" />
      </view>
      <view class="field">
        <text class="label">密码</text>
        <input v-model="password" password class="input" placeholder="演示密码：admin123" />
      </view>
      <wd-button type="primary" block :loading="loading" @click="login">登 录</wd-button>
      <view class="hint">演示数据来自 sql/seed.sql（需后端已连接 MySQL）</view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { merchantApi } from '@/api/merchant'
import { setToken } from '@/utils/auth'

const storeId = ref('1')
const phone = ref('')
const password = ref('')
const loading = ref(false)

const wxPhone = ref('')
const wxLoading = ref(false)

async function login() {
  if (!phone.value || !password.value) {
    uni.showToast({ title: '请输入手机号和密码', icon: 'none' })
    return
  }
  loading.value = true
  try {
    const res = await merchantApi.login(Number(storeId.value || 1), phone.value, password.value)
    setToken(res.token)
    uni.reLaunch({ url: '/pages/merchant/workbench/index' })
  } catch {
    // 请求层已 toast 后端 msg（如「手机号或密码错误」）
  } finally {
    loading.value = false
  }
}

/** 小程序 getPhoneNumber 回调：e.detail.code 换手机号并匹配在职员工；同时取 uni.login code 绑定 openid（B-1002） */
async function onGetPhoneNumber(e: any) {
  const code = e?.detail?.code
  if (!code) {
    uni.showToast({ title: '已取消手机号授权', icon: 'none' })
    return
  }
  const jsCode = await getWxLoginCode()
  doWxLogin({ phoneCode: code, jsCode })
}

/** 取微信登录 code（仅小程序端；H5/dev 返回 undefined） */
function getWxLoginCode(): Promise<string | undefined> {
  return new Promise<string | undefined>((resolve) => {
    // #ifdef MP-WEIXIN
    uni.login({
      provider: 'weixin',
      success: ({ code }) => resolve(code || undefined),
      fail: () => resolve(undefined)
    })
    // #endif
    // #ifndef MP-WEIXIN
    resolve(undefined)
    // #endif
  })
}

/** H5/dev 联调：后端 wechat.mock-enabled=true 时允许直传手机号 */
function wxLoginMock() {
  if (!wxPhone.value) {
    uni.showToast({ title: '请输入员工手机号', icon: 'none' })
    return
  }
  doWxLogin({ phone: wxPhone.value.trim() })
}

async function doWxLogin(payload: { phoneCode?: string; phone?: string; jsCode?: string }) {
  wxLoading.value = true
  try {
    const res = await merchantApi.wxLogin(payload)
    setToken(res.token)
    uni.reLaunch({ url: '/pages/merchant/workbench/index' })
  } catch {
    // 请求层已 toast 后端 msg（如「手机号未匹配到门店员工账号」「账号已停用」）
  } finally {
    wxLoading.value = false
  }
}
</script>

<style scoped>
.page { padding: 48rpx 32rpx; }
.brand { text-align: center; margin-bottom: 48rpx; }
.title { font-size: 44rpx; font-weight: 700; }
.sub { font-size: 24rpx; color: #999; margin-top: 12rpx; }
.form { background: #fff; border-radius: 16rpx; padding: 32rpx; }
.field { margin-bottom: 24rpx; }
.label { font-size: 26rpx; color: #666; }
.input { border-bottom: 1rpx solid #eee; padding: 16rpx 0; font-size: 30rpx; }
.hint { font-size: 22rpx; color: #bbb; text-align: center; margin-top: 24rpx; }
.wx-btn {
  background: #07c160; color: #fff; font-size: 30rpx;
  border-radius: 12rpx; line-height: 88rpx; padding: 0;
  margin-bottom: 12rpx;
}
.wx-btn::after { border: none; }
.wx-btn[disabled] { background: #b7ebd0; color: #fff; }
.wx-hint { font-size: 22rpx; color: #999; text-align: center; margin-bottom: 8rpx; }
.divider {
  text-align: center; color: #bbb; font-size: 22rpx;
  margin: 24rpx 0;
}
</style>
