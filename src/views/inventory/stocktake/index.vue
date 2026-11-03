<script setup lang="ts">
import { ref, reactive, computed, onMounted, markRaw, h, nextTick } from 'vue'
import { ElMessage, ElMessageBox, ElTag, ElButton } from 'element-plus'
import { Delete, Loading } from '@element-plus/icons-vue'
import {
  getStocktakeList,
  getStocktakeShow,
  createStocktake,
  updateStocktake,
  deleteStocktake,
  confirmStocktake,
  cancelStocktake,
  getStockList
} from '@/api/inventory'
import { materialList } from '@/api/basic'
import type { TagMap } from '@/types/common/global'
import type { StocktakeItem } from '@/types/inventory/stocktake'
import { exportToExcel } from '@/utils/export'
import type { ExportColumn } from '@/utils/export'
import { useTableWidth } from '@/composables/useTableWidth'
import { useAutoFillColumns } from '@/composables/useAutoFillColumns'
import { useTableHeight } from '@/composables/useTableHeight'
import { useActionColWidth } from '@/composables/useActionColWidth'
import { useTableScrollRestore } from '@/composables/useTableScrollRestore'

defineOptions({ name: 'InvStocktake' })

const tableWidth = useTableWidth()
const list = ref<any[]>([])
const actionColWidth = useActionColWidth(list, (_row) => 4)
const tableWrapperRef = ref<HTMLElement>()
const tableRef = ref<any>(null)
useTableScrollRestore(tableRef)
const tableHeight = useTableHeight(list, tableWrapperRef)
const total = ref(0)
const loading = ref(false)
const saving = ref(false)
const dialogVisible = ref(false)
const dialogTitle = ref('')
const dialogType = ref<'create' | 'edit'>('create')

const materialOptions = ref<any[]>([])
const materialPage = ref(1)
const materialPageSize = 50
const materialHasMore = ref(true)
const materialLoading = ref(false)
const materialAppending = ref(false)
const stockMap = ref<Record<number, number>>({}) // material_id -> qty

const materialV2Options = computed(() =>
  materialOptions.value.map((m) => ({
    value: m.id,
    label: m.code ? `${m.code} - ${m.name}` : m.name
  }))
)

function getMaterialLabel(id: number | string | undefined): string {
  if (id === undefined || id === null || id === '') return ''
  return materialV2Options.value.find((o) => o.value === id)?.label || ''
}

const query = reactive({
  keyword: '',
  status: '' as string,
  page: 1,
  page_size: 20
})

const form = reactive({
  id: undefined as number | undefined,
  stocktake_date: '',
  remark: '',
  items: [] as StocktakeItem[]
})

const statusMap: TagMap = {
  pending: { type: 'info', label: '待审核' },
  confirmed: { type: 'success', label: '已确认' },
  cancelled: { type: 'danger', label: '已作废' }
}

function resetForm() {
  form.id = undefined
  form.stocktake_date = ''
  form.remark = ''
  form.items = []
}

function resetQuery() {
  query.keyword = ''
  query.status = ''
  query.page = 1
  query.page_size = 20
  loadList()
}

function calcDiff(idx: number) {
  const it = form.items[idx]
  it.system_qty = parseFloat(String(it.system_qty)) || 0
  it.actual_qty = parseFloat(String(it.actual_qty)) || 0
  it.unit_price = parseFloat(String(it.unit_price)) || 0
  it.diff_qty = parseFloat((it.actual_qty - it.system_qty).toFixed(2))
  it.diff_amount = parseFloat((it.diff_qty * it.unit_price).toFixed(2))
}

const totalDiffAmount = computed(() => {
  let sum = 0
  form.items.forEach((i) => {
    const diff = (i.actual_qty || 0) - (i.system_qty || 0)
    sum += diff * (i.unit_price || 0)
  })
  return sum.toFixed(2)
})

function addItem() {
  form.items.push({
    material_id: '' as number | string,
    system_qty: 0,
    actual_qty: 0,
    unit_price: 0
  })
}

function removeItem(idx: number) {
  form.items.splice(idx, 1)
}

function onMaterialChange(idx: number) {
  const mat = materialOptions.value.find(
    (m) => m.id === form.items[idx].material_id
  )
  if (mat) {
    form.items[idx].material_name = mat.name
    if (!form.items[idx].unit_price) {
      form.items[idx].unit_price = mat.price || 0
    }
    // 从 stockMap 查库存
    const qty = stockMap.value[mat.id]
    if (qty !== undefined) {
      form.items[idx].system_qty = qty
    }
    calcDiff(idx)
  }
}

async function loadMaterial(keyword = '', append = false) {
  if (materialLoading.value || materialAppending.value) return
  if (!append) {
    materialPage.value = 1
    materialOptions.value = []
    materialHasMore.value = true
    materialLoading.value = true
  } else {
    materialAppending.value = true
  }
  if (!materialHasMore.value) {
    materialLoading.value = false
    materialAppending.value = false
    return
  }
  try {
    const data: any = await materialList({
      keyword,
      page: materialPage.value,
      page_size: materialPageSize,
      status: 1
    })
    const pageData: any[] = data?.list || data?.records || data || []
    materialOptions.value = append
      ? [...materialOptions.value, ...pageData]
      : pageData
    materialHasMore.value =
      materialPage.value * materialPageSize < (data?.total || 0)
    materialPage.value++
  } catch {
    materialOptions.value = append ? materialOptions.value : []
    materialHasMore.value = false
  } finally {
    materialLoading.value = false
    materialAppending.value = false
  }
}

function onMaterialRemoteSearch(query: string) {
  loadMaterial(query, false)
}

function onMaterialEndReached(direction: string) {
  if (direction !== 'bottom') return
  const scrollEl = document.querySelector(
    '.material-select-v2-popper .el-vl__window'
  ) as HTMLElement | null
  const savedScrollTop = scrollEl?.scrollTop || 0
  loadMaterial('', true).then(() => {
    nextTick(() => {
      const el = document.querySelector(
        '.material-select-v2-popper .el-vl__window'
      ) as HTMLElement | null
      if (el) el.scrollTop = savedScrollTop
    })
  })
}

async function loadStockMap() {
  try {
    const data: any = await getStockList({ page: 1, page_size: 9999 })
    const rows: any[] = data?.list || data?.records || data || []
    const map: Record<number, number> = {}
    rows.forEach((r) => {
      const mid = r.material_id ?? r.id
      if (mid !== undefined) {
        map[mid] = parseFloat(r.qty ?? 0) || 0
      }
    })
    stockMap.value = map
  } catch {
    stockMap.value = {}
  }
}

async function loadList() {
  loading.value = true
  try {
    const params: any = { page: query.page, page_size: query.page_size }
    if (query.keyword) params.keyword = query.keyword
    if (query.status) params.status = query.status
    const data: any = await getStocktakeList(params)
    list.value = data?.list || data?.records || data || []
    total.value = data?.total || list.value.length
  } catch {
    list.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function openCreate() {
  dialogType.value = 'create'
  dialogTitle.value = '新增库存盘点'
  resetForm()
  addItem()
  loadMaterial('')
  dialogVisible.value = true
}

async function openEdit(row: any) {
  dialogType.value = 'edit'
  dialogTitle.value = '编辑库存盘点'
  try {
    const data: any = await getStocktakeShow(row.id)
    Object.assign(form, {
      id: data?.id ?? row.id,
      stocktake_date: data?.stocktake_date ?? row.stocktake_date,
      remark: data?.remark ?? row.remark ?? ''
    })
    const rawItems: any[] = data?.items || []
    form.items = rawItems.map((it) => ({
      id: it.id,
      material_id: it.material_id,
      material_name: it.material_name,
      system_qty: it.system_qty,
      actual_qty: it.actual_qty,
      unit_price: it.unit_price,
      diff_qty: parseFloat(
        ((it.actual_qty || 0) - (it.system_qty || 0)).toFixed(2)
      ),
      diff_amount: parseFloat(
        (
          ((it.actual_qty || 0) - (it.system_qty || 0)) *
          (it.unit_price || 0)
        ).toFixed(2)
      )
    }))
    if (form.items.length === 0) addItem()
  } catch {
    resetForm()
    addItem()
  }
  dialogVisible.value = true
}

async function submitForm() {
  if (!form.stocktake_date) {
    ElMessage.warning('请选择盘点日期')
    return
  }
  const validRows = form.items.filter((it) => it.material_id)
  if (validRows.length === 0) {
    ElMessage.warning('请至少添加一条盘点明细')
    return
  }
  for (const it of validRows) {
    const actual = parseFloat(String(it.actual_qty))
    if (isNaN(actual) || actual < 0) {
      ElMessage.warning(`物料「${it.material_name || ''}」实盘数量不能小于 0`)
      return
    }
  }
  saving.value = true
  try {
    const itemsPayload = validRows.map((it) => ({
      id: it.id,
      material_id: Number(it.material_id),
      system_qty: parseFloat(String(it.system_qty)) || 0,
      actual_qty: parseFloat(String(it.actual_qty)) || 0,
      unit_price: parseFloat(String(it.unit_price)) || 0
    }))
    const payload = {
      id: form.id,
      stocktake_date: form.stocktake_date,
      remark: form.remark || undefined,
      items: itemsPayload
    }
    if (dialogType.value === 'create') {
      await createStocktake(payload)
    } else {
      await updateStocktake(payload)
    }
    ElMessage.success('操作成功')
    dialogVisible.value = false
    loadList()
  } catch {
    // handled
  } finally {
    saving.value = false
  }
}

async function handleDelete(row: any) {
  try {
    await ElMessageBox.confirm('确定删除该库存盘点单吗？', '提示', {
      type: 'error',
      icon: markRaw(Delete),
      customClass: 'delete-message-box'
    })
    await deleteStocktake(row.id)
    ElMessage.success('操作成功')
    loadList()
  } catch {
    // cancel
  }
}

async function handleConfirm(row: any) {
  try {
    await ElMessageBox.confirm(
      '确定确认该盘点单吗？确认后将自动调整库存数量。',
      '提示',
      {
        type: 'warning',
        customClass: 'delete-message-box'
      }
    )
    await confirmStocktake(row.id)
    ElMessage.success('操作成功')
    loadList()
  } catch {
    // cancel
  }
}

async function handleCancel(row: any) {
  try {
    await ElMessageBox.confirm('确定作废该盘点单吗？', '提示', {
      type: 'error',
      icon: markRaw(Delete),
      customClass: 'delete-message-box'
    })
    await cancelStocktake(row.id)
    ElMessage.success('操作成功')
    loadList()
  } catch {
    // cancel
  }
}

function canEdit(row: any) {
  return row.status === 'pending'
}
function canDelete(row: any) {
  return row.status === 'pending' || row.status === 'cancelled'
}
function canConfirm(row: any) {
  return row.status === 'pending'
}
function canCancel(row: any) {
  return row.status === 'pending'
}

const _rawColumns: any[] = [
  {
    key: 'stocktake_no',
    dataKey: 'stocktake_no',
    title: '盘点单号',
    width: 180,
    resizable: true
  },
  {
    key: 'stocktake_date',
    dataKey: 'stocktake_date',
    title: '盘点日期',
    width: 120,
    resizable: true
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
    width: 160,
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
            type: 'primary',
            disabled: !canEdit(rowData),
            onClick: () => openEdit(rowData)
          },
          () => '编辑'
        ),
        h(
          ElButton,
          {
            link: true,
            type: 'danger',
            disabled: !canDelete(rowData),
            onClick: () => handleDelete(rowData)
          },
          () => '删除'
        ),
        h(
          ElButton,
          {
            link: true,
            type: 'success',
            disabled: !canConfirm(rowData),
            onClick: () => handleConfirm(rowData)
          },
          () => '确认'
        ),
        h(
          ElButton,
          {
            link: true,
            type: 'warning',
            disabled: !canCancel(rowData),
            onClick: () => handleCancel(rowData)
          },
          () => '作废'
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
  { prop: 'stocktake_no', label: '盘点单号' },
  { prop: 'stocktake_date', label: '盘点日期' },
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
  const data: any = await getStocktakeList(params)
  const rows = data?.list || data?.records || data || []
  exportToExcel(exportColumns, rows, '库存盘点')
  ElMessage.success('导出成功')
}

onMounted(async () => {
  await loadStockMap()
  loadList()
})
</script>

<template>
  <div class="page-container">
    <el-form :inline="true" :model="query" @submit.prevent>
      <el-form-item label="盘点单号">
        <el-input
          v-model="query.keyword"
          placeholder="请输入单号"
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
          <el-option label="已确认" value="confirmed" />
          <el-option label="已作废" value="cancelled" />
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button type="primary" @click="loadList">查询</el-button>
        <el-button @click="resetQuery">重置</el-button>
      </el-form-item>
    </el-form>

    <div class="toolbar">
      <el-button type="primary" @click="openCreate">新增</el-button>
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
      :title="dialogTitle"
      width="800"
      destroy-on-close
    >
      <el-form :model="form" label-width="100px">
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="盘点日期" required>
              <el-date-picker
                v-model="form.stocktake_date"
                type="date"
                value-format="YYYY-MM-DD"
                placeholder="请选择"
                style="width: 100%"
              />
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="备注">
              <el-input v-model="form.remark" type="textarea" :rows="2" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item label="盘点明细">
          <div style="width: 100%">
            <el-table :data="form.items" border size="small">
              <el-table-column label="物料" width="180">
                <template #default="{ $index }">
                  <el-select-v2
                    v-model="form.items[$index].material_id"
                    :options="materialV2Options"
                    filterable
                    remote
                    remote-show-suffix
                    clearable
                    :loading="materialLoading"
                    popper-class="material-select-v2-popper"
                    placeholder="请选择物料"
                    style="width: 100%"
                    :title="getMaterialLabel(form.items[$index].material_id)"
                    :remote-method="onMaterialRemoteSearch"
                    @end-reached="onMaterialEndReached"
                    @change="onMaterialChange($index)"
                  >
                    <template #default="{ item }">
                      <span :title="item.label">{{ item.label }}</span>
                    </template>
                    <template #footer>
                      <div
                        v-if="materialAppending"
                        style="
                          padding: 8px 0;
                          text-align: center;
                          color: #909399;
                          font-size: 13px;
                        "
                      >
                        <el-icon
                          class="is-loading"
                          style="vertical-align: middle"
                          ><Loading
                        /></el-icon>
                        <span style="margin-left: 6px">加载中...</span>
                      </div>
                      <div
                        v-else-if="
                          !materialHasMore && materialOptions.length > 0
                        "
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
                </template>
              </el-table-column>
              <el-table-column label="系统数量" width="110">
                <template #default="{ $index }">
                  <el-input-number
                    v-model="form.items[$index].system_qty"
                    :precision="2"
                    size="small"
                    style="width: 100%"
                    @change="calcDiff($index)"
                  />
                </template>
              </el-table-column>
              <el-table-column label="实盘数量" width="110">
                <template #default="{ $index }">
                  <el-input-number
                    v-model="form.items[$index].actual_qty"
                    :precision="2"
                    size="small"
                    style="width: 100%"
                    @change="calcDiff($index)"
                  />
                </template>
              </el-table-column>
              <el-table-column label="差异" width="100">
                <template #default="{ $index }">
                  <span
                    :style="{
                      color:
                        (form.items[$index].diff_qty ?? 0) === 0
                          ? ''
                          : (form.items[$index].diff_qty ?? 0) > 0
                            ? '#67c23a'
                            : '#f56c6c'
                    }"
                  >
                    {{ form.items[$index].diff_qty?.toFixed(2) || '0.00' }}
                  </span>
                </template>
              </el-table-column>
              <el-table-column label="单价" width="110">
                <template #default="{ $index }">
                  <el-input-number
                    v-model="form.items[$index].unit_price"
                    :min="0"
                    :precision="2"
                    size="small"
                    style="width: 100%"
                    @change="calcDiff($index)"
                  />
                </template>
              </el-table-column>
              <el-table-column label="差异金额" min-width="110">
                <template #default="{ $index }">
                  <span>{{
                    form.items[$index].diff_amount?.toFixed(2) || '0.00'
                  }}</span>
                </template>
              </el-table-column>
              <el-table-column label="操作" width="80">
                <template #default="{ $index }">
                  <el-button
                    link
                    type="danger"
                    size="small"
                    @click="removeItem($index)"
                    >删除</el-button
                  >
                </template>
              </el-table-column>
            </el-table>
            <div
              style="
                margin-top: 8px;
                display: flex;
                justify-content: space-between;
              "
            >
              <el-button link type="primary" size="small" @click="addItem"
                >+ 添加一行</el-button
              >
              <span style="font-weight: bold"
                >差异合计：{{ totalDiffAmount }}</span
              >
            </div>
          </div>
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
.delete-message-box {
  .el-message-box__status {
    color: #f56c6c;
    font-size: 24px;
  }
  .el-message-box__container {
    gap: 8px;
  }
}
.material-select-v2-popper {
  z-index: 3000 !important;
}
</style>
