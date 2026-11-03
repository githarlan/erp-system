<script setup lang="ts">
import { ref, reactive, computed, onMounted, markRaw, h } from 'vue'
import { ElMessage, ElMessageBox, ElButton } from 'element-plus'
import { Delete } from '@element-plus/icons-vue'
import { getStockList, adjustStock } from '@/api/inventory'
import { exportToExcel } from '@/utils/export'
import type { ExportColumn } from '@/utils/export'
import { useTableWidth } from '@/composables/useTableWidth'
import { useAutoFillColumns } from '@/composables/useAutoFillColumns'
import { useTableHeight } from '@/composables/useTableHeight'
import { useActionColWidth } from '@/composables/useActionColWidth'
import { useTableScrollRestore } from '@/composables/useTableScrollRestore'

defineOptions({ name: 'InvStock' })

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

const query = reactive({
  keyword: '',
  page: 1,
  page_size: 20
})

const form = reactive({
  material_id: undefined as number | undefined,
  material_code: '',
  material_name: '',
  qty: 0,
  price: 0,
  remark: ''
})

function resetQuery() {
  query.keyword = ''
  query.page = 1
  query.page_size = 20
  loadList()
}

async function loadList() {
  loading.value = true
  try {
    const params: any = { page: query.page, page_size: query.page_size }
    if (query.keyword) params.keyword = query.keyword
    const data: any = await getStockList(params)
    list.value = data?.list || data?.records || data || []
    total.value = data?.total || list.value.length
  } catch {
    list.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function openAdjust(row: any) {
  form.material_id = row.material_id ?? row.id
  form.material_code = row.material_code || row.code || ''
  form.material_name = row.material_name || row.name || ''
  form.qty = 0
  form.price = row.cost_price ?? row.price ?? 0
  form.remark = ''
  dialogVisible.value = true
}

async function submitAdjust() {
  if (!form.material_id) {
    ElMessage.warning('物料信息缺失')
    return
  }
  const adjustQty = parseFloat(String(form.qty))
  if (!adjustQty) {
    ElMessage.warning('请输入调整数量（不能为0，正数入库、负数出库）')
    return
  }
  saving.value = true
  try {
    await ElMessageBox.confirm(
      `确定调整库存吗？${
        form.qty > 0
          ? `将入库 ${form.qty}`
          : form.qty < 0
            ? `将出库 ${Math.abs(form.qty)}`
            : ''
      }`,
      '提示',
      {
        type: 'warning',
        customClass: 'delete-message-box'
      }
    )
    await adjustStock({
      material_id: form.material_id,
      quantity: parseFloat(String(form.qty)) || 0,
      unit_price: parseFloat(String(form.price)) || 0,
      remark: form.remark || undefined
    })
    ElMessage.success('操作成功')
    dialogVisible.value = false
    loadList()
  } catch {
    // handled or cancel
  } finally {
    saving.value = false
  }
}

const _rawColumns: any[] = [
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
    width: 180,
    resizable: true
  },
  { key: 'spec', dataKey: 'spec', title: '规格', width: 140, resizable: true },
  { key: 'unit', dataKey: 'unit', title: '单位', width: 80, resizable: true },
  {
    key: 'quantity',
    dataKey: 'quantity',
    title: '当前库存',
    width: 110,
    resizable: true,
    cellRenderer: ({ rowData }: any) =>
      h(
        'span',
        { style: (rowData.quantity ?? 0) <= 0 ? { color: '#f56c6c' } : {} },
        parseFloat(rowData.quantity ?? 0).toFixed(2)
      )
  },
  {
    key: 'cost_price',
    dataKey: 'cost_price',
    title: '成本价',
    width: 100,
    resizable: true,
    cellRenderer: ({ rowData }: any) =>
      h('span', parseFloat(rowData.cost_price ?? 0).toFixed(2))
  },
  {
    key: 'total_cost',
    dataKey: 'total_cost',
    title: '库存金额',
    width: 110,
    resizable: true,
    cellRenderer: ({ rowData }: any) =>
      h('span', parseFloat(rowData.total_cost ?? 0).toFixed(2))
  },
  {
    key: 'last_update_time',
    dataKey: 'last_update_time',
    title: '最后更新时间',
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
          { link: true, type: 'warning', onClick: () => openAdjust(rowData) },
          () => '调整库存'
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
  { prop: 'material_code', label: '物料编码' },
  { prop: 'material_name', label: '物料名称' },
  { prop: 'spec', label: '规格' },
  { prop: 'unit', label: '单位' },
  {
    prop: 'quantity',
    label: '当前库存',
    formatter: (_r, v) => parseFloat(v ?? 0).toFixed(2)
  },
  {
    prop: 'cost_price',
    label: '成本价',
    formatter: (_r, v) => parseFloat(v ?? 0).toFixed(2)
  },
  {
    prop: 'total_cost',
    label: '库存金额',
    formatter: (_r, v) => parseFloat(v ?? 0).toFixed(2)
  },
  { prop: 'last_update_time', label: '最后更新时间' }
]

async function exportExcel() {
  const params: any = { page: 1, page_size: 99999 }
  if (query.keyword) params.keyword = query.keyword
  const data: any = await getStockList(params)
  const rows = data?.list || data?.records || data || []
  exportToExcel(exportColumns, rows, '库存列表')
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

    <el-dialog v-model="dialogVisible" title="调整库存" width="500">
      <el-form label-width="100px">
        <el-form-item label="物料编码">
          <el-input :model-value="form.material_code" disabled />
        </el-form-item>
        <el-form-item label="物料名称">
          <el-input :model-value="form.material_name" disabled />
        </el-form-item>
        <el-form-item label="数量" required>
          <el-input-number
            v-model="form.qty"
            :precision="2"
            style="width: 100%"
          />
          <div style="font-size: 12px; color: #909399; margin-top: 4px">
            正数为入库，负数为出库
          </div>
        </el-form-item>
        <el-form-item label="单价">
          <el-input-number
            v-model="form.price"
            :min="0"
            :precision="2"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="form.remark" type="textarea" :rows="2" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitAdjust"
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
.delete-message-box {
  .el-message-box__status {
    color: #f56c6c;
    font-size: 24px;
  }
  .el-message-box__container {
    gap: 8px;
  }
}
</style>
