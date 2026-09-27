<script setup lang="ts">
import { ref, reactive, computed, onMounted, h } from 'vue'
import { ElMessage, ElTag } from 'element-plus'
import { getApBillList } from '@/api/finance'
import { supplierList } from '@/api/basic'
import type { TagMap } from '@/types/common/global'
import { exportToExcel } from '@/utils/export'
import type { ExportColumn } from '@/utils/export'
import { useTableWidth } from '@/composables/useTableWidth'

defineOptions({ name: 'FinanceApBill' })

const tableWidth = useTableWidth()
const list = ref<any[]>([])
const total = ref(0)
const loading = ref(false)
const supplierOptions = ref<any[]>([])

const query = reactive({
  keyword: '',
  supplier_id: undefined as number | undefined,
  status: '',
  page: 1,
  page_size: 20
})

const statusMap: TagMap = {
  pending: { type: 'warning', label: '待审核' },
  confirmed: { type: 'success', label: '已审核' },
  settled: { type: 'primary', label: '已结清' },
  cancelled: { type: 'info', label: '已作废' }
}

async function loadList() {
  loading.value = true
  try {
    const params: any = { page: query.page, page_size: query.page_size }
    if (query.keyword) params.keyword = query.keyword
    if (query.status) params.status = query.status
    if (query.supplier_id) params.supplier_id = query.supplier_id
    const data: any = await getApBillList(params)
    list.value = data?.list || []
    total.value = data?.total || 0
  } catch {
    list.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function resetQuery() {
  query.keyword = ''
  query.supplier_id = undefined
  query.status = ''
  query.page = 1
  loadList()
}

async function loadSuppliers() {
  try {
    const data: any = await supplierList({ page: 1, page_size: 9999 })
    supplierOptions.value = data?.list || []
  } catch {
    supplierOptions.value = []
  }
}

const tableColumns = computed<any[]>(() => [
  { key: 'bill_no', dataKey: 'bill_no', title: '对账单号', width: 180, resizable: true },
  {
    key: 'supplier_name',
    dataKey: 'supplier_name',
    title: '供应商',
    width: 160,
    resizable: true
  },
  { key: 'bill_date', dataKey: 'bill_date', title: '账单日期', width: 120, resizable: true },
  {
    key: 'total_amount',
    dataKey: 'total_amount',
    title: '应付总额',
    width: 120,
    resizable: true,
    cellRenderer: ({ rowData }: any) =>
      h('span', parseFloat(rowData.total_amount ?? 0).toFixed(2))
  },
  {
    key: 'paid_amount',
    dataKey: 'paid_amount',
    title: '已付金额',
    width: 120,
    resizable: true,
    cellRenderer: ({ rowData }: any) =>
      h('span', parseFloat(rowData.paid_amount ?? 0).toFixed(2))
  },
  {
    key: 'balance_amount',
    dataKey: 'balance_amount',
    title: '未付余额',
    width: 120,
    resizable: true,
    cellRenderer: ({ rowData }: any) =>
      h(
        'span',
        { style: 'color:#f56c6c;font-weight:bold' },
        parseFloat(rowData.balance_amount ?? 0).toFixed(2)
      )
  },
  {
    key: 'status',
    dataKey: 'status',
    title: '状态',
    width: 100,
    resizable: true,
    cellRenderer: ({ rowData }: any) =>
      h(
        ElTag,
        { type: statusMap[rowData.status]?.type || 'info' },
        () => statusMap[rowData.status]?.label || rowData.status
      )
  },
  { key: 'remark', dataKey: 'remark', title: '备注', width: 200, resizable: true },
  { key: 'create_time', dataKey: 'create_time', title: '创建时间', width: 170, resizable: true }
])

const exportColumns: ExportColumn[] = [
  { prop: 'bill_no', label: '对账单号' },
  { prop: 'supplier_name', label: '供应商' },
  { prop: 'bill_date', label: '账单日期' },
  {
    prop: 'total_amount',
    label: '应付总额',
    formatter: (_r, v) => parseFloat(v ?? 0).toFixed(2)
  },
  {
    prop: 'paid_amount',
    label: '已付金额',
    formatter: (_r, v) => parseFloat(v ?? 0).toFixed(2)
  },
  {
    prop: 'balance_amount',
    label: '未付余额',
    formatter: (_r, v) => parseFloat(v ?? 0).toFixed(2)
  },
  {
    prop: 'status',
    label: '状态',
    formatter: (_r, v) => statusMap[v]?.label || v
  },
  { prop: 'remark', label: '备注' },
  { prop: 'create_time', label: '创建时间' }
]

async function exportExcel() {
  const params: any = { page: 1, page_size: 99999 }
  if (query.keyword) params.keyword = query.keyword
  if (query.status) params.status = query.status
  if (query.supplier_id) params.supplier_id = query.supplier_id
  const data: any = await getApBillList(params)
  const rows = data?.list || []
  exportToExcel(exportColumns, rows, '应付对账单')
  ElMessage.success('导出成功')
}

onMounted(() => {
  loadSuppliers()
  loadList()
})
</script>

<template>
  <div class="page-container">
    <el-form :inline="true" :model="query" @submit.prevent>
      <el-form-item label="单号/供应商">
        <el-input
          v-model="query.keyword"
          placeholder="请输入"
          clearable
          @keyup.enter="loadList"
        />
      </el-form-item>
      <el-form-item label="供应商">
        <el-select
          v-model="query.supplier_id"
          placeholder="全部"
          clearable
          style="width: 160px"
          filterable
        >
          <el-option
            v-for="s in supplierOptions"
            :key="s.id"
            :label="s.name"
            :value="s.id"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="状态">
        <el-select
          v-model="query.status"
          placeholder="全部"
          clearable
          style="width: 140px"
        >
          <el-option label="待审核" value="pending" />
          <el-option label="已审核" value="confirmed" />
          <el-option label="已结清" value="settled" />
          <el-option label="已作废" value="cancelled" />
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button type="primary" @click="loadList">查询</el-button>
        <el-button @click="resetQuery">重置</el-button>
      </el-form-item>
    </el-form>

    <div class="toolbar">
      <el-button @click="exportExcel">导出</el-button>
    </div>

    <div v-loading="loading" class="table-wrapper">
      <el-table-v2
        :columns="tableColumns"
        :data="list"
        :width="tableWidth"
        :height="500"
      />
    </div>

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
  .toolbar {
    margin: 12px 0;
  }
}
</style>
