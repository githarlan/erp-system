<script setup lang="ts">
import { ref, reactive, onMounted, onBeforeUnmount } from 'vue'
import { logList } from '@/api/system'
import type { LogItem } from '@/types/system/log'

defineOptions({ name: 'SystemLog' })

const CACHE_KEY = 'page:system:log:query'

const list = ref<LogItem[]>([])
const total = ref(0)
const loading = ref(false)

const query = reactive({
  username: '',
  module: '',
  action: '',
  status: '',
  date_range: [] as string[],
  page: 1,
  page_size: 20
})

function resetQuery() {
  query.username = ''
  query.module = ''
  query.action = ''
  query.status = ''
  query.date_range = []
  query.page = 1
  query.page_size = 20
  loadList()
}

async function loadList() {
  loading.value = true
  const params: Record<string, any> = { ...query }
  if (query.date_range && query.date_range.length === 2) {
    params.start_date = query.date_range[0]
    params.end_date = query.date_range[1]
  }
  try {
    const data: any = await logList(params)
    list.value = data?.list || data?.records || data || []
    total.value = data?.total || list.value.length
  } catch {
    list.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function saveCache() {
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify(query))
  } catch {
    // ignore
  }
}

function restoreCache() {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY)
    if (raw) Object.assign(query, JSON.parse(raw))
  } catch {
    // ignore
  }
}

onMounted(() => {
  restoreCache()
  loadList()
})

onBeforeUnmount(() => {
  saveCache()
})
</script>

<template>
  <div class="page-container">
    <el-form :inline="true" :model="query" @submit.prevent>
      <el-form-item label="用户名">
        <el-input
          v-model="query.username"
          placeholder="请输入用户名"
          clearable
          @keyup.enter="loadList"
        />
      </el-form-item>
      <el-form-item label="模块">
        <el-input
          v-model="query.module"
          placeholder="请输入"
          clearable
          @keyup.enter="loadList"
        />
      </el-form-item>
      <el-form-item label="操作">
        <el-input
          v-model="query.action"
          placeholder="请输入"
          clearable
          @keyup.enter="loadList"
        />
      </el-form-item>
      <el-form-item label="状态">
        <el-select
          v-model="query.status"
          placeholder="全部"
          clearable
          style="width: 120px"
        >
          <el-option label="成功" :value="1" />
          <el-option label="失败" :value="0" />
        </el-select>
      </el-form-item>
      <el-form-item label="日期范围">
        <el-date-picker
          v-model="query.date_range"
          type="daterange"
          value-format="YYYY-MM-DD"
          range-separator="至"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
        />
      </el-form-item>
      <el-form-item>
        <el-button type="primary" @click="loadList">查询</el-button>
        <el-button @click="resetQuery">重置</el-button>
      </el-form-item>
    </el-form>

    <el-table :data="list" v-loading="loading" border stripe>
      <el-table-column prop="id" label="ID" width="80" />
      <el-table-column prop="username" label="用户" width="120" />
      <el-table-column prop="module" label="模块" width="120" />
      <el-table-column prop="action" label="操作" width="120" />
      <el-table-column prop="method" label="方法" width="80" />
      <el-table-column prop="url" label="请求地址" show-overflow-tooltip />
      <el-table-column prop="ip" label="IP" width="140" />
      <el-table-column label="状态" width="90">
        <template #default="{ row }">
          <el-tag :type="row.status === 1 ? 'success' : 'danger'">
            {{ row.status === 1 ? '成功' : '失败' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="duration" label="耗时(ms)" width="90" />
      <el-table-column prop="created_at" label="操作时间" width="180" />
    </el-table>

    <el-pagination
      v-model:current-page="query.page"
      v-model:page-size="query.page_size"
      :total="total"
      :page-sizes="[10, 20, 50, 100]"
      layout="total, sizes, prev, pager, next, jumper"
      @current-change="loadList"
      @size-change="loadList"
      style="margin-top: 16px; justify-content: flex-end"
    />
  </div>
</template>

<style lang="scss" scoped>
.page-container {
  background: #fff;
  padding: 16px;
  border-radius: 6px;
}
</style>
