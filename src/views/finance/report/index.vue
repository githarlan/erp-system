<script setup lang="ts">
import { ref, computed, onMounted, h } from 'vue'
import { ElMessage } from 'element-plus'
import { getApSummary, getArSummary, getAccountSummary } from '@/api/finance'
import { exportToExcel } from '@/utils/export'
import type { ExportColumn } from '@/utils/export'
import { useTableWidth } from '@/composables/useTableWidth'
import { useAutoFillColumns } from '@/composables/useAutoFillColumns'
import { useTableHeight } from '@/composables/useTableHeight'
import { useTableScrollRestore } from '@/composables/useTableScrollRestore'

defineOptions({ name: 'FinanceReport' })

const tableWidth = useTableWidth()
const apList = ref<any[]>([])
const apTotals = ref<any>({})
const arList = ref<any[]>([])
const arTotals = ref<any>({})
const accList = ref<any[]>([])
const accTotal = ref(0)
const loading = ref(false)

// 三个汇总表格：无数据时按空状态实际高度撑开，避免横向滚动条压住“暂无数据”
const apWrapperRef = ref<HTMLElement>()
const arWrapperRef = ref<HTMLElement>()
const accWrapperRef = ref<HTMLElement>()
const apTableRef = ref<any>(null)
const arTableRef = ref<any>(null)
const accTableRef = ref<any>(null)
useTableScrollRestore(apTableRef)
useTableScrollRestore(arTableRef)
useTableScrollRestore(accTableRef)
const apTableHeight = useTableHeight(apList, apWrapperRef, 340)
const arTableHeight = useTableHeight(arList, arWrapperRef, 340)
const accTableHeight = useTableHeight(accList, accWrapperRef, 340)

const accTypeMap: Record<string, string> = { bank: '银行', cash: '现金' }

function accTypeLabel(t: string) {
  return accTypeMap[t] || '其他'
}

async function loadAll() {
  loading.value = true
  try {
    const [ap, ar, acc]: any[] = await Promise.all([
      getApSummary(),
      getArSummary(),
      getAccountSummary()
    ])
    apList.value = ap?.data?.list || []
    apTotals.value = ap?.data?.totals || {}
    arList.value = ar?.data?.list || []
    arTotals.value = ar?.data?.totals || {}
    accList.value = acc?.data?.list || []
    accTotal.value = acc?.data?.total_balance || 0
  } catch {
    apList.value = []
    arList.value = []
    accList.value = []
  } finally {
    loading.value = false
  }
}

const apColumns = useAutoFillColumns(tableWidth, [
  {
    key: 'supplier_name',
    dataKey: 'supplier_name',
    title: '供应商',
    width: 200,
    resizable: true
  },
  {
    key: 'total_amount',
    dataKey: 'total_amount',
    title: '应付总额',
    width: 130,
    resizable: true,
    cellRenderer: ({ rowData }: any) =>
      h('span', parseFloat(rowData.total_amount ?? 0).toFixed(2))
  },
  {
    key: 'paid_amount',
    dataKey: 'paid_amount',
    title: '已付',
    width: 130,
    resizable: true,
    cellRenderer: ({ rowData }: any) =>
      h('span', parseFloat(rowData.paid_amount ?? 0).toFixed(2))
  },
  {
    key: 'balance_amount',
    dataKey: 'balance_amount',
    title: '未付',
    width: 130,
    resizable: true,
    cellRenderer: ({ rowData }: any) =>
      h(
        'span',
        { style: 'color:#f56c6c;font-weight:bold' },
        parseFloat(rowData.balance_amount ?? 0).toFixed(2)
      )
  }
])

const arColumns = useAutoFillColumns(tableWidth, [
  {
    key: 'customer_name',
    dataKey: 'customer_name',
    title: '客户',
    width: 200,
    resizable: true
  },
  {
    key: 'total_amount',
    dataKey: 'total_amount',
    title: '应收总额',
    width: 130,
    resizable: true,
    cellRenderer: ({ rowData }: any) =>
      h('span', parseFloat(rowData.total_amount ?? 0).toFixed(2))
  },
  {
    key: 'received_amount',
    dataKey: 'received_amount',
    title: '已收',
    width: 130,
    resizable: true,
    cellRenderer: ({ rowData }: any) =>
      h('span', parseFloat(rowData.received_amount ?? 0).toFixed(2))
  },
  {
    key: 'balance_amount',
    dataKey: 'balance_amount',
    title: '未收',
    width: 130,
    resizable: true,
    cellRenderer: ({ rowData }: any) =>
      h(
        'span',
        { style: 'color:#e6a23c;font-weight:bold' },
        parseFloat(rowData.balance_amount ?? 0).toFixed(2)
      )
  }
])

const accColumns = useAutoFillColumns(tableWidth, [
  {
    key: 'account_code',
    dataKey: 'account_code',
    title: '编码',
    width: 130,
    resizable: true
  },
  {
    key: 'account_name',
    dataKey: 'account_name',
    title: '账户名称',
    width: 200,
    resizable: true
  },
  {
    key: 'account_type',
    dataKey: 'account_type',
    title: '类型',
    width: 100,
    resizable: true,
    cellRenderer: ({ rowData }: any) =>
      h('span', accTypeLabel(rowData.account_type))
  },
  {
    key: 'balance',
    dataKey: 'balance',
    title: '余额',
    width: 130,
    resizable: true,
    cellRenderer: ({ rowData }: any) =>
      h(
        'span',
        { style: 'font-weight:bold' },
        parseFloat(rowData.balance ?? 0).toFixed(2)
      )
  }
])

async function exportAp() {
  const data: any = await getApSummary()
  const rows = data?.data?.list || []
  const cols: ExportColumn[] = [
    { prop: 'supplier_name', label: '供应商' },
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
    }
  ]
  exportToExcel(cols, rows, '应付汇总')
  ElMessage.success('导出成功')
}

async function exportAr() {
  const data: any = await getArSummary()
  const rows = data?.data?.list || []
  const cols: ExportColumn[] = [
    { prop: 'customer_name', label: '客户' },
    {
      prop: 'total_amount',
      label: '应收总额',
      formatter: (_r, v) => parseFloat(v ?? 0).toFixed(2)
    },
    {
      prop: 'received_amount',
      label: '已收金额',
      formatter: (_r, v) => parseFloat(v ?? 0).toFixed(2)
    },
    {
      prop: 'balance_amount',
      label: '未收余额',
      formatter: (_r, v) => parseFloat(v ?? 0).toFixed(2)
    }
  ]
  exportToExcel(cols, rows, '应收汇总')
  ElMessage.success('导出成功')
}

async function exportAcc() {
  const data: any = await getAccountSummary()
  const rows = data?.data?.list || []
  const cols: ExportColumn[] = [
    { prop: 'account_code', label: '账户编码' },
    { prop: 'account_name', label: '账户名称' },
    {
      prop: 'account_type',
      label: '类型',
      formatter: (_r, v) => accTypeLabel(v)
    },
    {
      prop: 'balance',
      label: '余额',
      formatter: (_r, v) => parseFloat(v ?? 0).toFixed(2)
    }
  ]
  exportToExcel(cols, rows, '账户余额')
  ElMessage.success('导出成功')
}

onMounted(loadAll)
</script>

<template>
  <div class="page-container" v-loading="loading">
    <div class="toolbar">
      <el-button @click="exportAp">导出应付汇总</el-button>
      <el-button @click="exportAr">导出应收汇总</el-button>
      <el-button @click="exportAcc">导出账户余额</el-button>
      <el-button type="primary" @click="loadAll">刷新</el-button>
    </div>

    <el-row :gutter="16" style="margin-bottom: 16px">
      <el-col :span="8">
        <el-card shadow="hover">
          <div class="card-label">应付总计</div>
          <div class="card-value danger">
            {{ parseFloat(apTotals.total_amount ?? 0).toFixed(2) }}
          </div>
          <div class="card-sub">
            已付 {{ parseFloat(apTotals.paid_amount ?? 0).toFixed(2) }} / 未付
            <span style="color: #f56c6c; font-weight: bold">{{
              parseFloat(apTotals.balance_amount ?? 0).toFixed(2)
            }}</span>
          </div>
        </el-card>
      </el-col>
      <el-col :span="8">
        <el-card shadow="hover">
          <div class="card-label">应收总计</div>
          <div class="card-value warning">
            {{ parseFloat(arTotals.total_amount ?? 0).toFixed(2) }}
          </div>
          <div class="card-sub">
            已收 {{ parseFloat(arTotals.received_amount ?? 0).toFixed(2) }} /
            未收
            <span style="color: #e6a23c; font-weight: bold">{{
              parseFloat(arTotals.balance_amount ?? 0).toFixed(2)
            }}</span>
          </div>
        </el-card>
      </el-col>
      <el-col :span="8">
        <el-card shadow="hover">
          <div class="card-label">账户总余额</div>
          <div class="card-value success">
            {{ (accTotal ?? 0).toFixed(2) }}
          </div>
          <div class="card-sub">共 {{ accList.length }} 个账户</div>
        </el-card>
      </el-col>
    </el-row>

    <el-card shadow="never" style="margin-bottom: 16px">
      <template #header><b>应付汇总（按供应商）</b></template>
      <div ref="apWrapperRef" class="table-wrapper">
        <el-table-v2
          ref="apTableRef"
          fixed
          :columns="apColumns"
          :data="apList"
          :width="tableWidth"
          :height="apTableHeight"
        />
      </div>
    </el-card>

    <el-card shadow="never" style="margin-bottom: 16px">
      <template #header><b>应收汇总（按客户）</b></template>
      <div ref="arWrapperRef" class="table-wrapper">
        <el-table-v2
          ref="arTableRef"
          fixed
          :columns="arColumns"
          :data="arList"
          :width="tableWidth"
          :height="arTableHeight"
        />
      </div>
    </el-card>

    <el-card shadow="never">
      <template #header><b>账户余额表</b></template>
      <div ref="accWrapperRef" class="table-wrapper">
        <el-table-v2
          ref="accTableRef"
          fixed
          :columns="accColumns"
          :data="accList"
          :width="tableWidth"
          :height="accTableHeight"
        />
      </div>
    </el-card>
  </div>
</template>

<style lang="scss" scoped>
.page-container {
  background: #fff;
  padding: 16px;
  border-radius: 6px;
  .toolbar {
    margin-bottom: 16px;
    display: flex;
    gap: 8px;
  }
  .card-label {
    font-size: 13px;
    color: #909399;
  }
  .card-value {
    font-size: 24px;
    font-weight: bold;
    margin: 8px 0 4px;
  }
  .card-value.danger {
    color: #f56c6c;
  }
  .card-value.warning {
    color: #e6a23c;
  }
  .card-value.success {
    color: #67c23a;
  }
  .card-sub {
    font-size: 13px;
    color: #909399;
  }
}
</style>
