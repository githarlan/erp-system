<script setup lang="ts">
import { ref, reactive, computed, onMounted, h } from 'vue'
import { ElMessage } from 'element-plus'
import { getCashFlowList } from '@/api/finance'
import { accountList } from '@/api/basic'
import { exportToExcel } from '@/utils/export'
import type { ExportColumn } from '@/utils/export'
import { useTableWidth } from '@/composables/useTableWidth'

defineOptions({ name: 'FinanceCashFlow' })

const tableWidth = useTableWidth()
const list = ref<any[]>([])
const total = ref(0)
const loading = ref(false)
const accountOptions = ref<any[]>([])

const query = reactive({
  keyword: '',
  account_id: undefined as number | undefined,
  flow_type: '',
  start_date: '',
  end_date: '',
  page: 1,
  page_size: 20
})

const typeMap: Record<string, string> = {
  payment: '付款',
  receipt: '收款',
  transfer_in: '转账收入',
  transfer_out: '转账支出',
  adjust: '调整'
}

async function loadList() {
  loading.value = true
  try {
    const params: any = { page: query.page, page_size: query.page_size }
    if (query.keyword) params.keyword = query.keyword
    if (query.account_id) params.account_id = query.account_id
    if (query.flow_type) params.flow_type = query.flow_type
    if (query.start_date) params.start_date = query.start_date
    if (query.end_date) params.end_date = query.end_date
    const data: any = await getCashFlowList(params)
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
  query.account_id = undefined
  query.flow_type = ''
  query.start_date = ''
  query.end_date = ''
  query.page = 1
  loadList()
}

async function loadAccounts() {
  try {
    const data: any = await accountList({ page: 1, page_size: 9999 })
    accountOptions.value = data?.list || []
  } catch {
    accountOptions.value = []
  }
}

const tableColumns = computed<any[]>(() => [
  { key: 'flow_no', dataKey: 'flow_no', title: '流水号', width: 180, resizable: true },
  { key: 'account_name', dataKey: 'account_name', title: '账户', width: 140, resizable: true },
  {
    key: 'flow_type',
    dataKey: 'flow_type',
    title: '类型',
    width: 100,
    resizable: true,
    cellRenderer: ({ rowData }: any) =>
      h('span', typeMap[rowData.flow_type] || rowData.flow_type)
  },
  { key: 'biz_no', dataKey: 'biz_no', title: '业务单号', width: 160, resizable: true },
  {
    key: 'counterparty',
    dataKey: 'counterparty',
    title: '交易对方',
    width: 150,
    resizable: true
  },
  {
    key: 'in_amount',
    dataKey: 'in_amount',
    title: '收入',
    width: 110,
    resizable: true,
    cellRenderer: ({ rowData }: any) => {
      const v = parseFloat(rowData.in_amount ?? 0)
      return v > 0
        ? h('span', { style: 'color:#67c23a;font-weight:bold' }, v.toFixed(2))
        : h('span', '')
    }
  },
  {
    key: 'out_amount',
    dataKey: 'out_amount',
    title: '支出',
    width: 110,
    resizable: true,
    cellRenderer: ({ rowData }: any) => {
      const v = parseFloat(rowData.out_amount ?? 0)
      return v > 0
        ? h('span', { style: 'color:#f56c6c;font-weight:bold' }, v.toFixed(2))
        : h('span', '')
    }
  },
  {
    key: 'balance',
    dataKey: 'balance',
    title: '变动后余额',
    width: 120,
    resizable: true,
    cellRenderer: ({ rowData }: any) =>
      h('span', parseFloat(rowData.balance ?? 0).toFixed(2))
  },
  { key: 'remark', dataKey: 'remark', title: '备注', width: 200, resizable: true },
  { key: 'create_time', dataKey: 'create_time', title: '时间', width: 170, resizable: true }
])

const exportColumns: ExportColumn[] = [
  { prop: 'flow_no', label: '流水号' },
  { prop: 'account_name', label: '账户' },
  { prop: 'flow_type', label: '类型', formatter: (_r, v) => typeMap[v] || v },
  { prop: 'biz_no', label: '业务单号' },
  { prop: 'counterparty', label: '交易对方' },
  {
    prop: 'in_amount',
    label: '收入',
    formatter: (_r, v) =>
      parseFloat(v ?? 0) > 0 ? parseFloat(v).toFixed(2) : ''
  },
  {
    prop: 'out_amount',
    label: '支出',
    formatter: (_r, v) =>
      parseFloat(v ?? 0) > 0 ? parseFloat(v).toFixed(2) : ''
  },
  {
    prop: 'balance',
    label: '变动后余额',
    formatter: (_r, v) => parseFloat(v ?? 0).toFixed(2)
  },
  { prop: 'remark', label: '备注' },
  { prop: 'create_time', label: '时间' }
]

async function exportExcel() {
  const params: any = { page: 1, page_size: 99999 }
  if (query.keyword) params.keyword = query.keyword
  if (query.account_id) params.account_id = query.account_id
  if (query.flow_type) params.flow_type = query.flow_type
  if (query.start_date) params.start_date = query.start_date
  if (query.end_date) params.end_date = query.end_date
  const data: any = await getCashFlowList(params)
  const rows = data?.list || []
  exportToExcel(exportColumns, rows, '资金流水')
  ElMessage.success('导出成功')
}

onMounted(() => {
  loadAccounts()
  loadList()
})
</script>

<template>
  <div class="page-container">
    <el-form :inline="true" :model="query" @submit.prevent>
      <el-form-item label="单号/对方">
        <el-input
          v-model="query.keyword"
          placeholder="请输入"
          clearable
          @keyup.enter="loadList"
        />
      </el-form-item>
      <el-form-item label="账户">
        <el-select
          v-model="query.account_id"
          placeholder="全部"
          clearable
          style="width: 160px"
        >
          <el-option
            v-for="a in accountOptions"
            :key="a.id"
            :label="a.account_name"
            :value="a.id"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="类型">
        <el-select
          v-model="query.flow_type"
          placeholder="全部"
          clearable
          style="width: 140px"
        >
          <el-option label="付款" value="payment" />
          <el-option label="收款" value="receipt" />
          <el-option label="转账收入" value="transfer_in" />
          <el-option label="转账支出" value="transfer_out" />
          <el-option label="调整" value="adjust" />
        </el-select>
      </el-form-item>
      <el-form-item label="日期">
        <el-date-picker
          v-model="query.start_date"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="开始"
          style="width: 130px"
        />
        <span style="margin: 0 6px">~</span>
        <el-date-picker
          v-model="query.end_date"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="结束"
          style="width: 130px"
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
