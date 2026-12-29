<template>
  <view v-if="visible" class="mask">
    <view class="dialog">
      <view class="title">隐私保护指引</view>
      <scroll-view scroll-y class="body">
        <view class="para">
          欢迎使用 PetBell 宠物生活馆小程序。在您使用我们的服务前，请阅读并同意《隐私保护指引》。
        </view>
        <view class="para">· 我们将通过微信登录获取您的公开标识，用于创建会员档案；</view>
        <view class="para">· 预约/购卡前需授权手机号，仅用于服务联络与到店核销；</view>
        <view class="para">· 宠物档案、照片等信息仅用于提供服务，加密存储、不向第三方出售；</view>
        <view class="para">· 您可随时在「我的」页修改资料、申请注销账号。</view>
        <view class="link" @click="viewFull">查看完整《隐私保护指引》 ›</view>
      </scroll-view>
      <view class="actions">
        <button class="btn ghost" @click="refuse">暂不同意</button>
        <button class="btn primary" @click="agree">同意并继续</button>
      </view>
      <view class="note">不同意仅可浏览，无法使用预约/购卡等服务</view>
    </view>
  </view>
</template>

<script setup lang="ts">
/**
 * C-104 首启隐私弹窗：本地未同意时展示；同意后留痕服务端（登录态下）。
 * 拒绝后关闭进入仅浏览模式，预约入口由 ensurePrivacyAgreed 再次引导。
 */
import { ref, onMounted } from 'vue'
import { customerApi } from '@/api/customer'
import { getToken } from '@/utils/auth'
import { hasAgreedPrivacy, markPrivacyAgreed } from '@/utils/privacy'

const visible = ref(false)

onMounted(() => {
  visible.value = !hasAgreedPrivacy()
})

async function agree() {
  markPrivacyAgreed()
  visible.value = false
  if (getToken()) {
    try {
      await customerApi.agreePrivacy()
    } catch {
      // 留痕失败不阻塞使用；下次登录/同意时补偿
    }
  }
}

function refuse() {
  visible.value = false
  uni.showToast({ title: '您可先浏览，使用服务前需同意协议', icon: 'none' })
}

function viewFull() {
  uni.navigateTo({ url: '/pages/customer/privacy/index' })
}
</script>

<style lang="scss" scoped>
.mask {
  position: fixed; inset: 0; z-index: 999;
  background: rgba(74, 59, 54, 0.45);
  display: flex; align-items: center; justify-content: center;
}
.dialog {
  width: 600rpx; background: #fff; border-radius: $pb-radius-card;
  padding: 40rpx 32rpx 24rpx; box-shadow: $pb-shadow-card;
}
.title { font-size: 34rpx; font-weight: 700; color: $pb-text; text-align: center; margin-bottom: 24rpx; }
.body { max-height: 480rpx; }
.para { font-size: 26rpx; color: $pb-text-sub; line-height: 1.7; margin-bottom: 12rpx; }
.link { font-size: 26rpx; color: $pb-primary-deep; font-weight: 600; margin: 16rpx 0; }
.actions { display: flex; gap: 20rpx; margin-top: 24rpx; }
.btn {
  flex: 1; font-size: 28rpx; border-radius: $pb-radius-pill; line-height: 80rpx;
  padding: 0; border: none;
}
.btn::after { border: none; }
.btn.ghost { background: #f6ece4; color: $pb-text-sub; }
.btn.primary {
  background: linear-gradient(135deg, $pb-primary 0%, $pb-primary-deep 100%);
  color: #fff; font-weight: 600;
}
.note { font-size: 22rpx; color: $pb-text-sub; text-align: center; margin-top: 16rpx; }
</style>