<template>
  <view class="page">
    <view class="summary-card">
      <view class="summary-left">
        <view class="summary-title">待办中心</view>
        <view class="summary-sub">共 {{ totalCount }} 条，未读 {{ unreadCount }} 条</view>
      </view>
      <view class="summary-actions">
        <wd-badge :model-value="unreadCount" :max="99" type="danger" v-if="unreadCount > 0">
          <view class="unread-tag">未读 {{ unreadCount }}</view>
        </wd-badge>
        <wd-button size="small" type="primary" plain :disabled="unreadCount <= 0" @click="readAll">
          全部已读
        </wd-button>
      </view>
    </view>

    <scroll-view scroll-x class="tabs">
      <view class="tab-list">
        <view class="tab" :class="{ active: activeCategory === 'ALL' }" @click="activeCategory = 'ALL'">
          全部 {{ totalCount }}
        </view>
        <view
          v-for="cat in categories"
          :key="cat.key"
          class="tab"
          :class="{ active: activeCategory === cat.key }"
          @click="activeCategory = cat.key"
        >
          {{ cat.label }} {{ counts[cat.key] || 0 }}
        </view>
      </view>
    </scroll-view>

    <view v-if="loading && items.length === 0" class="empty">加载中…</view>
    <view v-else-if="filteredItems.length === 0" class="empty">暂无待办</view>
    <view v-else>
      <view v-for="item in filteredItems" :key="item.todoKey" class="todo-item" :class="{ unread: !item.read }">
        <view class="todo-head">
          <view class="todo-title-wrap">
            <text v-if="!item.read" class="dot" />
            <text class="todo-title">{{ item.title }}</text>
          </view>
          <text class="todo-time">{{ item.bizTime || '' }}</text>
        </view>
        <view class="todo-content">{{ item.content }}</view>
        <view class="todo-foot">
          <text class="todo-cat">{{ item.categoryLabel }}</text>
          <text v-if="item.staffName" class="todo-staff">技师：{{ item.staffName }}</text>
          <view class="todo-actions">
            <wd-button v-if="!item.read" size="mini" type="primary" plain @click="markRead(item)">
              标记已读
            </wd-button>
            <text v-else class="read-tag">已读</text>
          </view>
        </view>
      </view>
    </view>
    <view class="tip">每 30 秒自动刷新；处理后待办自动归档；技师仅显示本人相关待办</view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onUnmounted } from 'vue'
import { onShow, onHide } from '@dcloudio/uni-app'
import { merchantApi, type TodoItem } from '@/api/merchant'

const categories = [
  { key: 'NEW_APPOINTMENT', label: '新预约' },
  { key: 'PENDING_REDEEM', label: '待核销' },
  { key: 'REFUND_REQUEST', label: '待退款/改单' },
  { key: 'NO_SHOW_WARNING', label: '爽约预警' },
  { key: 'BOARDING_TODAY', label: '寄养任务' }
]

const loading = ref(false)
const activeCategory = ref('ALL')
const items = ref<TodoItem[]>([])
const counts = ref<Record<string, number>>({})
const totalCount = ref(0)
const unreadCount = ref(0)
let timer: ReturnType<typeof setInterval> | null = null

const filteredItems = computed(() => {
  if (activeCategory.value === 'ALL') return items.value
  return items.value.filter(item => item.category === activeCategory.value)
})

async function load() {
  loading.value = true
  try {
    const summary = await merchantApi.todoSummary()
    items.value = summary?.items || []
    counts.value = summary?.counts || {}
    totalCount.value = summary?.totalCount || 0
    unreadCount.value = summary?.unreadCount || 0
  } catch {
    // 请求层已提示
  } finally {
    loading.value = false
  }
}

async function markRead(item: TodoItem) {
  try {
    await merchantApi.todoRead(item.todoKey)
    await load()
  } catch {
    // 请求层已提示
  }
}

async function readAll() {
  try {
    await merchantApi.todoReadAll()
    uni.showToast({ title: '已全部标记为已读', icon: 'none' })
    await load()
  } catch {
    // 请求层已提示
  }
}

function startPolling() {
  load()
  if (timer) clearInterval(timer)
  timer = setInterval(load, 30 * 1000)
}

function stopPolling() {
  if (timer) {
    clearInterval(timer)
    timer = null
  }
}

onShow(() => startPolling())
onHide(() => stopPolling())
onUnmounted(() => stopPolling())
</script>

<style scoped>
.page { padding: 24rpx; }
.summary-card {
  display: flex; justify-content: space-between; align-items: center;
  background: #fff; border-radius: 16rpx; padding: 24rpx; margin-bottom: 20rpx;
}
.summary-title { font-size: 32rpx; font-weight: 600; color: #333; }
.summary-sub { font-size: 22rpx; color: #999; margin-top: 8rpx; }
.summary-actions { display: flex; align-items: center; gap: 12rpx; }
.unread-tag {
  font-size: 22rpx; color: #f56c6c; border: 1rpx solid #f56c6c;
  border-radius: 24rpx; padding: 4rpx 14rpx; margin-right: 12rpx;
}
.tabs { white-space: nowrap; margin-bottom: 16rpx; }
.tab-list { display: flex; }
.tab {
  flex-shrink: 0; font-size: 24rpx; color: #666; background: #fff;
  border-radius: 28rpx; padding: 10rpx 22rpx; margin-right: 12rpx;
}
.tab.active { color: #fff; background: #ff7d9c; font-weight: 600; }
.empty { text-align: center; color: #999; font-size: 26rpx; padding: 80rpx 0; }
.todo-item {
  background: #fff; border-radius: 16rpx; padding: 24rpx; margin-bottom: 16rpx;
  border-left: 8rpx solid transparent;
}
.todo-item.unread { border-left-color: #f56c6c; }
.todo-head { display: flex; justify-content: space-between; align-items: center; }
.todo-title-wrap { display: flex; align-items: center; }
.dot { width: 14rpx; height: 14rpx; border-radius: 50%; background: #f56c6c; margin-right: 10rpx; }
.todo-title { font-size: 28rpx; font-weight: 600; color: #333; }
.todo-time { font-size: 20rpx; color: #999; }
.todo-content { font-size: 24rpx; color: #555; margin: 12rpx 0; line-height: 1.5; }
.todo-foot { display: flex; align-items: center; justify-content: space-between; }
.todo-cat { font-size: 22rpx; color: #ff7d9c; background: #fff0f5; border-radius: 8rpx; padding: 4rpx 12rpx; }
.todo-staff { font-size: 22rpx; color: #999; flex: 1; margin-left: 16rpx; }
.read-tag { font-size: 22rpx; color: #bbb; }
.tip { margin-top: 24rpx; font-size: 22rpx; color: #999; text-align: center; line-height: 1.6; }
</style>
