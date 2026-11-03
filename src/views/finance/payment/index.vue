<script setup lang="ts">
import { ref, reactive, computed, onMounted, h, nextTick } from 'vue'
import { ElMessage, ElMessageBox, ElTag, ElButton } from 'element-plus'
import { Loading } from '@element-plus/icons-vue'
import { getPaymentList, createPayment, confirmPayment } from '@/api/finance'
import { supplierList, accountList } from '@/api/basic'
import type { TagMap } from '@/types/common/global'
import { exportToExcel } from '@/utils/export'
import type { ExportColumn } from '@/utils/export'
import { useTableWidth } from '@/composables/useTableWidth'
import { useAutoFillColumns } from '@/composables/useAutoFillColumns'
import { useTableHeight } from '@/composables/useTableHeight'
import { useActionColWidth } from '@/composables/useActionColWidth'
import { useTableScrollRestore } from '@/composables/useTableScrollRestore'

defineOptions({ name: 'FinancePayment' })

const tableWidth = useTableWidth()
const list = ref<any[]>([])
const actionColWidth = useActionColWidth(list, (_row) => 1)
const tableWrapperRef = ref<HTMLElement>()
const tableRef = ref<any>(null)
useTableScrollRestore(tableRef)
const tableHeight = useTableHeight(list, tableWrapperRef)
const total = ref(0)
const loading = ref(false)
const saving = ref(false)
const dialogVisible = ref(false)

// 供应商下拉（虚拟滚动 + 分页）
const supplierOptions = ref<any[]>([])
const supplierPage = ref(1)
const supplierPageSize = 50
const supplierHasMore = ref(true)
const supplierLoading = ref(false)
const supplierAppending = ref(false)
const supplierV2Options = computed(() =>
  supplierOptions.value.map((m) => ({ value: m.id, label: m.name }))
)

// 账户下拉（虚拟滚动 + 分页）
const accountOptions = ref<any[]>([])
const accountPage = ref(1)
const accountPageSize = 50
const accountHasMore = ref(true)
const accountLoading = ref(false)
const accountAppending = ref(false)
const accountV2Options = computed(() =>
  accountOptions.value.map((a) => ({
    value: a.id,
    label: `${a.account_name} (余额:${parseFloat(a.balance ?? 0).toFixed(2)})`
  }))
)

const query = reactive({
  keyword: '',
  supplier_id: undefined as number | undefined,
  status: '',
  page: 1,
  page_size: 20
})

const form = reactive({
  supplier_id: undefined as number | undefined,
  account_id: undefined as number | undefined,
  amount: 0,
  payment_date: '',
  payment_method: 'bank',
  remark: ''
})

const statusMap: TagMap = {
  pending: { type: 'warning', label: '待审核' },
  confirmed: { type: 'success', label: '已审核' },
  cancelled: { type: 'info', label: '已作废' }
}

const methodMap: Record<string, string> = {
  bank: '银行转账',
  cash: '现金',
  transfer: '电汇',
  other: '其他'
}

function resetForm() {
  form.supplier_id = undefined
  form.account_id = undefined
  form.amount = 0
  form.payment_date = ''
  form.payment_method = 'bank'
  form.remark = ''
}

function resetQuery() {
  query.keyword = ''
  query.supplier_id = undefined
  query.status = ''
  query.page = 1
  loadList()
}

async function loadList() {
  loading.value = true
  try {
    const params: any = { page: query.page, page_size: query.page_size }
    if (query.keyword) params.keyword = query.keyword
    if (query.status) params.status = query.status
    if (query.supplier_id) params.supplier_id = query.supplier_id
    const data: any = await getPaymentList(params)
    list.value = data?.list || []
    total.value = data?.total || 0
  } catch {
    list.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function openCreate() {
  resetForm()
  form.payment_date = new Date().toISOString().slice(0, 10)
  loadSupplier('', false)
  loadAccount('', false)
  dialogVisible.value = true
}

async function submitForm() {
  if (!form.supplier_id) {
    ElMessage.warning('请选择供应商')
    return
  }
  if (!form.account_id) {
    ElMessage.warning('请选择付款账户')
    return
  }
  const amount = parseFloat(String(form.amount)) || 0
  if (amount <= 0) {
    ElMessage.warning('付款金额必须大于 0')
    return
  }
  if (!form.payment_date) {
    ElMessage.warning('请选择付款日期')
    return
  }
  saving.value = true
  try {
    await createPayment({ ...form })
    ElMessage.success('创建成功')
    dialogVisible.value = false
    loadList()
  } catch {
  } finally {
    saving.value = false
  }
}

async function handleConfirm(row: any) {
  try {
    await ElMessageBox.confirm(
      `确定审核该付款单吗？审核后将扣减账户余额 ${parseFloat(row.amount).toFixed(2)}。`,
      '提示',
      {
        type: 'warning'
      }
    )
    await confirmPayment(row.id)
    ElMessage.success('审核成功')
    loadList()
  } catch {}
}

async function loadSupplier(keyword = '', append = false) {
  if (supplierLoading.value || supplierAppending.value) return
  if (!append) {
    supplierPage.value = 1
    supplierOptions.value = []
    supplierHasMore.value = true
    supplierLoading.value = true
  } else {
    supplierAppending.value = true
  }
  if (!supplierHasMore.value) {
    supplierLoading.value = false
    supplierAppending.value = false
    return
  }
  try {
    const data: any = await supplierList({
      keyword,
      page: supplierPage.value,
      page_size: supplierPageSize,
      status: 1
    })
    const pageData: any[] = data?.list || data?.records || data || []
    supplierOptions.value = append
      ? [...supplierOptions.value, ...pageData]
      : pageData
    supplierHasMore.value =
      supplierPage.value * supplierPageSize < (data?.total || 0)
    supplierPage.value++
  } catch {
    supplierOptions.value = append ? supplierOptions.value : []
    supplierHasMore.value = false
  } finally {
    supplierLoading.value = false
    supplierAppending.value = false
  }
}
function onSupplierRemoteSearch(query: string) {
  loadSupplier(query, false)
}
function onSupplierEndReached(direction: string) {
  if (direction !== 'bottom') return
  const scrollEl = document.querySelector(
    '.supplier-select-v2-popper .el-vl__window'
  ) as HTMLElement | null
  const savedScrollTop = scrollEl?.scrollTop || 0
  loadSupplier('', true).then(() => {
    nextTick(() => {
      const el = document.querySelector(
        '.supplier-select-v2-popper .el-vl__window'
      ) as HTMLElement | null
      if (el) el.scrollTop = savedScrollTop
    })
  })
}

async function loadAccount(keyword = '', append = false) {
  if (accountLoading.value || accountAppending.value) return
  if (!append) {
    accountPage.value = 1
    accountOptions.value = []
    accountHasMore.value = true
    accountLoading.value = true
  } else {
    accountAppending.value = true
  }
  if (!accountHasMore.value) {
    accountLoading.value = false
    accountAppending.value = false
    return
  }
  try {
    const data: any = await accountList({
      keyword,
      page: accountPage.value,
      page_size: accountPageSize,
      status: 1
    })
    const pageData: any[] = data?.list || data?.records || data || []
    accountOptions.value = append
      ? [...accountOptions.value, ...pageData]
      : pageData
    accountHasMore.value =
      accountPage.value * accountPageSize < (data?.total || 0)
    accountPage.value++
  } catch {
    accountOptions.value = append ? accountOptions.value : []
    accountHasMore.value = false
  } finally {
    accountLoading.value = false
    accountAppending.value = false
  }
}
function onAccountRemoteSearch(query: string) {
  loadAccount(query, false)
}
function onAccountEndReached(direction: string) {
  if (direction !== 'bottom') return
  const scrollEl = document.querySelector(
    '.account-select-v2-popper .el-vl__window'
  ) as HTMLElement | null
  const savedScrollTop = scrollEl?.scrollTop || 0
  loadAccount('', true).then(() => {
    nextTick(() => {
      const el = document.querySelector(
        '.account-select-v2-popper .el-vl__window'
      ) as HTMLElement | null
      if (el) el.scrollTop = savedScrollTop
    })
  })
}

function canConfirm(row: any) {
  return row.status === 'pending'
}

const _rawColumns: any[] = [
  {
    key: 'payment_no',
    dataKey: 'payment_no',
    title: '付款单号',
    width: 180,
    resizable: true
  },
  {
    key: 'supplier_name',
    dataKey: 'supplier_name',
    title: '供应商',
    width: 160,
    resizable: true
  },
  {
    key: 'account_name',
    dataKey: 'account_name',
    title: '付款账户',
    width: 140,
    resizable: true
  },
  {
    key: 'payment_date',
    dataKey: 'payment_date',
    title: '付款日期',
    width: 120,
    resizable: true
  },
  {
    key: 'amount',
    dataKey: 'amount',
    title: '金额',
    width: 110,
    resizable: true,
    cellRenderer: ({ rowData }: any) =>
      h(
        'span',
        { style: 'color:#f56c6c;font-weight:bold' },
        '-' + parseFloat(rowData.amount ?? 0).toFixed(2)
      )
  },
  {
    key: 'payment_method',
    dataKey: 'payment_method',
    title: '方式',
    width: 100,
    resizable: true,
    cellRenderer: ({ rowData }: any) =>
      h('span', methodMap[rowData.payment_method] || rowData.payment_method)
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
  {
    key: 'remark',
    dataKey: 'remark',
    title: '备注',
    width: 200,
    resizable: true
  },
  {
    key: 'create_time',
    dataKey: 'create_time',
    title: '创建时间',
    width: 170,
    resizable: true
  },
  {
    key: 'actions',
    dataKey: 'actions',
    title: '操作',
    fixed: 'right',
    resizable: true,
    cellRenderer: ({ rowData }: any) =>
      h('div', { class: 'table-actions' }, [
        h(
          ElButton,
          {
            link: true,
            type: 'success',
            disabled: !canConfirm(rowData),
            onClick: () => handleConfirm(rowData)
          },
          () => '审核'
        )
      ])
  }
]

const tableColumns = useAutoFillColumns(tableWidth, computed(() =>
  _rawColumns.map((c: any) =>
    c.key === 'actions' || c.key === 'action'
      ? { ...c, width: actionColWidth.value }
      : c
  )
))

const exportColumns: ExportColumn[] = [
  { prop: 'payment_no', label: '付款单号' },
  { prop: 'supplier_name', label: '供应商' },
  { prop: 'account_name', label: '付款账户' },
  { prop: 'payment_date', label: '付款日期' },
  {
    prop: 'amount',
    label: '金额',
    formatter: (_r, v) => parseFloat(v ?? 0).toFixed(2)
  },
  {
    prop: 'payment_method',
    label: '方式',
    formatter: (_r, v) => methodMap[v] || v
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
  const data: any = await getPaymentList(params)
  const rows = data?.list || []
  exportToExcel(exportColumns, rows, '付款单')
  ElMessage.success('导出成功')
}

onMounted(() => {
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
      <el-form-item label="状态">
        <el-select
          v-model="query.status"
          placeholder="全部"
          clearable
          style="width: 140px"
        >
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
      <el-button type="primary" @click="openCreate">新增付款单</el-button>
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

    <el-dialog
      v-model="dialogVisible"
      title="新增付款单"
      width="560"
      destroy-on-close
    >
      <el-form :model="form" label-width="100px">
        <el-form-item label="供应商" required>
          <el-select-v2
            v-model="form.supplier_id"
            :options="supplierV2Options"
            filterable
            remote
            remote-show-suffix
            clearable
            :loading="supplierLoading"
            popper-class="supplier-select-v2-popper"
            placeholder="请选择"
            style="width: 100%"
            :remote-method="onSupplierRemoteSearch"
            @end-reached="onSupplierEndReached"
          >
            <template #footer>
              <div
                v-if="supplierAppending"
                style="
                  padding: 8px 0;
                  text-align: center;
                  color: #909399;
                  font-size: 13px;
                "
              >
                <el-icon class="is-loading" style="vertical-align: middle"
                  ><Loading
                /></el-icon>
                <span style="margin-left: 6px">加载中...</span>
              </div>
              <div
                v-else-if="!supplierHasMore && supplierOptions.length > 0"
                style="
                  padding: 8px 0;
                  text-align: center;
                  color: #c0c4cc;
                  font-size: 13px;
                "
              >
                没有更多了
              </div>
            </template>
          </el-select-v2>
        </el-form-item>
        <el-form-item label="付款账户" required>
          <el-select-v2
            v-model="form.account_id"
            :options="accountV2Options"
            filterable
            remote
            remote-show-suffix
            clearable
            :loading="accountLoading"
            popper-class="account-select-v2-popper"
            placeholder="请选择"
            style="width: 100%"
            :remote-method="onAccountRemoteSearch"
            @end-reached="onAccountEndReached"
          >
            <template #footer>
              <div
                v-if="accountAppending"
                style="
                  padding: 8px 0;
                  text-align: center;
                  color: #909399;
                  font-size: 13px;
                "
              >
                <el-icon class="is-loading" style="vertical-align: middle"
                  ><Loading
                /></el-icon>
                <span style="margin-left: 6px">加载中...</span>
              </div>
              <div
                v-else-if="!accountHasMore && accountOptions.length > 0"
                style="
                  padding: 8px 0;
                  text-align: center;
                  color: #c0c4cc;
                  font-size: 13px;
                "
              >
                没有更多了
              </div>
            </template>
          </el-select-v2>
        </el-form-item>
        <el-form-item label="付款金额" required>
          <el-input-number
            v-model="form.amount"
            :min="0.01"
            :precision="2"
            :step="100"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="付款日期" required>
          <el-date-picker
            v-model="form.payment_date"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="请选择"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="付款方式">
          <el-select v-model="form.payment_method" style="width: 100%">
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
        <el-button type="primary" :loading="saving" @click="submitForm"
          >确定</el-button
        >
      </template>
    </el-dialog>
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

<style lang="scss">
.supplier-select-v2-popper,
.account-select-v2-popper {
  z-index: 3000 !important;
}
</style>
