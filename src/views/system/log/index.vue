<script setup lang="ts">
import { ref, reactive, onMounted, onBeforeUnmount, h } from 'vue'
import { ElMessage, ElTag } from 'element-plus'
import { logList } from '@/api/system'
import type { LogItem } from '@/types/system/log'
import { useTableWidth } from '@/composables/useTableWidth'
import { useAutoFillColumns } from '@/composables/useAutoFillColumns'
import { useTableHeight } from '@/composables/useTableHeight'
import { exportToExcel } from '@/utils/export'
import type { ExportColumn } from '@/utils/export'
import { useTableScrollRestore } from '@/composables/useTableScrollRestore'

defineOptions({ name: 'SystemLog' })

const tableWidth = useTableWidth()

const CACHE_KEY = 'page:system:log:query'

const list = ref<LogItem[]>([])
const tableWrapperRef = ref<HTMLElement>()
const tableRef = ref<any>(null)
useTableScrollRestore(tableRef)
const tableHeight = useTableHeight(list, tableWrapperRef)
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

const tableColumns = useAutoFillColumns(tableWidth, [
  { key: 'id', dataKey: 'id', title: 'ID', width: 80, resizable: true },
  {
    key: 'username',
    dataKey: 'username',
    title: '用户',
    width: 120,
    resizable: true
  },
  {
    key: 'module',
    dataKey: 'module',
    title: '模块',
    width: 120,
    resizable: true
  },
  {
    key: 'action',
    dataKey: 'action',
    title: '操作',
    width: 120,
    resizable: true
  },
  {
    key: 'method',
    dataKey: 'method',
    title: '方法',
    width: 80,
    resizable: true
  },
  {
    key: 'url',
    dataKey: 'url',
    title: '请求地址',
    width: 220,
    resizable: true
  },
  { key: 'ip', dataKey: 'ip', title: 'IP', width: 140, resizable: true },
  {
    key: 'status',
    dataKey: 'status',
    title: '状态',
    width: 90,
    resizable: true,
    cellRenderer: ({ rowData }: any) =>
      h(ElTag, { type: rowData.status === 1 ? 'success' : 'danger' }, () =>
        rowData.status === 1 ? '成功' : '失败'
      )
  },
  {
    key: 'duration',
    dataKey: 'duration',
    title: '耗时(ms)',
    width: 90,
    resizable: true
  },
  {
    key: 'created_at',
    dataKey: 'created_at',
    title: '操作时间',
    width: 180,
    resizable: true
  }
])

const exportColumns: ExportColumn[] = [
  { prop: 'id', label: 'ID' },
  { prop: 'username', label: '用户' },
  { prop: 'module', label: '模块' },
  { prop: 'action', label: '操作' },
  { prop: 'method', label: '方法' },
  { prop: 'url', label: '请求地址' },
  { prop: 'ip', label: 'IP' },
  {
    prop: 'status',
    label: '状态',
    formatter: (_r, v) => (v === 1 ? '成功' : '失败')
  },
  { prop: 'duration', label: '耗时(ms)' },
  { prop: 'created_at', label: '操作时间' }
]

async function exportExcel() {
  const params: Record<string, any> = {
    ...query,
    page: 1,
    page_size: 99999
  }
  if (query.date_range && query.date_range.length === 2) {
    params.start_date = query.date_range[0]
    params.end_date = query.date_range[1]
  }
  const data: any = await logList(params)
  const rows = data?.list || data?.records || data || []
  exportToExcel(exportColumns, rows, '操作日志')
  ElMessage.success('导出成功')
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

    <div class="toolbar">
      <el-button @click="exportExcel">导出</el-button>
    </div>

    <div
      ref="tableWrapperRef"
      v-loading="loading"
      class="table-wrapper"
    >
      <el-table-v2
        ref="tableRef"
        fixed
        :columns="tableColumns"
        :data="list"
        :width="tableWidth"
        :height="tableHeight"
      />
    </div>

    <el-pagination
      v-if="total > 0"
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
  .toolbar {
    margin: 0 0 12px 0;
    display: flex;
    gap: 8px;
  }
}
</style>
