<script setup lang="ts">
import { ref, onMounted } from 'vue'
import type { StatCard } from '@/types/layout/dashboard'

defineOptions({ name: 'Dashboard' })

const cards = ref<StatCard[]>([
  { title: '用户总数', value: '0', icon: 'User', color: '#409EFF' },
  { title: '物料总数', value: '0', icon: 'Box', color: '#67C23A' },
  { title: '订单总数', value: '0', icon: 'Document', color: '#E6A23C' },
  { title: '总金额', value: '0', icon: 'Money', color: '#F56C6C' }
])

onMounted(() => {
  // load stats from api if needed
})
</script>

<template>
  <div class="dashboard-container">
    <div class="page-title">首页</div>
    <el-row :gutter="16">
      <el-col v-for="card in cards" :key="card.title" :xs="24" :sm="12" :md="6">
        <div class="stat-card" :style="{ borderTopColor: card.color }">
          <div class="stat-info">
            <div class="stat-title">{{ card.title }}</div>
            <div class="stat-value">{{ card.value }}</div>
          </div>
          <div
            class="stat-icon"
            :style="{ backgroundColor: card.color + '20', color: card.color }"
          >
            <el-icon :size="32">
              <component :is="card.icon" />
            </el-icon>
          </div>
        </div>
      </el-col>
    </el-row>
    <el-row :gutter="16" style="margin-top: 16px">
      <el-col :xs="24" :md="12">
        <div class="panel">
          <div class="panel-title">最近动态</div>
          <el-empty description="暂无数据" />
        </div>
      </el-col>
      <el-col :xs="24" :md="12">
        <div class="panel">
          <div class="panel-title">系统通知</div>
          <el-empty description="暂无数据" />
        </div>
      </el-col>
    </el-row>
  </div>
</template>

<style lang="scss" scoped>
.dashboard-container {
  .page-title {
    font-size: 20px;
    font-weight: 600;
    margin-bottom: 16px;
    color: #303133;
  }
  .stat-card {
    background: #fff;
    padding: 20px;
    border-radius: 6px;
    border-top: 4px solid #409eff;
    display: flex;
    justify-content: space-between;
    align-items: center;
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.06);
    margin-bottom: 16px;
    .stat-title {
      font-size: 14px;
      color: #909399;
      margin-bottom: 8px;
    }
    .stat-value {
      font-size: 28px;
      font-weight: 600;
      color: #303133;
    }
    .stat-icon {
      width: 64px;
      height: 64px;
      border-radius: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
  }
  .panel {
    background: #fff;
    padding: 20px;
    border-radius: 6px;
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.06);
    min-height: 300px;
    .panel-title {
      font-size: 16px;
      font-weight: 600;
      margin-bottom: 16px;
      color: #303133;
    }
  }
}
</style>
