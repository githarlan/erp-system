<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { getApSummary, getArSummary, getAccountSummary } from '@/api/finance'

defineOptions({ name: 'FinanceReport' })

const apList = ref<any[]>([])
const apTotals = ref<any>({})
const arList = ref<any[]>([])
const arTotals = ref<any>({})
const accList = ref<any[]>([])
const accTotal = ref(0)
const loading = ref(false)

async function loadAll() {
  loading.value = true
  try {
    const [ap, ar, acc]: any[] = await Promise.all([
      getApSummary(), getArSummary(), getAccountSummary()
    ])
    apList.value = ap?.data?.list || []
    apTotals.value = ap?.data?.totals || {}
    arList.value = ar?.data?.list || []
    arTotals.value = ar?.data?.totals || {}
    accList.value = acc?.data?.list || []
    accTotal.value = acc?.data?.total_balance || 0
  } catch {
    apList.value = []; arList.value = []; accList.value = []
  } finally { loading.value = false }
}

function toCsv(headers: string[], rows: any[][]) {
  const escape = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const lines = [headers.map(escape).join(',')]
  rows.forEach((r) => lines.push(r.map(escape).join(',')))
  return '\ufeff' + lines.join('\n')
}

function downloadCsv(filename: string, csv: string) {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = filename; a.click()
  URL.revokeObjectURL(url)
}

function exportAp() {
  const csv = toCsv(
    ['供应商', '应付总额', '已付金额', '未付余额'],
    apList.value.map((r) => [
      r.supplier_name,
      parseFloat(r.total_amount).toFixed(2),
      parseFloat(r.paid_amount).toFixed(2),
      parseFloat(r.balance_amount).toFixed(2)
    ])
  )
  downloadCsv(`应付汇总_${new Date().toISOString().slice(0, 10)}.csv`, csv)
  ElMessage.success('导出成功')
}

function exportAr() {
  const csv = toCsv(
    ['客户', '应收总额', '已收金额', '未收余额'],
    arList.value.map((r) => [
      r.customer_name,
      parseFloat(r.total_amount).toFixed(2),
      parseFloat(r.received_amount).toFixed(2),
      parseFloat(r.balance_amount).toFixed(2)
    ])
  )
  downloadCsv(`应收汇总_${new Date().toISOString().slice(0, 10)}.csv`, csv)
  ElMessage.success('导出成功')
}

function exportAcc() {
  const csv = toCsv(
    ['账户编码', '账户名称', '类型', '余额'],
    accList.value.map((r) => [
      r.account_code, r.account_name, r.account_type, parseFloat(r.balance).toFixed(2)
    ])
  )
  downloadCsv(`账户余额_${new Date().toISOString().slice(0, 10)}.csv`, csv)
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
          <div class="card-value danger">{{ parseFloat(apTotals.total_amount ?? 0).toFixed(2) }}</div>
          <div class="card-sub">已付 {{ parseFloat(apTotals.paid_amount ?? 0).toFixed(2) }} / 未付 <span style="color:#f56c6c;font-weight:bold">{{ parseFloat(apTotals.balance_amount ?? 0).toFixed(2) }}</span></div>
        </el-card>
      </el-col>
      <el-col :span="8">
        <el-card shadow="hover">
          <div class="card-label">应收总计</div>
          <div class="card-value warning">{{ parseFloat(arTotals.total_amount ?? 0).toFixed(2) }}</div>
          <div class="card-sub">已收 {{ parseFloat(arTotals.received_amount ?? 0).toFixed(2) }} / 未收 <span style="color:#e6a23c;font-weight:bold">{{ parseFloat(arTotals.balance_amount ?? 0).toFixed(2) }}</span></div>
        </el-card>
      </el-col>
      <el-col :span="8">
        <el-card shadow="hover">
          <div class="card-label">账户总余额</div>
          <div class="card-value success">{{ parseFloat(accTotal ?? 0).toFixed(2) }}</div>
          <div class="card-sub">共 {{ accList.length }} 个账户</div>
        </el-card>
      </el-col>
    </el-row>

    <el-card shadow="never" style="margin-bottom: 16px">
      <template #header><b>应付汇总（按供应商）</b></template>
      <el-table :data="apList" border stripe>
        <el-table-column prop="supplier_name" label="供应商" />
        <el-table-column label="应付总额" width="130"><template #default="{ row }">{{ parseFloat(row.total_amount).toFixed(2) }}</template></el-table-column>
        <el-table-column label="已付" width="130"><template #default="{ row }">{{ parseFloat(row.paid_amount).toFixed(2) }}</template></el-table-column>
        <el-table-column label="未付" width="130"><template #default="{ row }"><span style="color:#f56c6c;font-weight:bold">{{ parseFloat(row.balance_amount).toFixed(2) }}</span></template></el-table-column>
      </el-table>
    </el-card>

    <el-card shadow="never" style="margin-bottom: 16px">
      <template #header><b>应收汇总（按客户）</b></template>
      <el-table :data="arList" border stripe>
        <el-table-column prop="customer_name" label="客户" />
        <el-table-column label="应收总额" width="130"><template #default="{ row }">{{ parseFloat(row.total_amount).toFixed(2) }}</template></el-table-column>
        <el-table-column label="已收" width="130"><template #default="{ row }">{{ parseFloat(row.received_amount).toFixed(2) }}</template></el-table-column>
        <el-table-column label="未收" width="130"><template #default="{ row }"><span style="color:#e6a23c;font-weight:bold">{{ parseFloat(row.balance_amount).toFixed(2) }}</span></template></el-table-column>
      </el-table>
    </el-card>

    <el-card shadow="never">
      <template #header><b>账户余额表</b></template>
      <el-table :data="accList" border stripe>
        <el-table-column prop="account_code" label="编码" width="130" />
        <el-table-column prop="account_name" label="账户名称" />
        <el-table-column prop="account_type" label="类型" width="100">
          <template #default="{ row }">{{ row.account_type === 'bank' ? '银行' : row.account_type === 'cash' ? '现金' : '其他' }}</template>
        </el-table-column>
        <el-table-column label="余额" width="130"><template #default="{ row }"><span style="font-weight:bold">{{ parseFloat(row.balance).toFixed(2) }}</span></template></el-table-column>
      </el-table>
    </el-card>
  </div>
</template>

<style lang="scss" scoped>
.page-container { background: #fff; padding: 16px; border-radius: 6px;
  .toolbar { margin-bottom: 16px; display: flex; gap: 8px; }
  .card-label { font-size: 13px; color: #909399; }
  .card-value { font-size: 24px; font-weight: bold; margin: 8px 0 4px; }
  .card-value.danger { color: #f56c6c; }
  .card-value.warning { color: #e6a23c; }
  .card-value.success { color: #67c23a; }
  .card-sub { font-size: 13px; color: #909399; }
}
</style>
