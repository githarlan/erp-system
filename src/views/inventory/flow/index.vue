<script setup lang="ts">
import { ref, reactive, onMounted, h } from 'vue'
import { ElMessage, ElTag } from 'element-plus'
import { getFlowList } from '@/api/inventory'
import type { TagMap } from '@/types/common/global'
import { exportToExcel } from '@/utils/export'
import type { ExportColumn } from '@/utils/export'
import { useTableWidth } from '@/composables/useTableWidth'
import { useAutoFillColumns } from '@/composables/useAutoFillColumns'
import { useTableHeight } from '@/composables/useTableHeight'
import { useTableScrollRestore } from '@/composables/useTableScrollRestore'

defineOptions({ name: 'InvStockFlow' })

const tableWidth = useTableWidth()
const list = ref<any[]>([])
const tableWrapperRef = ref<HTMLElement>()
const tableRef = ref<any>(null)
useTableScrollRestore(tableRef)
const tableHeight = useTableHeight(list, tableWrapperRef)
const total = ref(0)
const loading = ref(false)

const query = reactive({
  keyword: '',
  flow_type: '' as string,
  page: 1,
  page_size: 20
})

const flowTypeMap: TagMap = {
  purchase_in: { type: 'success', label: '采购入库' },
  sale_out: { type: 'danger', label: '销售出库' },
  stock_in: { type: 'primary', label: '盘盈入库' },
  stock_out: { type: 'warning', label: '盘亏出库' },
  stocktake: { type: 'info', label: '盘点' },
  adjust: { type: 'info', label: '调整' }
}

function resetQuery() {
  query.keyword = ''
  query.flow_type = ''
  query.page = 1
  query.page_size = 20
  loadList()
}

async function loadList() {
  loading.value = true
  try {
    const params: any = { page: query.page, page_size: query.page_size }
    if (query.keyword) params.keyword = query.keyword
    if (query.flow_type) params.flow_type = query.flow_type
    const data: any = await getFlowList(params)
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
  {
    key: 'create_time',
    dataKey: 'create_time',
    title: '时间',
    width: 170,
    resizable: true
  },
  {
    key: 'flow_type',
    dataKey: 'flow_type',
    title: '流水类型',
    width: 110,
    resizable: true,
    cellRenderer: ({ rowData }: any) =>
      h(
        ElTag,
        { type: flowTypeMap[rowData.flow_type]?.type || 'info' },
        () => flowTypeMap[rowData.flow_type]?.label || rowData.flow_type
      )
  },
  {
    key: 'biz_no',
    dataKey: 'biz_no',
    title: '业务单据号',
    width: 180,
    resizable: true
  },
  {
    key: 'material_code',
    dataKey: 'material_code',
    title: '物料编码',
    width: 140,
    resizable: true
  },
  {
    key: 'material_name',
    dataKey: 'material_name',
    title: '物料名称',
    width: 160,
    resizable: true
  },
  {
    key: 'change_qty',
    dataKey: 'change_qty',
    title: '变动数量',
    width: 110,
    resizable: true,
    cellRenderer: ({ rowData }: any) =>
      h(
        'span',
        {
          style: {
            color: (rowData.change_qty ?? 0) >= 0 ? '#67c23a' : '#f56c6c'
          }
        },
        `${(rowData.change_qty ?? 0) >= 0 ? '+' : ''}${parseFloat(
          rowData.change_qty ?? 0
        ).toFixed(2)}`
      )
  },
  {
    key: 'before_qty',
    dataKey: 'before_qty',
    title: '变动前',
    width: 100,
    resizable: true,
    cellRenderer: ({ rowData }: any) =>
      h('span', parseFloat(rowData.before_qty ?? 0).toFixed(2))
  },
  {
    key: 'after_qty',
    dataKey: 'after_qty',
    title: '变动后',
    width: 100,
    resizable: true,
    cellRenderer: ({ rowData }: any) =>
      h('span', parseFloat(rowData.after_qty ?? 0).toFixed(2))
  },
  {
    key: 'price',
    dataKey: 'price',
    title: '单价',
    width: 100,
    resizable: true,
    cellRenderer: ({ rowData }: any) =>
      h('span', parseFloat(rowData.price ?? 0).toFixed(2))
  },
  {
    key: 'amount',
    dataKey: 'amount',
    title: '金额',
    width: 110,
    resizable: true,
    cellRenderer: ({ rowData }: any) =>
      h('span', parseFloat(rowData.amount ?? 0).toFixed(2))
  },
  {
    key: 'remark',
    dataKey: 'remark',
    title: '备注',
    width: 160,
    resizable: true
  }
])

const exportColumns: ExportColumn[] = [
  { prop: 'create_time', label: '时间' },
  {
    prop: 'flow_type',
    label: '流水类型',
    formatter: (_r, v) => flowTypeMap[v]?.label || v
  },
  { prop: 'biz_no', label: '业务单据号' },
  { prop: 'material_code', label: '物料编码' },
  { prop: 'material_name', label: '物料名称' },
  {
    prop: 'change_qty',
    label: '变动数量',
    formatter: (_r, v) => {
      const n = parseFloat(v ?? 0)
      return `${n >= 0 ? '+' : ''}${n.toFixed(2)}`
    }
  },
  {
    prop: 'before_qty',
    label: '变动前',
    formatter: (_r, v) => parseFloat(v ?? 0).toFixed(2)
  },
  {
    prop: 'after_qty',
    label: '变动后',
    formatter: (_r, v) => parseFloat(v ?? 0).toFixed(2)
  },
  {
    prop: 'price',
    label: '单价',
    formatter: (_r, v) => parseFloat(v ?? 0).toFixed(2)
  },
  {
    prop: 'amount',
    label: '金额',
    formatter: (_r, v) => parseFloat(v ?? 0).toFixed(2)
  },
  { prop: 'remark', label: '备注' }
]

async function exportExcel() {
  const params: any = { page: 1, page_size: 99999 }
  if (query.keyword) params.keyword = query.keyword
  if (query.flow_type) params.flow_type = query.flow_type
  const data: any = await getFlowList(params)
  const rows = data?.list || data?.records || data || []
  exportToExcel(exportColumns, rows, '库存流水')
  ElMessage.success('导出成功')
}

onMounted(() => {
  loadList()
})
</script>

<template>
  <div class="page-container">
    <el-form :inline="true" :model="query" @submit.prevent>
      <el-form-item label="物料编码/名称">
        <el-input
          v-model="query.keyword"
          placeholder="请输入"
          clearable
          @keyup.enter="loadList"
        />
      </el-form-item>
      <el-form-item label="流水类型">
        <el-select
          v-model="query.flow_type"
          placeholder="全部"
          clearable
          style="width: 140px"
        >
          <el-option label="采购入库" value="purchase_in" />
          <el-option label="销售出库" value="sale_out" />
          <el-option label="盘盈入库" value="stock_in" />
          <el-option label="盘亏出库" value="stock_out" />
          <el-option label="盘点" value="stocktake" />
          <el-option label="调整" value="adjust" />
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
    display: flex;
    gap: 8px;
  }
}
</style>
