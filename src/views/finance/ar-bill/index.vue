<script setup lang="ts">
import { ref, reactive, computed, onMounted, h, nextTick } from 'vue'
import { ElMessage, ElTag } from 'element-plus'
import { Loading } from '@element-plus/icons-vue'
import { getArBillList } from '@/api/finance'
import { customerList } from '@/api/basic'
import type { TagMap } from '@/types/common/global'
import { exportToExcel } from '@/utils/export'
import type { ExportColumn } from '@/utils/export'
import { useTableWidth } from '@/composables/useTableWidth'
import { useAutoFillColumns } from '@/composables/useAutoFillColumns'
import { useTableHeight } from '@/composables/useTableHeight'
import { useTableScrollRestore } from '@/composables/useTableScrollRestore'

defineOptions({ name: 'FinanceArBill' })

const tableWidth = useTableWidth()
const list = ref<any[]>([])
const tableWrapperRef = ref<HTMLElement>()
const tableRef = ref<any>(null)
useTableScrollRestore(tableRef)
const tableHeight = useTableHeight(list, tableWrapperRef)
const total = ref(0)
const loading = ref(false)

// 客户下拉（虚拟滚动 + 分页 + 远程搜索）
const customerOptions = ref<any[]>([])
const customerPage = ref(1)
const customerPageSize = 50
const customerHasMore = ref(true)
const customerLoading = ref(false)
const customerAppending = ref(false)
const customerV2Options = computed(() =>
  customerOptions.value.map((c) => ({ value: c.id, label: c.name }))
)

const query = reactive({
  keyword: '',
  customer_id: undefined as number | undefined,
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
    if (query.customer_id) params.customer_id = query.customer_id
    const data: any = await getArBillList(params)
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
  query.customer_id = undefined
  query.status = ''
  query.page = 1
  loadList()
}

async function loadCustomer(keyword = '', append = false) {
  if (customerLoading.value || customerAppending.value) return
  if (!append) {
    customerPage.value = 1
    customerOptions.value = []
    customerHasMore.value = true
    customerLoading.value = true
  } else {
    customerAppending.value = true
  }
  if (!customerHasMore.value) {
    customerLoading.value = false
    customerAppending.value = false
    return
  }
  try {
    const data: any = await customerList({
      keyword,
      page: customerPage.value,
      page_size: customerPageSize,
      status: 1
    })
    const pageData: any[] = data?.list || data?.records || data || []
    customerOptions.value = append
      ? [...customerOptions.value, ...pageData]
      : pageData
    customerHasMore.value =
      customerPage.value * customerPageSize < (data?.total || 0)
    customerPage.value++
  } catch {
    customerOptions.value = append ? customerOptions.value : []
    customerHasMore.value = false
  } finally {
    customerLoading.value = false
    customerAppending.value = false
  }
}

function onCustomerRemoteSearch(q: string) {
  loadCustomer(q, false)
}

function onCustomerEndReached(direction: string) {
  if (direction !== 'bottom') return
  const scrollEl = document.querySelector(
    '.customer-select-v2-popper .el-vl__window'
  ) as HTMLElement | null
  const savedScrollTop = scrollEl?.scrollTop || 0
  loadCustomer('', true).then(() => {
    nextTick(() => {
      const el = document.querySelector(
        '.customer-select-v2-popper .el-vl__window'
      ) as HTMLElement | null
      if (el) el.scrollTop = savedScrollTop
    })
  })
}

// 选中客户后自动查询并回到第 1 页
function onCustomerFilterChange() {
  query.page = 1
  loadList()
}

const tableColumns = useAutoFillColumns(tableWidth, [
  {
    key: 'bill_no',
    dataKey: 'bill_no',
    title: '对账单号',
    width: 180,
    resizable: true
  },
  {
    key: 'customer_name',
    dataKey: 'customer_name',
    title: '客户',
    width: 160,
    resizable: true
  },
  {
    key: 'bill_date',
    dataKey: 'bill_date',
    title: '账单日期',
    width: 120,
    resizable: true
  },
  {
    key: 'total_amount',
    dataKey: 'total_amount',
    title: '应收总额',
    width: 120,
    resizable: true,
    cellRenderer: ({ rowData }: any) =>
      h('span', parseFloat(rowData.total_amount ?? 0).toFixed(2))
  },
  {
    key: 'received_amount',
    dataKey: 'received_amount',
    title: '已收金额',
    width: 120,
    resizable: true,
    cellRenderer: ({ rowData }: any) =>
      h('span', parseFloat(rowData.received_amount ?? 0).toFixed(2))
  },
  {
    key: 'balance_amount',
    dataKey: 'balance_amount',
    title: '未收余额',
    width: 120,
    resizable: true,
    cellRenderer: ({ rowData }: any) =>
      h(
        'span',
        { style: 'color:#e6a23c;font-weight:bold' },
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
  }
])

const exportColumns: ExportColumn[] = [
  { prop: 'bill_no', label: '对账单号' },
  { prop: 'customer_name', label: '客户' },
  { prop: 'bill_date', label: '账单日期' },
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
  if (query.customer_id) params.customer_id = query.customer_id
  const data: any = await getArBillList(params)
  const rows = data?.list || []
  exportToExcel(exportColumns, rows, '应收对账单')
  ElMessage.success('导出成功')
}

onMounted(() => {
  loadCustomer('')
  loadList()
})
</script>

<template>
  <div class="page-container">
    <el-form :inline="true" :model="query" @submit.prevent>
      <el-form-item label="单号/客户">
        <el-input
          v-model="query.keyword"
          placeholder="请输入"
          clearable
          @keyup.enter="loadList"
        />
      </el-form-item>
      <el-form-item label="客户">
        <el-select-v2
          v-model="query.customer_id"
          :options="customerV2Options"
          filterable
          remote
          remote-show-suffix
          clearable
          :loading="customerLoading"
          popper-class="customer-select-v2-popper"
          placeholder="全部"
          style="width: 180px"
          :remote-method="onCustomerRemoteSearch"
          @end-reached="onCustomerEndReached"
          @change="onCustomerFilterChange"
          @clear="onCustomerFilterChange"
        >
          <template #footer>
            <div
              v-if="customerAppending"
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
              v-else-if="!customerHasMore && customerOptions.length > 0"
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
  }
}
</style>

<style lang="scss">
.customer-select-v2-popper {
  z-index: 3000 !important;
}
</style>
