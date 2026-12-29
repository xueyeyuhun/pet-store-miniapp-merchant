<template>
  <view class="pb-page privacy-page">
    <view class="doc-title">🐾 PetBell 隐私保护指引</view>
    <view class="updated">更新日期：2026-12-16 · 生效日期：2026-12-16</view>

    <view class="pb-card section">
      <view class="h">一、我们收集的信息</view>
      <view class="p">1. 微信登录标识（openid）：用于创建和识别您的会员档案（C-101 静默登录）。</view>
      <view class="p">2. 手机号：仅在您主动授权后收集（C-102），用于预约联络、到店核销与会员服务；加密存储（G-8）。</view>
      <view class="p">3. 昵称与头像：您授权或手动填写的资料（C-103），可随时在「我的」页修改。</view>
      <view class="p">4. 宠物档案：品种、体型、疫苗记录、照片等，仅用于提供洗护/寄养服务与安全评估。</view>
      <view class="p">5. 订单与消费记录：预约、购卡、支付记录，依法留存用于交易凭证与售后。</view>
    </view>

    <view class="pb-card section">
      <view class="h">二、信息的使用与保护</view>
      <view class="p">1. 您的信息仅用于本门店向您提供服务，不会向任何第三方出售。</view>
      <view class="p">2. 手机号采用加密存储，门店员工按角色权限查看（技师仅见脱敏号码）。</view>
      <view class="p">3. 宠物照片等上传内容经内容安全检测后存储于对象存储，仅服务人员与您可见。</view>
    </view>

    <view class="pb-card section">
      <view class="h">三、您的权利</view>
      <view class="p">1. 查询与修改：「我的」页可随时查看、修改个人资料。</view>
      <view class="p">2. 注销账号：「我的-账号注销」可申请注销，7 天冷静期后个人信息将匿名化处理（C-707）。</view>
      <view class="p">3. 撤回授权：您可在微信设置中撤回手机号等授权；撤回不影响此前基于授权已提供的服务。</view>
    </view>

    <view class="pb-card section">
      <view class="h">四、未成年人保护</view>
      <view class="p">本服务面向成年人。如您为未成年人，请在监护人陪同下使用并同意本指引。</view>
    </view>

    <view class="pb-card section">
      <view class="h">五、联系我们</view>
      <view class="p">如对本指引或个人信息保护有疑问，可通过门店电话或「我的」页联系方式与我们沟通。</view>
    </view>

    <button v-if="!agreed" class="agree-btn" @click="agree">我已阅读并同意</button>
    <view v-else class="agreed-tip">您已同意本指引（可在「我的-关于」随时查看）</view>
  </view>
</template>

<script setup lang="ts">
/** C-104 协议全文页：「我的-关于」随时查看；未同意时可在此页直接同意 */
import { ref, onMounted } from 'vue'
import { customerApi } from '@/api/customer'
import { getToken } from '@/utils/auth'
import { hasAgreedPrivacy, markPrivacyAgreed } from '@/utils/privacy'

const agreed = ref(true)

onMounted(() => {
  agreed.value = hasAgreedPrivacy()
})

async function agree() {
  markPrivacyAgreed()
  agreed.value = true
  if (getToken()) {
    try {
      await customerApi.agreePrivacy()
    } catch {
      // 留痕失败不阻塞
    }
  }
  uni.showToast({ title: '已同意', icon: 'success' })
  setTimeout(() => uni.navigateBack({ fail: () => uni.switchTab({ url: '/pages/customer/home/index' }) }), 600)
}
</script>

<style lang="scss" scoped>
.privacy-page { padding-top: 32rpx; padding-bottom: 48rpx; }
.doc-title { font-size: 36rpx; font-weight: 700; text-align: center; color: $pb-text; }
.updated { font-size: 22rpx; color: $pb-text-sub; text-align: center; margin: 12rpx 0 32rpx; }
.section { margin-bottom: 20rpx; }
.h { font-size: 30rpx; font-weight: 700; color: $pb-text; margin-bottom: 12rpx; }
.p { font-size: 26rpx; color: $pb-text-sub; line-height: 1.7; margin-bottom: 8rpx; }
.agree-btn {
  margin-top: 32rpx; background: linear-gradient(135deg, $pb-primary 0%, $pb-primary-deep 100%);
  color: #fff; border-radius: $pb-radius-pill; font-size: 30rpx; font-weight: 600;
  line-height: 88rpx; border: none;
}
.agree-btn::after { border: none; }
.agreed-tip { margin-top: 32rpx; text-align: center; font-size: 24rpx; color: $pb-text-sub; }
</style>