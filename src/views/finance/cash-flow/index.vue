<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { getCashFlowList } from '@/api/finance'
import { accountList } from '@/api/basic'

defineOptions({ name: 'FinanceCashFlow' })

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
  payment: '付款', receipt: '收款', transfer_in: '转账收入', transfer_out: '转账支出', adjust: '调整'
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
    list.value = data?.list || []; total.value = data?.total || 0
  } catch { list.value = []; total.value = 0 } finally { loading.value = false }
}

function resetQuery() {
  query.keyword = ''; query.account_id = undefined; query.flow_type = ''
  query.start_date = ''; query.end_date = ''; query.page = 1; loadList()
}

async function loadAccounts() {
  try {
    const data: any = await accountList({ page: 1, page_size: 9999 })
    accountOptions.value = data?.list || []
  } catch { accountOptions.value = [] }
}

onMounted(() => { loadAccounts(); loadList() })
</script>

<template>
  <div class="page-container">
    <el-form :inline="true" :model="query" @submit.prevent>
      <el-form-item label="单号/对方">
        <el-input v-model="query.keyword" placeholder="请输入" clearable @keyup.enter="loadList" />
      </el-form-item>
      <el-form-item label="账户">
        <el-select v-model="query.account_id" placeholder="全部" clearable style="width: 160px">
          <el-option v-for="a in accountOptions" :key="a.id" :label="a.account_name" :value="a.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="类型">
        <el-select v-model="query.flow_type" placeholder="全部" clearable style="width: 140px">
          <el-option label="付款" value="payment" />
          <el-option label="收款" value="receipt" />
          <el-option label="转账收入" value="transfer_in" />
          <el-option label="转账支出" value="transfer_out" />
          <el-option label="调整" value="adjust" />
        </el-select>
      </el-form-item>
      <el-form-item label="日期">
        <el-date-picker v-model="query.start_date" type="date" value-format="YYYY-MM-DD" placeholder="开始" style="width: 130px" />
        <span style="margin: 0 6px">~</span>
        <el-date-picker v-model="query.end_date" type="date" value-format="YYYY-MM-DD" placeholder="结束" style="width: 130px" />
      </el-form-item>
      <el-form-item>
        <el-button type="primary" @click="loadList">查询</el-button>
        <el-button @click="resetQuery">重置</el-button>
      </el-form-item>
    </el-form>

    <el-table :data="list" v-loading="loading" border stripe>
      <el-table-column prop="flow_no" label="流水号" width="180" />
      <el-table-column prop="account_name" label="账户" width="140" />
      <el-table-column label="类型" width="100">
        <template #default="{ row }">{{ typeMap[row.flow_type] || row.flow_type }}</template>
      </el-table-column>
      <el-table-column prop="biz_no" label="业务单号" width="160" />
      <el-table-column prop="counterparty" label="交易对方" width="150" />
      <el-table-column label="收入" width="110">
        <template #default="{ row }">
          <span v-if="parseFloat(row.in_amount ?? 0) > 0" style="color:#67c23a;font-weight:bold">{{ parseFloat(row.in_amount).toFixed(2) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="支出" width="110">
        <template #default="{ row }">
          <span v-if="parseFloat(row.out_amount ?? 0) > 0" style="color:#f56c6c;font-weight:bold">{{ parseFloat(row.out_amount).toFixed(2) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="变动后余额" width="120">
        <template #default="{ row }">{{ parseFloat(row.balance ?? 0).toFixed(2) }}</template>
      </el-table-column>
      <el-table-column prop="remark" label="备注" show-overflow-tooltip />
      <el-table-column prop="create_time" label="时间" width="170" />
    </el-table>

    <el-pagination
      v-model:current-page="query.page" v-model:page-size="query.page_size"
      :total="total" :page-sizes="[10, 20, 50, 100]"
      layout="total, sizes, prev, pager, next, jumper"
      @current-change="loadList" @size-change="loadList"
      style="margin-top: 16px; justify-content: flex-end"
    />
  </div>
</template>

<style lang="scss" scoped>
.page-container { background: #fff; padding: 16px; border-radius: 6px; }
</style>
