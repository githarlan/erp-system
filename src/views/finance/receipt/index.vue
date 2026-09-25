<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getReceiptList, createReceipt, confirmReceipt } from '@/api/finance'
import { customerList } from '@/api/basic'
import { accountList } from '@/api/basic'
import type { TagMap } from '@/types/common/global'

defineOptions({ name: 'FinanceReceipt' })

const list = ref<any[]>([])
const total = ref(0)
const loading = ref(false)
const saving = ref(false)
const dialogVisible = ref(false)
const customerOptions = ref<any[]>([])
const accountOptions = ref<any[]>([])

const query = reactive({
  keyword: '',
  status: '',
  page: 1,
  page_size: 20
})

const form = reactive({
  customer_id: undefined as number | undefined,
  account_id: undefined as number | undefined,
  amount: 0,
  receipt_date: '',
  receipt_method: 'bank',
  remark: ''
})

const statusMap: TagMap = {
  pending: { type: 'warning', label: '待审核' },
  confirmed: { type: 'success', label: '已审核' },
  cancelled: { type: 'info', label: '已作废' }
}

const methodMap: Record<string, string> = { bank: '银行转账', cash: '现金', transfer: '电汇', other: '其他' }

function resetForm() {
  form.customer_id = undefined; form.account_id = undefined; form.amount = 0
  form.receipt_date = ''; form.receipt_method = 'bank'; form.remark = ''
}

function resetQuery() {
  query.keyword = ''; query.status = ''; query.page = 1; loadList()
}

async function loadList() {
  loading.value = true
  try {
    const params: any = { page: query.page, page_size: query.page_size }
    if (query.keyword) params.keyword = query.keyword
    if (query.status) params.status = query.status
    const data: any = await getReceiptList(params)
    list.value = data?.list || []; total.value = data?.total || 0
  } catch { list.value = []; total.value = 0 } finally { loading.value = false }
}

function openCreate() {
  resetForm()
  form.receipt_date = new Date().toISOString().slice(0, 10)
  dialogVisible.value = true
}

async function submitForm() {
  if (!form.customer_id || !form.account_id || form.amount <= 0) {
    ElMessage.warning('客户、账户、金额均必填，金额须大于 0'); return
  }
  saving.value = true
  try {
    await createReceipt({ ...form })
    ElMessage.success('创建成功'); dialogVisible.value = false; loadList()
  } catch {} finally { saving.value = false }
}

async function handleConfirm(row: any) {
  try {
    await ElMessageBox.confirm(`确定审核该收款单吗？审核后将增加账户余额 ${parseFloat(row.amount).toFixed(2)}。`, '提示', { type: 'warning' })
    await confirmReceipt(row.id)
    ElMessage.success('审核成功'); loadList()
  } catch {}
}

async function loadOptions() {
  try {
    const c: any = await customerList({ page: 1, page_size: 9999 })
    customerOptions.value = c?.list || []
    const a: any = await accountList({ page: 1, page_size: 9999 })
    accountOptions.value = a?.list || []
  } catch {}
}

onMounted(() => { loadOptions(); loadList() })
</script>

<template>
  <div class="page-container">
    <el-form :inline="true" :model="query" @submit.prevent>
      <el-form-item label="单号/客户">
        <el-input v-model="query.keyword" placeholder="请输入" clearable @keyup.enter="loadList" />
      </el-form-item>
      <el-form-item label="状态">
        <el-select v-model="query.status" placeholder="全部" clearable style="width: 140px">
          <el-option label="待审核" value="pending" />
          <el-option label="已审核" value="confirmed" />
          <el-option label="已作废" value="cancelled" />
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button type="primary" @click="loadList">查询</el-button>
        <el-button @click="resetQuery">重置</el-button>
      </el-form-item>
    </el-form>

    <div class="toolbar">
      <el-button type="primary" @click="openCreate">新增收款单</el-button>
    </div>

    <el-table :data="list" v-loading="loading" border stripe>
      <el-table-column prop="receipt_no" label="收款单号" width="180" />
      <el-table-column prop="customer_name" label="客户" width="160" />
      <el-table-column prop="account_name" label="收款账户" width="140" />
      <el-table-column prop="receipt_date" label="收款日期" width="120" />
      <el-table-column label="金额" width="110">
        <template #default="{ row }"><span style="color:#67c23a;font-weight:bold">+{{ parseFloat(row.amount ?? 0).toFixed(2) }}</span></template>
      </el-table-column>
      <el-table-column label="方式" width="100">
        <template #default="{ row }">{{ methodMap[row.receipt_method] || row.receipt_method }}</template>
      </el-table-column>
      <el-table-column label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="statusMap[row.status]?.type || 'info'">{{ statusMap[row.status]?.label || row.status }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="remark" label="备注" show-overflow-tooltip />
      <el-table-column prop="create_time" label="创建时间" width="170" />
      <el-table-column label="操作" fixed="right" width="120">
        <template #default="{ row }">
          <el-button plain size="small" type="success" @click="handleConfirm(row)" :disabled="row.status !== 'pending'">审核</el-button>
        </template>
      </el-table-column>
    </el-table>

    <el-pagination
      v-model:current-page="query.page" v-model:page-size="query.page_size"
      :total="total" :page-sizes="[10, 20, 50, 100]"
      layout="total, sizes, prev, pager, next, jumper"
      @current-change="loadList" @size-change="loadList"
      style="margin-top: 16px; justify-content: flex-end"
    />

    <el-dialog v-model="dialogVisible" title="新增收款单" width="560" destroy-on-close>
      <el-form :model="form" label-width="100px">
        <el-form-item label="客户" required>
          <el-select v-model="form.customer_id" placeholder="请选择" filterable style="width:100%">
            <el-option v-for="c in customerOptions" :key="c.id" :label="c.name" :value="c.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="收款账户" required>
          <el-select v-model="form.account_id" placeholder="请选择" style="width:100%">
            <el-option v-for="a in accountOptions" :key="a.id" :label="`${a.account_name} (余额:${parseFloat(a.balance ?? 0).toFixed(2)})`" :value="a.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="收款金额" required>
          <el-input-number v-model="form.amount" :min="0.01" :precision="2" :step="100" style="width:100%" />
        </el-form-item>
        <el-form-item label="收款日期" required>
          <el-date-picker v-model="form.receipt_date" type="date" value-format="YYYY-MM-DD" placeholder="请选择" style="width:100%" />
        </el-form-item>
        <el-form-item label="收款方式">
          <el-select v-model="form.receipt_method" style="width:100%">
            <el-option label="银行转账" value="bank" />
            <el-option label="现金" value="cash" />
            <el-option label="电汇" value="transfer" />
            <el-option label="其他" value="other" />
          </el-select>
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="form.remark" type="textarea" :rows="2" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitForm">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style lang="scss" scoped>
.page-container { background: #fff; padding: 16px; border-radius: 6px; .toolbar { margin: 12px 0; display: flex; gap: 8px; } }
</style>
