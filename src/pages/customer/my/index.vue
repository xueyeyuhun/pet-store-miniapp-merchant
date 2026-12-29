<template>
  <view class="pb-page my-page">
    <view class="user-card" :hover-class="logged ? 'pb-press' : 'none'" @click="logged && openEdit()">
      <view class="avatar-wrap">
        <image v-if="profile?.avatarUrl" class="avatar-img" :src="profile.avatarUrl" mode="aspectFill" />
        <text v-else class="avatar">🐾</text>
      </view>
      <view class="user-info">
        <view class="name">{{ logged ? displayName : '未登录' }}</view>
        <view class="sub">
          {{ logged ? (profile?.phone || '未绑定手机号') : '微信环境进入自动静默登录（C-101）' }}
        </view>
      </view>
      <view v-if="logged" class="edit-hint">编辑 ›</view>
    </view>

    <wd-button v-if="!logged" type="primary" block @click="login">手动登录</wd-button>
    <wd-button v-else type="info" plain block @click="logout">退出登录</wd-button>

    <!-- C-102 手机号绑定：小程序用官方授权组件；H5/dev 手动输入（后端 mock） -->
    <view v-if="logged && !profile?.phoneBound" class="pb-card bind-card">
      <view class="bind-title">📱 绑定手机号</view>
      <view class="bind-sub">预约/购卡前需绑定，仅用于服务联络（C-102）</view>
      <!-- #ifdef MP-WEIXIN -->
      <button class="bind-btn" open-type="getPhoneNumber" @getphonenumber="onGetPhone">微信手机号一键绑定</button>
      <!-- #endif -->
      <!-- #ifdef H5 -->
      <button class="bind-btn" @click="phoneDialog = true">绑定手机号（H5 演示）</button>
      <!-- #endif -->
    </view>

    <view class="pb-card menu">
      <view class="menu-item" hover-class="pb-press" @click="goPets">
        <text class="menu-emoji">🐾</text>我的宠物<text class="menu-arrow">›</text>
      </view>
      <view class="menu-item" hover-class="pb-press" @click="goOrders">
        <text class="menu-emoji">🧾</text>我的订单<text class="menu-arrow">›</text>
      </view>
      <view class="menu-item" hover-class="pb-press" @click="goAppointments">
        <text class="menu-emoji">📅</text>我的预约<text class="menu-arrow">›</text>
      </view>
      <view class="menu-item" hover-class="pb-press" @click="goBoardings">
        <text class="menu-emoji">🏠</text>我的寄养<text class="menu-arrow">›</text>
      </view>
      <view class="menu-item" hover-class="pb-press" @click="goCards">
        <text class="menu-emoji">💳</text>我的会员卡<text class="menu-arrow">›</text>
      </view>
      <view class="menu-item" hover-class="pb-press" @click="goCardMall">
        <text class="menu-emoji">🎁</text>会员卡商城<text class="menu-arrow">›</text>
      </view>
      <view class="menu-item" hover-class="pb-press" @click="goMessages">
        <text class="menu-emoji">📨</text>消息中心
        <view v-if="unread > 0" class="badge">{{ unread > 99 ? '99+' : unread }}</view>
        <text class="menu-arrow">›</text>
      </view>
      <view class="menu-item" hover-class="pb-press" @click="goDeactivate">
        <text class="menu-emoji">🛡</text>账号注销<text class="menu-arrow">›</text>
      </view>
      <view class="menu-item" hover-class="pb-press" @click="goPrivacy">
        <text class="menu-emoji">📜</text>关于 · 隐私保护指引<text class="menu-arrow">›</text>
      </view>
    </view>

    <!-- C-103 资料编辑弹层 -->
    <view v-if="editDialog" class="mask" @click.self="editDialog = false">
      <view class="dialog">
        <view class="dialog-title">编辑资料</view>
        <!-- #ifdef MP-WEIXIN -->
        <button class="avatar-choose" open-type="chooseAvatar" @chooseavatar="onChooseAvatar">
          <image v-if="editAvatar" class="avatar-img small" :src="editAvatar" mode="aspectFill" />
          <view v-else class="avatar small">🐾</view>
          <view class="avatar-tip">{{ uploadingAvatar ? '上传中…' : '点击选择微信头像' }}</view>
        </button>
        <!-- #endif -->
        <!-- #ifndef MP-WEIXIN -->
        <button class="avatar-choose" @click="chooseAvatarFromAlbum">
          <image v-if="editAvatar" class="avatar-img small" :src="editAvatar" mode="aspectFill" />
          <view v-else class="avatar small">🐾</view>
          <view class="avatar-tip">{{ uploadingAvatar ? '上传中…' : '点击选择头像' }}</view>
        </button>
        <!-- #endif -->
        <input v-model="editNickname" class="nick-input" placeholder="请输入昵称（1~30 字）" maxlength="30" />
        <view class="dialog-actions">
          <button class="btn ghost" @click="editDialog = false">取消</button>
          <button class="btn primary" :disabled="uploadingAvatar" @click="saveProfile">{{ uploadingAvatar ? '上传中…' : '保存' }}</button>
        </view>
      </view>
    </view>

    <!-- H5/dev 手机号输入弹层 -->
    <view v-if="phoneDialog" class="mask" @click.self="phoneDialog = false">
      <view class="dialog">
        <view class="dialog-title">绑定手机号</view>
        <input v-model="phoneInput" class="nick-input" type="number" placeholder="请输入 11 位手机号" maxlength="11" />
        <view class="dialog-actions">
          <button class="btn ghost" @click="phoneDialog = false">取消</button>
          <button class="btn primary" @click="bindByInput">绑定</button>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { customerApi, type CustomerProfile } from '@/api/customer'
import { silentLogin, getToken, clearToken } from '@/utils/auth'
import { uploadImage } from '@/utils/upload'

const logged = ref(false)
const profile = ref<CustomerProfile>()
const unread = ref(0)
const editDialog = ref(false)
const editNickname = ref('')
const editAvatar = ref('')
/** 已持久化到头像字段的 URL（仅提交该值；mock 降级时保持原值） */
const uploadedAvatar = ref('')
const uploadingAvatar = ref(false)
const phoneDialog = ref(false)
const phoneInput = ref('')

const displayName = computed(() =>
  profile.value?.nickname || `顾客 #${profile.value?.customerId ?? ''}`)

onShow(refresh)

async function refresh() {
  if (!getToken()) {
    logged.value = false
    profile.value = undefined
    unread.value = 0
    return
  }
  try {
    profile.value = await customerApi.me()
    logged.value = true
  } catch {
    logged.value = false
    return
  }
  try {
    const res = await customerApi.messageUnreadCount()
    unread.value = Number(res.count) || 0
  } catch {
    unread.value = 0
  }
}

async function login() {
  const ok = await silentLogin()
  if (!ok) {
    uni.showToast({ title: '登录失败，请确认后端已启动', icon: 'none' })
    return
  }
  await refresh()
}

function logout() {
  clearToken()
  logged.value = false
  profile.value = undefined
}

function openEdit() {
  editNickname.value = profile.value?.nickname || ''
  editAvatar.value = profile.value?.avatarUrl || ''
  uploadedAvatar.value = profile.value?.avatarUrl || ''
  editDialog.value = true
}

/** C-103 保存资料；昵称过内容安全检测（G-12），违规时请求层 toast 提示 */
async function saveProfile() {
  if (uploadingAvatar.value) {
    uni.showToast({ title: '头像上传中，请稍候', icon: 'none' })
    return
  }
  const nickname = editNickname.value.trim()
  if (!nickname) {
    uni.showToast({ title: '昵称不能为空', icon: 'none' })
    return
  }
  const data: { nickname: string; avatarUrl?: string } = { nickname }
  // 仅头像变更时提交；临时路径不会写入后端
  if (uploadedAvatar.value !== (profile.value?.avatarUrl || '')) {
    data.avatarUrl = uploadedAvatar.value
  }
  try {
    await customerApi.updateProfile(data)
    editDialog.value = false
    uni.showToast({ title: '已保存', icon: 'success' })
    await refresh()
  } catch { /* 违规/校验失败：请求层已提示，保留弹层供修改 */ }
}

/** 选中头像后先本地预览，再走 COS STS 直传得到持久 URL（T2.12） */
async function handleAvatarSelected(path: string) {
  if (!path) return
  editAvatar.value = path
  uploadingAvatar.value = true
  try {
    const res = await uploadImage(path)
    if (res.persisted) {
      editAvatar.value = res.url
      uploadedAvatar.value = res.url
    } else {
      // 演示环境未配置对象存储：仅本地预览，不把临时路径写入后端
      uni.showToast({ title: '演示环境未配置对象存储，头像不会保存', icon: 'none' })
    }
  } catch (e) {
    editAvatar.value = uploadedAvatar.value
    uni.showToast({ title: (e as Error).message || '头像上传失败', icon: 'none' })
  } finally {
    uploadingAvatar.value = false
  }
}

// #ifdef MP-WEIXIN
function onChooseAvatar(e: { detail: { avatarUrl: string } }) {
  handleAvatarSelected(e.detail.avatarUrl)
}

/** C-102 官方授权组件回调：拒绝后返回不报错（验收要点） */
async function onGetPhone(e: { detail: { code?: string; errMsg: string } }) {
  if (!e.detail.code) {
    uni.showToast({ title: '已取消授权，可继续浏览', icon: 'none' })
    return
  }
  await customerApi.bindPhone({ code: e.detail.code })
  uni.showToast({ title: '绑定成功', icon: 'success' })
  await refresh()
}
// #endif

/** H5/其他端：从相册选头像（dev 后端 mock 凭证时降级为本地预览） */
function chooseAvatarFromAlbum() {
  if (uploadingAvatar.value) return
  uni.chooseImage({
    count: 1,
    sizeType: ['compressed'],
    success: (res) => {
      const path = res.tempFilePaths?.[0]
      if (path) handleAvatarSelected(path)
    }
  })
}

/** H5/dev：直传手机号（后端 mock-enabled 才生效） */
async function bindByInput() {
  if (!/^1[3-9]\d{9}$/.test(phoneInput.value)) {
    uni.showToast({ title: '手机号格式不正确', icon: 'none' })
    return
  }
  await customerApi.bindPhone({ phone: phoneInput.value })
  phoneDialog.value = false
  uni.showToast({ title: '绑定成功', icon: 'success' })
  await refresh()
}

function goPrivacy() {
  uni.navigateTo({ url: '/pages/customer/privacy/index' })
}

function goPets() {
  if (!logged.value) {
    uni.showToast({ title: '请先登录', icon: 'none' })
    return
  }
  uni.navigateTo({ url: '/pages/customer/pet/index' })
}

/** C-701/C-702 统一订单中心 */
function goOrders() {
  if (!logged.value) {
    uni.showToast({ title: '请先登录', icon: 'none' })
    return
  }
  uni.navigateTo({ url: '/pages/customer/order/index' })
}

/** C-310 我的预约（取消/改期） */
function goAppointments() {
  if (!logged.value) {
    uni.showToast({ title: '请先登录', icon: 'none' })
    return
  }
  uni.navigateTo({ url: '/pages/customer/appointment/list' })
}

/** C-603/C-604 我的寄养与日报 */
function goBoardings() {
  if (!logged.value) {
    uni.showToast({ title: '请先登录', icon: 'none' })
    return
  }
  uni.navigateTo({ url: '/pages/customer/boarding/index' })
}

/** C-504 我的会员卡 */
function goCards() {
  if (!logged.value) {
    uni.showToast({ title: '请先登录', icon: 'none' })
    return
  }
  uni.navigateTo({ url: '/pages/customer/card/my' })
}

/** C-501 会员卡商城 */
function goCardMall() {
  uni.navigateTo({ url: '/pages/customer/card/index' })
}

/** C-706 消息中心 */
function goMessages() {
  if (!logged.value) {
    uni.showToast({ title: '请先登录', icon: 'none' })
    return
  }
  uni.navigateTo({ url: '/pages/customer/message/index' })
}

/** C-707 账号注销 */
function goDeactivate() {
  if (!logged.value) {
    uni.showToast({ title: '请先登录', icon: 'none' })
    return
  }
  uni.navigateTo({ url: '/pages/customer/deactivate/index' })
}
</script>

<style lang="scss" scoped>
.my-page { padding-bottom: 48rpx; }
.user-card {
  display: flex; align-items: center; padding: 32rpx; margin-bottom: 24rpx;
  border-radius: $pb-radius-card; box-shadow: $pb-shadow-card;
  background: linear-gradient(150deg, #ffe3ec 0%, #fff1e0 100%);
}
.avatar-wrap {
  width: 104rpx; height: 104rpx; border-radius: 50%; margin-right: 22rpx;
  background: #fff; border: 4rpx solid #fff;
  box-shadow: 0 6rpx 16rpx rgba(242, 94, 134, 0.18);
  display: flex; align-items: center; justify-content: center;
  overflow: hidden; flex-shrink: 0;
}
.avatar-img { width: 100%; height: 100%; }
.avatar { font-size: 56rpx; }
.avatar-img.small, .avatar.small { width: 96rpx; height: 96rpx; margin: 0; font-size: 56rpx; }
.user-info { flex: 1; min-width: 0; }
.name { font-size: 36rpx; font-weight: 700; color: $pb-text; }
.sub { font-size: 24rpx; color: #b08a72; margin-top: 8rpx; }
.edit-hint { font-size: 24rpx; color: $pb-primary-deep; }
.bind-card { margin-top: 20rpx; }
.bind-title { font-size: 30rpx; font-weight: 700; color: $pb-text; }
.bind-sub { font-size: 24rpx; color: $pb-text-sub; margin: 8rpx 0 20rpx; line-height: 1.5; }
.bind-btn {
  background: linear-gradient(135deg, $pb-primary 0%, $pb-primary-deep 100%);
  color: #fff; border-radius: $pb-radius-pill; font-size: 28rpx; font-weight: 600;
  line-height: 80rpx; border: none;
}
.bind-btn::after { border: none; }
.menu { margin-top: 20rpx; padding: 8rpx 28rpx; }
.menu-item {
  display: flex; align-items: center; padding: 28rpx 4rpx;
  font-size: 28rpx; color: $pb-text; border-bottom: 1rpx solid #fbf0e6;
}
.menu-item:last-child { border-bottom: none; }
.menu-emoji { width: 56rpx; font-size: 32rpx; }
.menu-arrow { margin-left: auto; font-size: 32rpx; color: #dcc8bd; }
.badge {
  margin-left: 16rpx; background: $pb-primary-deep; color: #fff; font-size: 20rpx;
  border-radius: $pb-radius-pill; padding: 2rpx 12rpx; line-height: 1.4;
}
.mask {
  position: fixed; inset: 0; z-index: 999; background: rgba(74, 59, 54, 0.45);
  display: flex; align-items: center; justify-content: center;
}
.dialog {
  width: 600rpx; background: #fff; border-radius: $pb-radius-card;
  padding: 40rpx 32rpx; box-shadow: $pb-shadow-card;
}
.dialog-title { font-size: 32rpx; font-weight: 700; color: $pb-text; text-align: center; margin-bottom: 28rpx; }
.avatar-choose {
  background: none; border: none; padding: 0; margin-bottom: 24rpx; line-height: normal;
  display: flex; flex-direction: column; align-items: center;
}
.avatar-choose::after { border: none; }
.avatar-tip { font-size: 22rpx; color: $pb-text-sub; margin-top: 8rpx; }
.nick-input {
  background: $pb-bg; border-radius: 20rpx; padding: 20rpx 24rpx;
  font-size: 28rpx; color: $pb-text;
}
.dialog-actions { display: flex; gap: 20rpx; margin-top: 32rpx; }
.btn { flex: 1; font-size: 28rpx; border-radius: $pb-radius-pill; line-height: 80rpx; padding: 0; border: none; }
.btn::after { border: none; }
.btn.ghost { background: #f6ece4; color: $pb-text-sub; }
.btn.primary {
  background: linear-gradient(135deg, $pb-primary 0%, $pb-primary-deep 100%);
  color: #fff; font-weight: 600;
}
</style>