<script setup lang="ts">
import { ref, reactive, computed, onMounted, markRaw, h, nextTick } from 'vue'
import {
  ElButton,
  ElMessage,
  ElMessageBox,
  ElTag,
  ElCheckbox
} from 'element-plus'
import { Delete, Loading } from '@element-plus/icons-vue'
import {
  getOrderList,
  getOrderShow,
  createOrder,
  updateOrder,
  deleteOrder,
  batchDeleteOrder,
  confirmOrder,
  cancelOrder
} from '@/api/purchase'
import { supplierList } from '@/api/basic'
import { materialList } from '@/api/basic'
import type { TagMap } from '@/types/common/global'
import type { OrderItem } from '@/types/purchase/order'
import { exportToExcel } from '@/utils/export'
import type { ExportColumn } from '@/utils/export'
import { useTableWidth } from '@/composables/useTableWidth'
import { useAutoFillColumns } from '@/composables/useAutoFillColumns'
import { useTableHeight } from '@/composables/useTableHeight'
import { useActionColWidth } from '@/composables/useActionColWidth'
import { useTableScrollRestore } from '@/composables/useTableScrollRestore'

defineOptions({ name: 'PurchaseOrder' })

const tableWidth = useTableWidth()
const list = ref<any[]>([])
const actionColWidth = useActionColWidth(list, () => 4)
const tableWrapperRef = ref<HTMLElement>()
const tableRef = ref<any>(null)
const tableHeight = useTableHeight(list, tableWrapperRef)
const total = ref(0)
const loading = ref(false)
const saving = ref(false)
const selectedIds = ref<Set<number>>(new Set())
const dialogVisible = ref(false)
const dialogTitle = ref('')
const dialogType = ref<'create' | 'edit' | 'view'>('create')
const readonly = computed(() => dialogType.value === 'view')

const supplierOptions = ref<any[]>([])
const materialOptions = ref<any[]>([])
const materialPage = ref(1)
const materialPageSize = 50
const materialHasMore = ref(true)
const materialLoading = ref(false)
const materialAppending = ref(false) // 滚动加载更多时的 loading（不触发 el-select-v2 清空列表）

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
  supplier_id: undefined as number | undefined,
  status: '' as string,
  page: 1,
  page_size: 20
})

const form = reactive({
  id: undefined as number | undefined,
  supplier_id: undefined as number | undefined,
  order_date: '',
  expected_date: '',
  remark: '',
  items: [] as OrderItem[]
})

const formRef = ref()

const statusMap: TagMap = {
  pending: { type: 'info', label: '待审核' },
  confirmed: { type: 'success', label: '已审核' },
  partial: { type: 'warning', label: '部分入库' },
  completed: { type: 'primary', label: '已完成' },
  cancelled: { type: 'danger', label: '已作废' }
}

function todayStr(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function resetForm() {
  form.id = undefined
  form.supplier_id = undefined
  form.order_date = todayStr()
  form.expected_date = ''
  form.remark = ''
  form.items = []
}

function resetQuery() {
  query.keyword = ''
  query.supplier_id = undefined
  query.status = ''
  query.page = 1
  query.page_size = 20
  loadList()
}

function calcItemAmount(item: OrderItem) {
  item.quantity = parseFloat(String(item.quantity)) || 0
  item.unit_price = parseFloat(String(item.unit_price)) || 0
  item.amount = parseFloat((item.quantity * item.unit_price).toFixed(2))
}

const totalAmount = computed(() => {
  let sum = 0
  form.items.forEach((i) => {
    const q = parseFloat(String(i.quantity)) || 0
    const p = parseFloat(String(i.unit_price)) || 0
    sum += q * p
  })
  return sum.toFixed(2)
})

function addItem() {
  form.items.push({
    material_id: undefined,
    quantity: 1,
    unit_price: 0,
    amount: 0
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
    calcItemAmount(form.items[idx])
  }
}

async function loadSuppliers() {
  try {
    const data: any = await supplierList({
      page: 1,
      page_size: 9999,
      status: 1
    })
    supplierOptions.value = data?.list || data?.records || data || []
  } catch {
    supplierOptions.value = []
  }
}

async function loadMaterials(keyword = '', append = false) {
  if (materialLoading.value || materialAppending.value) return
  if (!append) {
    materialPage.value = 1
    materialOptions.value = []
    materialHasMore.value = true
    // 仅首次加载/搜索时显示 loading（会清空下拉列表）
    materialLoading.value = true
  } else {
    // 滚动追加时用独立的 appending 标记，避免 el-select-v2 清空列表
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
    const total = data?.total || 0
    materialHasMore.value = materialPage.value * materialPageSize < total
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
  loadMaterials(query, false)
}

// el-select-v2 原生 end-reached 事件，滚动到底部时触发（direction: 'bottom'）
function onMaterialEndReached(direction: string) {
  if (direction !== 'bottom') return
  // 保存当前滚动位置（el-select-v2 内部会在 options 变化时 resetScrollTop，需要恢复）
  const scrollEl = document.querySelector(
    '.material-select-v2-popper .el-vl__window'
  ) as HTMLElement | null
  const savedScrollTop = scrollEl?.scrollTop || 0
  loadMaterials('', true).then(() => {
    // 等 el-select-v2 内部的 resetScrollTop 执行完后，恢复滚动位置
    nextTick(() => {
      const el = document.querySelector(
        '.material-select-v2-popper .el-vl__window'
      ) as HTMLElement | null
      if (el) el.scrollTop = savedScrollTop
    })
  })
}

async function loadList() {
  loading.value = true
  try {
    const params: any = { page: query.page, page_size: query.page_size }
    if (query.keyword) params.keyword = query.keyword
    if (query.status) params.status = query.status
    if (query.supplier_id) params.supplier_id = query.supplier_id
    const data: any = await getOrderList(params)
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
  dialogTitle.value = '新增采购订单'
  resetForm()
  addItem()
  dialogVisible.value = true
  loadMaterials('')
}

async function openView(row: any) {
  dialogType.value = 'view'
  dialogTitle.value = '查看采购订单'
  resetForm()
  await loadMaterials('')
  await loadOrderDetail(row)
  dialogVisible.value = true
}

async function openEdit(row: any) {
  dialogType.value = 'edit'
  dialogTitle.value = '编辑采购订单'
  resetForm()
  await loadMaterials('')
  await loadOrderDetail(row)
  dialogVisible.value = true
}

async function loadOrderDetail(row: any) {
  try {
    const data: any = await getOrderShow(row.id)
    Object.assign(form, {
      id: data?.id ?? row.id,
      supplier_id: data?.supplier_id ?? row.supplier_id,
      order_date: data?.order_date ?? row.order_date,
      expected_date: data?.expected_date ?? row.expected_date,
      remark: data?.remark ?? row.remark ?? ''
    })
    const rawItems: any[] = data?.items || []
    form.items = rawItems.map((it) => {
      const qty = parseFloat(String(it.quantity ?? it.qty ?? 0)) || 0
      const price = parseFloat(String(it.unit_price ?? it.price ?? 0)) || 0
      // 剩余可入 = 数量 - 已入/待入，占用量 > 0 说明已被入库单引用 → 单价锁定
      const remaining = parseFloat(String(it.remaining_qty ?? 0)) || 0
      return {
        id: it.id,
        material_id: it.material_id,
        material_name: it.material_name,
        quantity: qty,
        unit_price: price,
        amount: parseFloat((qty * price).toFixed(2)),
        price_locked: !!it.id && qty - remaining > 0.000001
      }
    })
    if (form.items.length === 0) addItem()
    // 保证订单里的物料一定在下拉选项中（否则下拉只显示 ID）
    const existingIds = new Set(materialOptions.value.map((m) => m.id))
    rawItems.forEach((it: any) => {
      if (it.material_id && !existingIds.has(it.material_id)) {
        materialOptions.value.push({
          id: it.material_id,
          material_code: it.material_code || '',
          name: it.material_name,
          price: parseFloat(String(it.unit_price ?? 0))
        })
      }
    })
  } catch {
    resetForm()
    addItem()
  }
}

async function submitForm() {
  // 提交前校验，避免空值直接打到后端报错
  if (!form.supplier_id) {
    ElMessage.warning('请选择供应商')
    return
  }
  if (!form.order_date) {
    ElMessage.warning('请选择订单日期')
    return
  }
  const validRows = form.items.filter((it) => it.material_id)
  if (validRows.length === 0) {
    ElMessage.warning('请至少填写一条订单明细')
    return
  }
  for (const it of validRows) {
    const qty = parseFloat(String(it.quantity)) || 0
    const price = parseFloat(String(it.unit_price)) || 0
    if (qty <= 0) {
      ElMessage.warning(`物料「${it.material_name || ''}」数量必须大于 0`)
      return
    }
    if (price < 0) {
      ElMessage.warning(`物料「${it.material_name || ''}」单价不能为负数`)
      return
    }
  }
  saving.value = true
  try {
    const itemsPayload = form.items.map((it) => ({
      id: it.id,
      material_id: it.material_id,
      quantity: parseFloat(String(it.quantity)) || 0,
      unit_price: parseFloat(String(it.unit_price)) || 0
    }))
    const payload = {
      id: form.id,
      supplier_id: form.supplier_id,
      order_date: form.order_date,
      expected_date: form.expected_date,
      remark: form.remark || undefined,
      items: itemsPayload
    }
    if (dialogType.value === 'create') {
      await createOrder(payload)
    } else {
      await updateOrder(payload)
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
    await ElMessageBox.confirm('确定删除该采购订单吗？', '提示', {
      type: 'error',
      icon: markRaw(Delete),
      customClass: 'delete-message-box'
    })
    await deleteOrder(row.id)
    ElMessage.success('删除成功')
    loadList()
  } catch {
    // cancel
  }
}

function isRowSelected(row: any) {
  return selectedIds.value.has(row.id)
}
const isAllSelected = computed(() => {
  if (list.value.length === 0) return false
  return list.value.every((r) => selectedIds.value.has(r.id))
})
const isIndeterminate = computed(() => {
  if (list.value.length === 0) return false
  const sel = list.value.filter((r) => selectedIds.value.has(r.id)).length
  return sel > 0 && sel < list.value.length
})
function toggleRow(row: any) {
  const next = new Set(selectedIds.value)
  if (next.has(row.id)) next.delete(row.id)
  else next.add(row.id)
  selectedIds.value = next
}
function toggleAll() {
  const next = new Set(selectedIds.value)
  if (isAllSelected.value) list.value.forEach((r) => next.delete(r.id))
  else list.value.forEach((r) => next.add(r.id))
  selectedIds.value = next
}

async function handleBatchDelete() {
  if (selectedIds.value.size === 0) return
  // 从当前 list 中找到已选中的行（状态过滤只在当前页有效，跨页的也一起发过去后端会兜底）
  const selectedRowsInList = list.value.filter((r) =>
    selectedIds.value.has(r.id)
  )
  const validRows = selectedRowsInList.filter(
    (r) => r.status === 'pending' || r.status === 'cancelled'
  )
  // 选中的所有 ids（跨页也包含）
  const allSelectedIds = Array.from(selectedIds.value)
  // 只能删除 pending/cancelled，其他让后端 skip
  const allSelectedMap = new Map(list.value.map((r) => [r.id, r]))
  let skippedCount = 0
  for (const id of allSelectedIds) {
    const row = allSelectedMap.get(id)
    if (row && row.status !== 'pending' && row.status !== 'cancelled') {
      skippedCount++
    }
  }
  try {
    const tip =
      skippedCount > 0
        ? `选中 ${allSelectedIds.length} 条，其中 ${skippedCount} 条因状态不可删除，实际删除 ${allSelectedIds.length - skippedCount} 条。确定继续？`
        : `确定删除选中的 ${allSelectedIds.length} 条采购订单吗？`
    await ElMessageBox.confirm(tip, '提示', {
      type: 'error',
      icon: markRaw(Delete),
      customClass: 'delete-message-box'
    })
    const res: any = await batchDeleteOrder(allSelectedIds)
    const msg = res?.data?.message || res?.message || '操作完成'
    ElMessage.success(msg)
    selectedIds.value = new Set()
    loadList()
  } catch {
    // cancel
  }
}

async function handleConfirm(row: any) {
  try {
    await ElMessageBox.confirm(
      '确定审核该采购订单吗？审核后将不能修改。',
      '提示',
      {
        type: 'warning',
        customClass: 'delete-message-box'
      }
    )
    await confirmOrder(row.id)
    ElMessage.success('审核成功')
    loadList()
  } catch {
    // cancel
  }
}

async function handleCancel(row: any) {
  try {
    await ElMessageBox.confirm('确定作废该采购订单吗？', '提示', {
      type: 'error',
      icon: markRaw(Delete),
      customClass: 'delete-message-box'
    })
    await cancelOrder(row.id)
    ElMessage.success('作废成功')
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
  return row.status === 'confirmed'
}

const _rawColumns: any[] = [
  {
    key: '__selection',
    title: '',
    width: 44,
    cellRenderer: ({ rowData }: any) =>
      h(ElCheckbox, {
        modelValue: isRowSelected(rowData),
        onChange: () => toggleRow(rowData)
      }),
    headerCellRenderer: () =>
      h(ElCheckbox, {
        modelValue: isAllSelected.value,
        indeterminate: isIndeterminate.value,
        onChange: () => toggleAll()
      })
  },
  { key: 'order_no', dataKey: 'order_no', title: '单号', width: 180 },
  {
    key: 'supplier_name',
    dataKey: 'supplier_name',
    title: '供应商',
    width: 160
  },
  { key: 'order_date', dataKey: 'order_date', title: '订单日期', width: 120 },
  {
    key: 'expected_date',
    dataKey: 'expected_date',
    title: '预计到货',
    width: 120
  },
  {
    key: 'total_amount',
    dataKey: 'total_amount',
    title: '总金额',
    width: 110,
    cellRenderer: ({ rowData }: any) =>
      h('span', parseFloat(rowData.total_amount ?? 0).toFixed(2))
  },
  {
    key: 'received_amount',
    dataKey: 'received_amount',
    title: '已到货金额',
    width: 120,
    cellRenderer: ({ rowData }: any) =>
      h('span', parseFloat(rowData.received_amount ?? 0).toFixed(2))
  },
  {
    key: 'status',
    dataKey: 'status',
    title: '状态',
    width: 100,
    cellRenderer: ({ rowData }: any) =>
      h(
        ElTag,
        { type: statusMap[rowData.status]?.type || 'info' },
        () => statusMap[rowData.status]?.label || rowData.status
      )
  },
  { key: 'remark', dataKey: 'remark', title: '备注', width: 160 },
  {
    key: 'create_time',
    dataKey: 'create_time',
    title: '创建时间',
    width: 170
  },
  {
    key: 'actions',
    dataKey: 'actions',
    title: '操作',
    fixed: 'right',
    cellRenderer: ({ rowData }: any) =>
      h('div', { class: 'table-actions' }, [
        canEdit(rowData)
          ? h(
              ElButton,
              {
                link: true,
                type: 'primary',
                onClick: () => openEdit(rowData)
              },
              () => '编辑'
            )
          : h(
              ElButton,
              {
                link: true,
                style: { color: '#722ed1' },
                onClick: () => openView(rowData)
              },
              () => '查看'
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
          () => '审核'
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
  { prop: 'order_no', label: '单号' },
  { prop: 'supplier_name', label: '供应商' },
  { prop: 'order_date', label: '订单日期' },
  { prop: 'expected_date', label: '预计到货' },
  {
    prop: 'total_amount',
    label: '总金额',
    formatter: (_r, v) => parseFloat(v ?? 0).toFixed(2)
  },
  {
    prop: 'received_amount',
    label: '已到货金额',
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
  if (query.supplier_id) params.supplier_id = query.supplier_id
  const data: any = await getOrderList(params)
  const rows = data?.list || data?.records || data || []
  exportToExcel(exportColumns, rows, '采购订单')
  ElMessage.success('导出成功')
}

onMounted(() => {
  loadSuppliers()
  loadList()
})

// keep-alive 切回 tab 时恢复 el-table-v2 横向滚动位置，避免表头表体错位
useTableScrollRestore(tableRef)
</script>

<template>
  <div class="page-container">
    <el-form :inline="true" :model="query" @submit.prevent>
      <el-form-item label="单号/供应商">
        <el-input
          v-model="query.keyword"
          placeholder="请输入单号或供应商"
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
          <el-option label="部分入库" value="partial" />
          <el-option label="已完成" value="completed" />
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
      <el-button
        type="danger"
        :disabled="selectedIds.size === 0"
        :loading="saving"
        @click="handleBatchDelete"
        >批量删除{{
          selectedIds.size > 0 ? `(${selectedIds.size})` : ''
        }}</el-button
      >
      <el-button @click="exportExcel">导出</el-button>
    </div>

    <div ref="tableWrapperRef" v-loading="loading" class="table-wrapper">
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
            <el-form-item label="供应商" required>
              <el-select
                v-model="form.supplier_id"
                placeholder="请选择"
                filterable
                :disabled="readonly"
                style="width: 100%"
              >
                <el-option
                  v-for="s in supplierOptions"
                  :key="s.id"
                  :label="s.name"
                  :value="s.id"
                />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="订单日期" required>
              <el-date-picker
                v-model="form.order_date"
                type="date"
                value-format="YYYY-MM-DD"
                placeholder="请选择"
                :disabled="readonly"
                style="width: 100%"
              />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="预计到货">
              <el-date-picker
                v-model="form.expected_date"
                type="date"
                value-format="YYYY-MM-DD"
                placeholder="请选择"
                :disabled="readonly"
                style="width: 100%"
              />
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="备注">
              <el-input
                v-model="form.remark"
                type="textarea"
                :rows="2"
                :disabled="readonly"
              />
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item label="明细列表">
          <div style="width: 100%">
            <el-table :data="form.items" border size="small">
              <el-table-column label="物料" width="200">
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
                    placeholder="请输入物料编码/名称搜索"
                    style="width: 100%"
                    :disabled="readonly"
                    :title="getMaterialLabel(form.items[$index].material_id)"
                    @change="onMaterialChange($index)"
                    :remote-method="onMaterialRemoteSearch"
                    @end-reached="onMaterialEndReached"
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
                        >
                          <Loading />
                        </el-icon>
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
              <el-table-column label="数量" width="120">
                <template #default="{ $index }">
                  <el-input-number
                    v-model="form.items[$index].quantity"
                    :min="0"
                    :precision="2"
                    size="small"
                    :disabled="readonly"
                    style="width: 100%"
                    @change="calcItemAmount(form.items[$index])"
                  />
                </template>
              </el-table-column>
              <el-table-column label="单价" width="130">
                <template #default="{ $index }">
                  <el-tooltip
                    :disabled="!form.items[$index].price_locked"
                    content="已生成入库单，单价锁定；如需调价请在入库单中修改"
                    placement="top"
                  >
                    <el-input-number
                      v-model="form.items[$index].unit_price"
                      :min="0"
                      :precision="2"
                      size="small"
                      :disabled="readonly || !!form.items[$index].price_locked"
                      style="width: 100%"
                      @change="calcItemAmount(form.items[$index])"
                    />
                  </el-tooltip>
                </template>
              </el-table-column>
              <el-table-column label="金额" min-width="130">
                <template #default="{ $index }">
                  <span>{{
                    form.items[$index].amount?.toFixed(2) || '0.00'
                  }}</span>
                </template>
              </el-table-column>
              <el-table-column v-if="!readonly" label="操作" width="80">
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
              <el-button
                v-if="!readonly"
                link
                type="primary"
                size="small"
                @click="addItem"
                >+ 添加一行</el-button
              >
              <span style="font-weight: bold">合计：{{ totalAmount }}</span>
            </div>
          </div>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">{{
          readonly ? '关闭' : '取消'
        }}</el-button>
        <el-button
          v-if="!readonly"
          type="primary"
          :loading="saving"
          @click="submitForm"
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
