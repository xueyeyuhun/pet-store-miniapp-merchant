<template>
  <view class="pb-page edit-page">
    <view class="pb-card form">
      <view class="field">
        <view class="label">名字 *</view>
        <input v-model="form.name" class="input" placeholder="宠物名字（必填）" maxlength="32" />
      </view>

      <view class="field">
        <view class="label">物种 *</view>
        <view class="seg">
          <view v-for="s in speciesOptions" :key="s.value" class="seg-item"
            :class="{ active: form.species === s.value }" hover-class="pb-press" @click="form.species = s.value">
            {{ s.label }}
          </view>
        </view>
      </view>

      <view class="field">
        <view class="label">品种 *</view>
        <input v-model="form.breed" class="input" placeholder="如：柯基 / 英短" maxlength="64" />
      </view>

      <view class="field">
        <view class="label">性别 *</view>
        <view class="seg">
          <view class="seg-item" :class="{ active: form.gender === 'MALE' }" hover-class="pb-press" @click="form.gender = 'MALE'">弟弟 ♂</view>
          <view class="seg-item" :class="{ active: form.gender === 'FEMALE' }" hover-class="pb-press" @click="form.gender = 'FEMALE'">妹妹 ♀</view>
        </view>
      </view>

      <view class="field">
        <view class="label">体重（kg）*</view>
        <input v-model="weightText" class="input" type="digit" placeholder="如 8.5" />
      </view>

      <view class="field">
        <view class="label">体型</view>
        <picker :range="sizeOptions" :index="sizeIndex" @change="onSizeChange">
          <view class="picker-value">{{ sizeOptions[sizeIndex] }} ›</view>
        </picker>
        <view class="hint">按体重建议：{{ suggested }}（{{ form.species === 'CAT' ? '猫默认 S' : '狗 <5kg=S，5~15=M，15~30=L，>30=XL' }}，可手动修正）</view>
      </view>

      <view class="field">
        <view class="label">生日（选填）</view>
        <picker mode="date" :value="form.birthday || ''" @change="onBirthdayChange">
          <view class="picker-value">{{ form.birthday || '请选择' }} ›</view>
        </picker>
      </view>

      <view class="field row">
        <view class="label">是否绝育</view>
        <switch :checked="form.neutered === true" color="#FF7D9C" @change="onNeuteredChange" />
      </view>

      <view class="field">
        <view class="label">性格备注（选填）</view>
        <textarea v-model="form.temperamentNote" class="textarea" placeholder="如：怕吹风机，技师会看到提示（C-405）" maxlength="255" />
      </view>
    </view>

    <wd-button type="primary" block :loading="saving" @click="save">{{ isEdit ? '保存修改' : '创建档案' }}</wd-button>
  </view>
</template>

<script setup lang="ts">
/** T2.8 宠物建档/编辑（C-401/C-402）：体型按体重实时建议，可手动修正 */
import { ref, computed, reactive } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { petApi, suggestSize, type PetForm, type SizeType, type Species } from '@/api/pet'

const petId = ref<string>()
const isEdit = computed(() => !!petId.value)
const saving = ref(false)
const weightText = ref('')
/** auto=跟随建议（提交不传 sizeType，由后端按体重定）；具体值=手动修正 */
const sizeMode = ref<'auto' | SizeType>('auto')

const form = reactive<PetForm>({
  name: '', species: 'DOG', breed: '', gender: 'MALE', neutered: false, temperamentNote: ''
})

const speciesOptions = [
  { value: 'DOG' as Species, label: '狗狗 🐶' },
  { value: 'CAT' as Species, label: '猫咪 🐱' },
  { value: 'OTHER' as Species, label: '其他 🐾' }
]
const sizeOptions = ['跟随建议', 'S', 'M', 'L', 'XL']
const sizeIndex = computed(() => (sizeMode.value === 'auto' ? 0 : sizeOptions.indexOf(sizeMode.value)))
const suggested = computed(() => suggestSize(form.species!, Number(weightText.value) || undefined))

onLoad(async (query) => {
  const id = query?.id
  if (id) {
    petId.value = id
    try {
      const pet = await petApi.detail(id)
      Object.assign(form, {
        name: pet.name, species: pet.species, breed: pet.breed, gender: pet.gender,
        birthday: pet.birthday, neutered: pet.neutered === true, temperamentNote: pet.temperamentNote || ''
      })
      weightText.value = String(pet.weight)
    } catch {
      // 请求层已提示（不存在/已删除），稍后返回上一页
      setTimeout(() => uni.navigateBack(), 800)
      return
    }
    uni.setNavigationBarTitle({ title: '编辑宠物' })
  } else {
    uni.setNavigationBarTitle({ title: '新建宠物档案' })
  }
})

function onSizeChange(e: { detail: { value: number } }) {
  const idx = Number(e.detail.value)
  sizeMode.value = idx === 0 ? 'auto' : (sizeOptions[idx] as SizeType)
}

function onBirthdayChange(e: { detail: { value: string } }) {
  form.birthday = e.detail.value
}

function onNeuteredChange(e: Event) {
  // uni-app switch 事件类型声明为原生 Event，实际携带 detail.value
  form.neutered = (e as unknown as { detail: { value: boolean } }).detail.value
}

async function save() {
  const weight = Number(weightText.value)
  if (!form.name?.trim() || !form.breed?.trim() || !weight) {
    uni.showToast({ title: '名字/品种/体重为必填项', icon: 'none' })
    return
  }
  const data: PetForm = { ...form, weight }
  if (sizeMode.value !== 'auto') data.sizeType = sizeMode.value
  if (!data.birthday) delete data.birthday
  saving.value = true
  try {
    if (isEdit.value) {
      await petApi.update(petId.value!, data)
    } else {
      await petApi.create(data)
    }
    uni.showToast({ title: '已保存', icon: 'success' })
    setTimeout(() => uni.navigateBack(), 500)
  } catch { /* 校验/内容安全失败：请求层已 toast */ } finally {
    saving.value = false
  }
}
</script>

<style lang="scss" scoped>
.edit-page { padding-bottom: 48rpx; }
.form { padding: 8rpx 28rpx; margin-bottom: 28rpx; }
.field { padding: 24rpx 0; border-bottom: 1rpx solid #fbf0e6; }
.field:last-child { border-bottom: none; }
.field.row { display: flex; align-items: center; justify-content: space-between; }
.label { font-size: 26rpx; color: $pb-text-sub; margin-bottom: 12rpx; }
.field.row .label { margin-bottom: 0; }
.input {
  background: $pb-bg; border-radius: 20rpx; padding: 18rpx 20rpx;
  font-size: 28rpx; color: $pb-text;
}
.textarea {
  background: $pb-bg; border-radius: 20rpx; padding: 18rpx 20rpx;
  font-size: 28rpx; width: auto; height: 140rpx; color: $pb-text;
}
.seg { display: flex; gap: 16rpx; }
.seg-item {
  flex: 1; text-align: center; padding: 16rpx 0; border-radius: 20rpx;
  background: $pb-bg; font-size: 26rpx; color: $pb-text-sub;
}
.seg-item.active { background: $pb-pink-light; color: $pb-primary-deep; font-weight: 600; }
.picker-value { font-size: 28rpx; padding: 8rpx 0; color: $pb-text; }
.hint { font-size: 22rpx; color: $pb-text-sub; margin-top: 8rpx; line-height: 1.5; }
</style>