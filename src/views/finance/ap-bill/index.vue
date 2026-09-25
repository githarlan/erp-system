<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { getApBillList } from '@/api/finance'
import { supplierList } from '@/api/basic'
import type { TagMap } from '@/types/common/global'

defineOptions({ name: 'FinanceApBill' })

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

onMounted(() => { loadSuppliers(); loadList() })
</script>

<template>
  <div class="page-container">
    <el-form :inline="true" :model="query" @submit.prevent>
      <el-form-item label="单号/供应商">
        <el-input v-model="query.keyword" placeholder="请输入" clearable @keyup.enter="loadList" />
      </el-form-item>
      <el-form-item label="供应商">
        <el-select v-model="query.supplier_id" placeholder="全部" clearable style="width: 160px" filterable>
          <el-option v-for="s in supplierOptions" :key="s.id" :label="s.name" :value="s.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="状态">
        <el-select v-model="query.status" placeholder="全部" clearable style="width: 140px">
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

    <el-table :data="list" v-loading="loading" border stripe>
      <el-table-column prop="bill_no" label="对账单号" width="180" />
      <el-table-column prop="supplier_name" label="供应商" width="160" />
      <el-table-column prop="bill_date" label="账单日期" width="120" />
      <el-table-column label="应付总额" width="120">
        <template #default="{ row }">{{ parseFloat(row.total_amount ?? 0).toFixed(2) }}</template>
      </el-table-column>
      <el-table-column label="已付金额" width="120">
        <template #default="{ row }">{{ parseFloat(row.paid_amount ?? 0).toFixed(2) }}</template>
      </el-table-column>
      <el-table-column label="未付余额" width="120">
        <template #default="{ row }">
          <span style="color: #f56c6c; font-weight: bold">{{ parseFloat(row.balance_amount ?? 0).toFixed(2) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="statusMap[row.status]?.type || 'info'">{{ statusMap[row.status]?.label || row.status }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="remark" label="备注" show-overflow-tooltip />
      <el-table-column prop="create_time" label="创建时间" width="170" />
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
.page-container { background: #fff; padding: 16px; border-radius: 6px; }
</style>
