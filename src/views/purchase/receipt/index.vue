<script setup lang="ts">
import { ref, reactive, computed, onMounted, markRaw, h, nextTick } from 'vue'
import {
  ElMessage,
  ElMessageBox,
  ElTag,
  ElButton,
  ElCheckbox
} from 'element-plus'
import { Delete, Loading } from '@element-plus/icons-vue'
import {
  getReceiptList,
  getReceiptShow,
  createReceipt,
  updateReceipt,
  deleteReceipt,
  batchDeleteReceipt,
  confirmReceipt
} from '@/api/purchase'
import { supplierList } from '@/api/basic'
import { getOrderList, getOrderShow } from '@/api/purchase'
import type { TagMap } from '@/types/common/global'
import type { ReceiptItem } from '@/types/purchase/receipt'
import { exportToExcel } from '@/utils/export'
import type { ExportColumn } from '@/utils/export'
import { useTableWidth } from '@/composables/useTableWidth'
import { useAutoFillColumns } from '@/composables/useAutoFillColumns'
import { useTableHeight } from '@/composables/useTableHeight'
import { useActionColWidth } from '@/composables/useActionColWidth'
import { useTableScrollRestore } from '@/composables/useTableScrollRestore'

defineOptions({ name: 'PurchaseReceipt' })

const tableWidth = useTableWidth()
const list = ref<any[]>([])
const actionColWidth = useActionColWidth(list, () => 3)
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
const supplierPage = ref(1)
const supplierPageSize = 50
const supplierHasMore = ref(true)
const supplierLoading = ref(false)
const supplierAppending = ref(false)

const orderOptions = ref<any[]>([])
const orderPage = ref(1)
const orderPageSize = 50
const orderHasMore = ref(true)
const orderLoading = ref(false)
const orderAppending = ref(false)

const supplierV2Options = computed(() =>
  supplierOptions.value.map((s) => ({ value: s.id, label: s.name }))
)
const orderV2Options = computed(() =>
  orderOptions.value.map((o) => ({ value: o.id, label: o.order_no }))
)

const query = reactive({
  keyword: '',
  supplier_id: undefined as number | undefined,
  status: '' as string,
  page: 1,
  page_size: 20
})

const form = reactive({
  id: undefined as number | undefined,
  order_id: undefined as number | undefined,
  supplier_id: undefined as number | undefined,
  receipt_date: '',
  remark: '',
  items: [] as ReceiptItem[]
})

const formRef = ref()

const statusMap: TagMap = {
  pending: { type: 'info', label: '待审核' },
  confirmed: { type: 'success', label: '已入库' },
  cancelled: { type: 'danger', label: '已作废' }
}

function resetForm() {
  form.id = undefined
  form.order_id = undefined
  form.supplier_id = undefined
  form.receipt_date = ''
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

function calcItemAmount(item: ReceiptItem) {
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

function removeItem(idx: number) {
  form.items.splice(idx, 1)
}

async function onOrderChange(orderId: number) {
  const order = orderOptions.value.find((o) => o.id === orderId)
  if (order) {
    form.supplier_id = order.supplier_id
  }
  // 未选订单时清空明细，明细只能由订单带入
  if (!orderId) {
    form.items = []
    return
  }
  try {
    const data: any = await getOrderShow(orderId)
    const rawItems: any[] = data?.items || []
    // 只带出还有剩余可入库数量的物料，数量默认填剩余量
    form.items = rawItems
      .filter((it) => parseFloat(String(it.remaining_qty ?? 0)) > 0)
      .map((it) => {
        const remaining = parseFloat(String(it.remaining_qty ?? 0))
        const unitPrice = parseFloat(String(it.unit_price || 0))
        return {
          order_item_id: it.id,
          material_id: it.material_id,
          material_name: it.material_name,
          quantity: parseFloat(remaining.toFixed(2)),
          unit_price: unitPrice,
          amount: parseFloat((remaining * unitPrice).toFixed(2)),
          remaining_qty: parseFloat(remaining.toFixed(2))
        }
      })
    if (form.items.length === 0) {
      ElMessage.warning('该订单所有物料均已入库完成')
    }
  } catch {
    form.items = []
  }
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

async function loadOrder(keyword = '', append = false) {
  if (orderLoading.value || orderAppending.value) return
  if (!append) {
    orderPage.value = 1
    orderOptions.value = []
    orderHasMore.value = true
    orderLoading.value = true
  } else {
    orderAppending.value = true
  }
  if (!orderHasMore.value) {
    orderLoading.value = false
    orderAppending.value = false
    return
  }
  try {
    const data: any = await getOrderList({
      keyword,
      page: orderPage.value,
      page_size: orderPageSize,
      // 入库只能关联已审核或部分入库的采购订单
      status: 'confirmed,partial'
    })
    const pageData: any[] = data?.list || data?.records || data || []
    orderOptions.value = append
      ? [...orderOptions.value, ...pageData]
      : pageData
    orderHasMore.value = orderPage.value * orderPageSize < (data?.total || 0)
    orderPage.value++
  } catch {
    orderOptions.value = append ? orderOptions.value : []
    orderHasMore.value = false
  } finally {
    orderLoading.value = false
    orderAppending.value = false
  }
}

function onOrderRemoteSearch(query: string) {
  loadOrder(query, false)
}

function onOrderEndReached(direction: string) {
  if (direction !== 'bottom') return
  const scrollEl = document.querySelector(
    '.order-select-v2-popper .el-vl__window'
  ) as HTMLElement | null
  const savedScrollTop = scrollEl?.scrollTop || 0
  loadOrder('', true).then(() => {
    nextTick(() => {
      const el = document.querySelector(
        '.order-select-v2-popper .el-vl__window'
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
    const data: any = await getReceiptList(params)
    list.value = data?.list || data?.records || data || []
    total.value = data?.total || list.value.length
  } catch {
    list.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  loadList()
})

// keep-alive 切回 tab 时恢复 el-table-v2 横向滚动位置，避免表头表体错位
useTableScrollRestore(tableRef)

function todayStr() {
  const d = new Date()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${mm}-${dd}`
}

function openCreate() {
  dialogType.value = 'create'
  dialogTitle.value = '新增采购入库'
  resetForm()
  form.receipt_date = todayStr()
  loadOrder('')
  loadSupplier('')
  dialogVisible.value = true
}

async function openView(row: any) {
  dialogType.value = 'view'
  dialogTitle.value = '查看采购入库'
  await loadReceiptDetail(row)
}

async function openEdit(row: any) {
  dialogType.value = 'edit'
  dialogTitle.value = '编辑采购入库'
  await loadReceiptDetail(row)
}

async function loadReceiptDetail(row: any) {
  const ordersReady = loadOrder('')
  loadSupplier('')
  try {
    const data: any = await getReceiptShow(row.id)
    Object.assign(form, {
      id: data?.id ?? row.id,
      order_id: data?.order_id ?? row.order_id,
      supplier_id: data?.supplier_id ?? row.supplier_id,
      receipt_date: data?.receipt_date ?? row.receipt_date,
      remark: data?.remark ?? row.remark ?? ''
    })
    // 等订单下拉加载完后，若当前订单不在已加载的列表中，回填保证单号正常回显
    await ordersReady
    if (
      form.order_id &&
      !orderOptions.value.some((o: any) => o.id === form.order_id)
    ) {
      orderOptions.value.push({
        id: form.order_id,
        order_no: data?.order_no ?? row.order_no ?? '',
        supplier_id: form.supplier_id
      })
    }
    const rawItems: any[] = data?.items || []
    // 关联采购订单时，拉取订单明细剩余可入库数量（排除当前入库单自身）
    let remainMap: Record<number, number> = {}
    // 按物料维度兜底（历史订单明细被重建过时，入库单里的 order_item_id 可能失效）
    let remainByMaterial: Record<number, number> = {}
    let orderItemIdByMaterial: Record<number, number> = {}
    const orderIdForDetail = data?.order_id ?? row.order_id
    if (orderIdForDetail) {
      try {
        const orderData: any = await getOrderShow(orderIdForDetail, {
          exclude_receipt_id: data?.id ?? row.id
        })
        ;(orderData?.items || []).forEach((it: any) => {
          const remain = parseFloat(String(it.remaining_qty ?? 0))
          remainMap[it.id] = remain
          remainByMaterial[it.material_id] = remain
          orderItemIdByMaterial[it.material_id] = it.id
        })
      } catch {
        remainMap = {}
        remainByMaterial = {}
        orderItemIdByMaterial = {}
      }
    }
    form.items = rawItems.map((it) => {
      const qty = parseFloat(String(it.quantity ?? 0)) || 0
      const price = parseFloat(String(it.unit_price ?? 0)) || 0
      // 优先按明细 ID 匹配；失效时按物料兜底重绑到新明细
      let orderItemId = it.order_item_id
      let remaining: number | undefined
      if (orderItemId && remainMap[orderItemId] !== undefined) {
        remaining = remainMap[orderItemId]
      } else if (orderItemIdByMaterial[it.material_id] !== undefined) {
        orderItemId = orderItemIdByMaterial[it.material_id]
        remaining = remainByMaterial[it.material_id]
      }
      return {
        id: it.id,
        order_item_id: orderItemId,
        material_id: it.material_id,
        material_name: it.material_name,
        quantity: qty,
        unit_price: price,
        amount: parseFloat((qty * price).toFixed(2)),
        remaining_qty: remaining
      }
    })
  } catch {
    resetForm()
  }
  dialogVisible.value = true
}

async function submitForm() {
  // 提交前校验：订单必选、明细必须来自订单、数量不超过订单剩余可入库数量
  if (!form.order_id) {
    ElMessage.warning('请选择采购订单')
    return
  }
  const validRows = form.items.filter((it) => it.material_id)
  if (validRows.length === 0) {
    ElMessage.warning('请至少填写一条入库明细')
    return
  }
  for (const it of validRows) {
    if (!it.order_item_id) {
      ElMessage.warning('入库明细必须来自采购订单，请删除不在订单中的行')
      return
    }
    const qty = parseFloat(String(it.quantity)) || 0
    if (qty <= 0) {
      ElMessage.warning('入库数量必须大于 0')
      return
    }
    if (
      it.order_item_id &&
      it.remaining_qty !== undefined &&
      qty > it.remaining_qty + 0.000001
    ) {
      ElMessage.warning(
        `物料「${it.material_name || ''}」入库数量不能超过剩余可入库数量 ${it.remaining_qty}`
      )
      return
    }
  }
  saving.value = true
  try {
    const itemsPayload = form.items.map((it) => ({
      id: it.id,
      order_item_id: it.order_item_id,
      material_id: it.material_id,
      quantity: parseFloat(String(it.quantity)) || 0,
      unit_price: parseFloat(String(it.unit_price)) || 0
    }))
    const payload = {
      id: form.id,
      order_id: form.order_id,
      supplier_id: form.supplier_id,
      receipt_date: form.receipt_date,
      remark: form.remark || undefined,
      items: itemsPayload
    }
    if (dialogType.value === 'create') {
      await createReceipt(payload)
    } else {
      await updateReceipt(payload)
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
    await ElMessageBox.confirm('确定删除该采购入库单吗？', '提示', {
      type: 'error',
      icon: markRaw(Delete),
      customClass: 'delete-message-box'
    })
    await deleteReceipt(row.id)
    ElMessage.success('操作成功')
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
  const allSelectedIds = Array.from(selectedIds.value)
  const allSelectedMap = new Map(list.value.map((r) => [r.id, r]))
  let skippedCount = 0
  for (const id of allSelectedIds) {
    const row = allSelectedMap.get(id)
    if (row && row.status !== 'pending') skippedCount++
  }
  try {
    const tip =
      skippedCount > 0
        ? `选中 ${allSelectedIds.length} 条，其中 ${skippedCount} 条因状态不可删除，实际删除 ${allSelectedIds.length - skippedCount} 条。确定继续？`
        : `确定删除选中的 ${allSelectedIds.length} 条采购入库单吗？`
    await ElMessageBox.confirm(tip, '提示', {
      type: 'error',
      icon: markRaw(Delete),
      customClass: 'delete-message-box'
    })
    const res: any = await batchDeleteReceipt(allSelectedIds)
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
      '确定审核该采购入库单吗？审核后将自动入库，库存会相应增加。',
      '提示',
      {
        type: 'warning',
        customClass: 'delete-message-box'
      }
    )
    await confirmReceipt(row.id)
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
  return row.status === 'pending'
}
function canConfirm(row: any) {
  return row.status === 'pending'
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
  {
    key: 'receipt_no',
    dataKey: 'receipt_no',
    title: '入库单号',
    width: 180,
    resizable: true
  },
  {
    key: 'order_no',
    dataKey: 'order_no',
    title: '采购订单号',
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
    key: 'receipt_date',
    dataKey: 'receipt_date',
    title: '入库日期',
    width: 120,
    resizable: true
  },
  {
    key: 'total_amount',
    dataKey: 'total_amount',
    title: '总金额',
    width: 110,
    resizable: true,
    cellRenderer: ({ rowData }: any) =>
      h('span', parseFloat(rowData.total_amount ?? 0).toFixed(2))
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
  { prop: 'receipt_no', label: '入库单号' },
  { prop: 'order_no', label: '采购订单号' },
  { prop: 'supplier_name', label: '供应商' },
  { prop: 'receipt_date', label: '入库日期' },
  {
    prop: 'total_amount',
    label: '总金额',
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
  const data: any = await getReceiptList(params)
  const rows = data?.list || data?.records || data || []
  exportToExcel(exportColumns, rows, '采购入库')
  ElMessage.success('导出成功')
}
</script>

<template>
  <div class="page-container">
    <el-form :inline="true" :model="query" @submit.prevent>
      <el-form-item label="入库单号/供应商">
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
          <el-option label="已入库" value="confirmed" />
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
            <el-form-item label="采购订单" required>
              <el-select-v2
                v-model="form.order_id"
                :options="orderV2Options"
                filterable
                remote
                remote-show-suffix
                :loading="orderLoading"
                popper-class="order-select-v2-popper"
                placeholder="请选择"
                style="width: 100%"
                :disabled="readonly"
                :remote-method="onOrderRemoteSearch"
                @end-reached="onOrderEndReached"
                @change="onOrderChange"
              >
                <template #footer>
                  <div
                    v-if="orderAppending"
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
                    v-else-if="!orderHasMore && orderOptions.length > 0"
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
          </el-col>
          <el-col :span="12">
            <el-form-item label="供应商">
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
                :disabled="readonly"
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
          </el-col>
          <el-col :span="12">
            <el-form-item label="入库日期" required>
              <el-date-picker
                v-model="form.receipt_date"
                type="date"
                value-format="YYYY-MM-DD"
                placeholder="请选择"
                style="width: 100%"
                :disabled="readonly"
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
              <el-table-column label="物料" width="120">
                <template #default="{ $index }">
                  <span>{{ form.items[$index].material_name }}</span>
                </template>
              </el-table-column>
              <el-table-column label="剩余可入" width="90" align="center">
                <template #default="{ $index }">
                  <span v-if="form.items[$index].order_item_id">{{
                    form.items[$index].remaining_qty
                  }}</span>
                  <span v-else style="color: #c0c4cc">—</span>
                </template>
              </el-table-column>
              <el-table-column label="数量" width="120">
                <template #default="{ $index }">
                  <el-input-number
                    v-model="form.items[$index].quantity"
                    :min="0"
                    :max="
                      !readonly && form.items[$index].remaining_qty !== undefined
                        ? form.items[$index].remaining_qty
                        : undefined
                    "
                    :precision="2"
                    size="small"
                    style="width: 100%"
                    :disabled="readonly"
                    @change="calcItemAmount(form.items[$index])"
                  />
                </template>
              </el-table-column>
              <el-table-column label="单价" width="130">
                <template #default="{ $index }">
                  <el-input-number
                    v-model="form.items[$index].unit_price"
                    :min="0"
                    :precision="2"
                    size="small"
                    :disabled="readonly || !!form.items[$index].order_item_id"
                    style="width: 100%"
                    @change="calcItemAmount(form.items[$index])"
                  />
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
              style="margin-top: 8px; display: flex; justify-content: flex-end"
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
.supplier-select-v2-popper {
  z-index: 3000 !important;
}
.material-select-v2-popper {
  z-index: 3000 !important;
}
.order-select-v2-popper {
  z-index: 3000 !important;
}
</style>
