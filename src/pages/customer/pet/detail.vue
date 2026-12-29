<template>
  <view class="pb-page pet-detail-page">
    <view v-if="pet" class="pb-card">
      <view class="head">
        <view class="emoji">{{ pet.species === 'DOG' ? '🐶' : pet.species === 'CAT' ? '🐱' : '🐾' }}</view>
        <view class="title">
          <view class="name">{{ pet.name }}</view>
          <view class="meta">{{ pet.breed }} · {{ pet.gender === 'MALE' ? '弟弟 ♂' : '妹妹 ♀' }}</view>
        </view>
      </view>
      <view class="rows">
        <view class="row"><text class="k">体重 / 体型</text><text>{{ pet.weight }}kg / {{ pet.sizeType }}</text></view>
        <view class="row"><text class="k">生日</text><text>{{ pet.birthday || '未填写' }}</text></view>
        <view class="row"><text class="k">是否绝育</text><text>{{ pet.neutered == null ? '未填写' : pet.neutered ? '已绝育' : '未绝育' }}</text></view>
        <view class="row"><text class="k">性格备注</text><text>{{ pet.temperamentNote || '无' }}</text></view>
      </view>
      <view class="ops">
        <wd-button size="small" type="primary" plain @click="goEdit">编辑</wd-button>
        <wd-button size="small" type="error" plain @click="removePet">删除</wd-button>
      </view>
    </view>

    <view class="pb-section-title">💉 疫苗驱虫记录<text class="pb-section-sub">按到期日排序</text></view>
    <view v-if="records.length === 0" class="pb-empty">暂无记录</view>
    <view v-for="r in records" :key="r.id" class="pb-card record">
      <view class="record-head">
        <text class="rtype" :class="r.recordType">{{ typeLabel(r.recordType) }}</text>
        <text class="rdate">{{ r.recordDate }}</text>
        <text v-if="r.recorderSide === 'MERCHANT'" class="by-merchant">商家代录</text>
        <view class="rdel" hover-class="pb-press" @click.stop="removeRecord(r.id)">删除</view>
      </view>
      <view class="record-body">
        <view v-if="r.productName">药品：{{ r.productName }}</view>
        <view v-if="r.nextDueDate" class="due">下次到期：{{ r.nextDueDate }}</view>
        <view v-if="r.photoUrls?.length" class="photos">
          <image v-for="(url, i) in r.photoUrls" :key="i" class="photo" :src="url" mode="aspectFill"
            @click="previewPhoto(r.photoUrls!, i)" />
        </view>
      </view>
    </view>

    <view class="add-btn">
      <wd-button type="primary" plain block @click="openRecordDialog">+ 添加疫苗/驱虫记录</wd-button>
    </view>

    <!-- 添加记录弹层（照片 COS STS 直传 + 内容安全检测，T2.12） -->
    <view v-if="recordDialog" class="mask" @click.self="recordDialog = false">
      <view class="dialog">
        <view class="dialog-title">添加健康记录</view>
        <view class="seg">
          <view v-for="t in recordTypes" :key="t.value" class="seg-item"
            :class="{ active: recordForm.recordType === t.value }" hover-class="pb-press" @click="recordForm.recordType = t.value">
            {{ t.label }}
          </view>
        </view>
        <picker mode="date" :value="recordForm.recordDate" @change="onRecordDateChange">
          <view class="picker-value">记录日期：{{ recordForm.recordDate || '请选择（必填）' }} ›</view>
        </picker>
        <input v-model="recordForm.productName" class="input" placeholder="药品名（选填）" maxlength="128" />
        <picker mode="date" :value="recordForm.nextDueDate || ''" @change="onDueDateChange">
          <view class="picker-value">下次到期：{{ recordForm.nextDueDate || '选填' }} ›</view>
        </picker>
        <view class="photo-picker">
          <view v-for="(p, i) in photoItems" :key="p.preview + i" class="photo-item">
            <image class="photo" :src="p.preview" mode="aspectFill" @click="previewRecordPhoto(i)" />
            <view class="photo-del" hover-class="pb-press" @click="removePhoto(i)">×</view>
          </view>
          <view v-if="photoItems.length < 3" class="photo-add" hover-class="pb-press" @click="chooseRecordPhotos">
            {{ uploadingPhotos ? '上传中…' : '+ 添加照片' }}
          </view>
        </view>
        <view class="photo-hint">照片最多 3 张，将上传至对象存储并送内容安全检测</view>
        <view class="dialog-actions">
          <button class="btn ghost" @click="recordDialog = false">取消</button>
          <button class="btn primary" :disabled="uploadingPhotos" @click="saveRecord">{{ uploadingPhotos ? '上传中…' : '保存' }}</button>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
/** T2.8 宠物详情（C-402 软删闭环 / C-403 疫苗驱虫记录，商家代录可见） */
import { ref, reactive } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { petApi, type Pet, type HealthRecord, type HealthRecordForm } from '@/api/pet'
import { uploadImage } from '@/utils/upload'

interface PhotoItem {
  /** 展示用：上传成功后为 COS 持久 URL，mock 降级时为本地临时路径 */
  preview: string
  /** 持久化 URL；mock 降级时为空，不提交后端 */
  url?: string
}

const petId = ref<string>()
const pet = ref<Pet>()
const records = ref<HealthRecord[]>([])
const recordDialog = ref(false)
const photoItems = ref<PhotoItem[]>([])
const uploadingPhotos = ref(false)
const recordForm = reactive<HealthRecordForm>({ recordType: 'VACCINE', recordDate: '', productName: '', nextDueDate: '' })

const recordTypes = [
  { value: 'VACCINE' as const, label: '疫苗' },
  { value: 'INTERNAL' as const, label: '内驱' },
  { value: 'EXTERNAL' as const, label: '外驱' }
]

onLoad((query) => {
  petId.value = query?.id
})

onShow(async () => {
  if (!petId.value) return
  try {
    pet.value = await petApi.detail(petId.value)
    records.value = await petApi.healthRecords(petId.value)
  } catch {
    // 已删除等场景：返回列表
    uni.navigateBack()
  }
})

function typeLabel(t: HealthRecord['recordType']) {
  return t === 'VACCINE' ? '疫苗' : t === 'INTERNAL' ? '内驱' : '外驱'
}

function onRecordDateChange(e: { detail: { value: string } }) {
  recordForm.recordDate = e.detail.value
}

function onDueDateChange(e: { detail: { value: string } }) {
  recordForm.nextDueDate = e.detail.value
}

function goEdit() {
  uni.navigateTo({ url: `/pages/customer/pet/edit?id=${petId.value}` })
}

/** C-402 软删；有未完成预约时后端拒绝并 toast 原因 */
function removePet() {
  uni.showModal({
    title: '删除宠物档案',
    content: `确定删除「${pet.value?.name}」吗？历史订单仍保留宠物快照信息。`,
    success: async (r) => {
      if (!r.confirm) return
      try {
        await petApi.remove(petId.value!)
        uni.showToast({ title: '已删除', icon: 'success' })
        setTimeout(() => uni.navigateBack(), 500)
      } catch { /* 有未完成预约等：请求层已 toast 原因 */ }
    }
  })
}

/** 本地时区今日日期 yyyy-MM-dd（避免 toISOString 为 UTC 日期，G-5） */
function todayLocal(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function openRecordDialog() {
  recordForm.recordType = 'VACCINE'
  recordForm.recordDate = todayLocal()
  recordForm.productName = ''
  recordForm.nextDueDate = ''
  photoItems.value = []
  recordDialog.value = true
}

/** 选图后逐张上传 COS（≤3 张）；mock 降级仅保留本地预览，不提交后端 */
function chooseRecordPhotos() {
  if (uploadingPhotos.value) return
  const remain = 3 - photoItems.value.length
  if (remain <= 0) {
    uni.showToast({ title: '照片最多 3 张', icon: 'none' })
    return
  }
  uni.chooseImage({
    count: remain,
    sizeType: ['compressed'],
    success: async (res) => {
      const paths = res.tempFilePaths || []
      if (!paths.length) return
      uploadingPhotos.value = true
      try {
        for (const path of paths) {
          if (photoItems.value.length >= 3) break
          const r = await uploadImage(path)
          photoItems.value.push({ preview: r.url, url: r.persisted ? r.url : undefined })
          if (!r.persisted) {
            uni.showToast({ title: '演示环境未配置对象存储，照片不会保存', icon: 'none' })
            break
          }
        }
      } catch (e) {
        uni.showToast({ title: (e as Error).message || '照片上传失败', icon: 'none' })
      } finally {
        uploadingPhotos.value = false
      }
    }
  })
}

function removePhoto(index: number) {
  photoItems.value.splice(index, 1)
}

function previewRecordPhoto(index: number) {
  const urls = photoItems.value.map((p) => p.preview)
  uni.previewImage({ urls, current: index })
}

async function saveRecord() {
  if (uploadingPhotos.value) {
    uni.showToast({ title: '照片上传中，请稍候', icon: 'none' })
    return
  }
  if (!recordForm.recordDate) {
    uni.showToast({ title: '请选择记录日期', icon: 'none' })
    return
  }
  const photos = photoItems.value
    .map((p) => p.url)
    .filter((u): u is string => !!u)
  if (photos.length > 3) {
    uni.showToast({ title: '照片最多 3 张', icon: 'none' })
    return
  }
  const data: HealthRecordForm = { recordType: recordForm.recordType, recordDate: recordForm.recordDate }
  if (recordForm.productName) data.productName = recordForm.productName
  if (recordForm.nextDueDate) data.nextDueDate = recordForm.nextDueDate
  if (photos.length) data.photoUrls = photos
  try {
    await petApi.addHealthRecord(petId.value!, data)
    recordDialog.value = false
    records.value = await petApi.healthRecords(petId.value!)
    uni.showToast({ title: '已添加', icon: 'success' })
  } catch { /* 校验/内容安全失败：请求层已 toast，保留弹层供修改 */ }
}

function removeRecord(recordId: string) {
  uni.showModal({
    title: '删除记录',
    content: '确定删除该条健康记录吗？',
    success: async (r) => {
      if (!r.confirm) return
      try {
        await petApi.removeHealthRecord(recordId)
        records.value = await petApi.healthRecords(petId.value!)
      } catch { /* 请求层已 toast */ }
    }
  })
}

function previewPhoto(urls: string[], current: number) {
  uni.previewImage({ urls, current })
}
</script>

<style lang="scss" scoped>
.pet-detail-page { padding-bottom: 48rpx; }
.head { display: flex; align-items: center; margin-bottom: 20rpx; }
.emoji {
  width: 96rpx; height: 96rpx; border-radius: 50%; margin-right: 22rpx;
  background: $pb-pink-light; font-size: 56rpx; flex-shrink: 0;
  display: flex; align-items: center; justify-content: center;
}
.name { font-size: 34rpx; font-weight: 700; color: $pb-text; }
.meta { font-size: 24rpx; color: $pb-text-sub; margin-top: 8rpx; }
.rows { border-top: 1rpx solid #fbf0e6; }
.row {
  display: flex; justify-content: space-between; font-size: 26rpx; color: $pb-text;
  padding: 16rpx 0; border-bottom: 1rpx solid #fbf0e6;
}
.row .k { color: $pb-text-sub; }
.ops { display: flex; gap: 20rpx; margin-top: 20rpx; }
.record { padding: 20rpx 24rpx; margin-bottom: 16rpx; }
.record-head { display: flex; align-items: center; gap: 16rpx; }
.rtype {
  font-size: 22rpx; padding: 4rpx 16rpx; border-radius: $pb-radius-pill;
  background: $pb-pink-light; color: $pb-primary-deep;
}
.rtype.INTERNAL { background: $pb-mint-light; color: #2e9e77; }
.rtype.EXTERNAL { background: $pb-cheese-light; color: #a4762a; }
.rdate { font-size: 24rpx; color: $pb-text-sub; }
.by-merchant {
  font-size: 20rpx; color: #a4762a; background: $pb-cheese-light;
  padding: 2rpx 14rpx; border-radius: $pb-radius-pill;
}
.rdel {
  margin: -16rpx -16rpx -16rpx auto; padding: 16rpx 16rpx 16rpx 24rpx;
  font-size: 24rpx; line-height: 40rpx; color: #d9534f;
}
.record-body { font-size: 26rpx; color: $pb-text; margin-top: 12rpx; line-height: 1.7; }
.due { color: #a4762a; }
.photos { display: flex; gap: 12rpx; margin-top: 12rpx; }
.photo { width: 120rpx; height: 120rpx; border-radius: 16rpx; background: $pb-bg; }
.photo-picker { display: flex; flex-wrap: wrap; gap: 12rpx; margin-top: 12rpx; }
.photo-item { position: relative; }
.photo-item .photo { width: 128rpx; height: 128rpx; }
.photo-del {
  position: absolute; top: -8rpx; right: -8rpx; width: 36rpx; height: 36rpx; line-height: 32rpx;
  text-align: center; border-radius: 50%; background: rgba(74, 59, 54, 0.7); color: #fff; font-size: 26rpx;
}
.photo-add {
  width: 128rpx; height: 128rpx; border-radius: 16rpx; border: 2rpx dashed #e8d5c8;
  display: flex; align-items: center; justify-content: center; text-align: center;
  font-size: 22rpx; color: $pb-text-sub; background: $pb-bg; padding: 8rpx;
}
.photo-hint { font-size: 22rpx; color: $pb-text-sub; line-height: 1.5; }
.add-btn { margin-top: 28rpx; }
.mask {
  position: fixed; inset: 0; z-index: 999; background: rgba(74, 59, 54, 0.45);
  display: flex; align-items: center; justify-content: center;
}
.dialog {
  width: 620rpx; background: #fff; border-radius: $pb-radius-card;
  padding: 40rpx 32rpx; box-shadow: $pb-shadow-card;
}
.dialog-title { font-size: 32rpx; font-weight: 700; color: $pb-text; text-align: center; margin-bottom: 28rpx; }
.seg { display: flex; gap: 16rpx; margin-bottom: 20rpx; }
.seg-item {
  flex: 1; text-align: center; padding: 14rpx 0; border-radius: 20rpx;
  background: $pb-bg; font-size: 26rpx; color: $pb-text-sub;
}
.seg-item.active { background: $pb-pink-light; color: $pb-primary-deep; font-weight: 600; }
.picker-value { font-size: 26rpx; padding: 16rpx 0; color: $pb-text; }
.input {
  background: $pb-bg; border-radius: 20rpx; padding: 16rpx 20rpx;
  font-size: 26rpx; margin: 8rpx 0; color: $pb-text;
}
.dialog-actions { display: flex; gap: 20rpx; margin-top: 28rpx; }
.btn { flex: 1; font-size: 28rpx; border-radius: $pb-radius-pill; line-height: 80rpx; padding: 0; border: none; }
.btn::after { border: none; }
.btn.ghost { background: #f6ece4; color: $pb-text-sub; }
.btn.primary {
  background: linear-gradient(135deg, $pb-primary 0%, $pb-primary-deep 100%);
  color: #fff; font-weight: 600;
}
</style>