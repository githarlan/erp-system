<script setup lang="ts">
import { ref, reactive, computed, onMounted, markRaw, h, nextTick } from 'vue'
import { ElMessage, ElMessageBox, ElTag, ElButton } from 'element-plus'
import { Delete, Loading } from '@element-plus/icons-vue'
import {
  getReceiptList,
  getReceiptShow,
  createReceipt,
  updateReceipt,
  deleteReceipt,
  confirmReceipt
} from '@/api/purchase'
import { supplierList, materialList } from '@/api/basic'
import { getOrderList } from '@/api/purchase'
import type { TagMap } from '@/types/common/global'
import type { ReceiptItem } from '@/types/purchase/receipt'
import { exportToExcel } from '@/utils/export'
import type { ExportColumn } from '@/utils/export'
import { useTableWidth } from '@/composables/useTableWidth'

defineOptions({ name: 'PurchaseReceipt' })

const tableWidth = useTableWidth()
const list = ref<any[]>([])
const total = ref(0)
const loading = ref(false)
const saving = ref(false)
const dialogVisible = ref(false)
const dialogTitle = ref('')
const dialogType = ref<'create' | 'edit'>('create')

const supplierOptions = ref<any[]>([])
const supplierPage = ref(1)
const supplierPageSize = 50
const supplierHasMore = ref(true)
const supplierLoading = ref(false)
const supplierAppending = ref(false)

const materialOptions = ref<any[]>([])
const materialPage = ref(1)
const materialPageSize = 50
const materialHasMore = ref(true)
const materialLoading = ref(false)
const materialAppending = ref(false)

const orderOptions = ref<any[]>([])
const orderPage = ref(1)
const orderPageSize = 50
const orderHasMore = ref(true)
const orderLoading = ref(false)
const orderAppending = ref(false)

const supplierV2Options = computed(() =>
  supplierOptions.value.map((s) => ({ value: s.id, label: s.name }))
)
const materialV2Options = computed(() =>
  materialOptions.value.map((m) => ({
    value: m.id,
    label: m.code ? `${m.code} - ${m.name}` : m.name
  }))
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

function addItem() {
  form.items.push({ material_id: 0, quantity: 0, unit_price: 0, amount: 0 })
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

async function onOrderChange(orderId: number) {
  const order = orderOptions.value.find((o) => o.id === orderId)
  if (order) {
    form.supplier_id = order.supplier_id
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
      page_size: orderPageSize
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

function openCreate() {
  dialogType.value = 'create'
  dialogTitle.value = '新增采购入库'
  resetForm()
  addItem()
  loadOrder('')
  loadSupplier('')
  loadMaterial('')
  dialogVisible.value = true
}

async function openEdit(row: any) {
  dialogType.value = 'edit'
  dialogTitle.value = '编辑采购入库'
  loadOrder('')
  loadSupplier('')
  loadMaterial('')
  try {
    const data: any = await getReceiptShow(row.id)
    Object.assign(form, {
      id: data?.id ?? row.id,
      order_id: data?.order_id ?? row.order_id,
      supplier_id: data?.supplier_id ?? row.supplier_id,
      receipt_date: data?.receipt_date ?? row.receipt_date,
      remark: data?.remark ?? row.remark ?? ''
    })
    const rawItems: any[] = data?.items || []
    form.items = rawItems.map((it) => ({
      id: it.id,
      order_item_id: it.order_item_id,
      material_id: it.material_id,
      material_name: it.material_name,
      quantity: parseFloat(String(it.quantity ?? 0)) || 0,
      unit_price: parseFloat(String(it.unit_price ?? 0)) || 0,
      amount: parseFloat(
        (
          parseFloat(String(it.quantity ?? 0)) *
          parseFloat(String(it.unit_price ?? 0))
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

const tableColumns = computed<any[]>(() => [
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
    width: 220,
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
          () => '审核'
        )
      ])
  }
])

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

onMounted(() => {
  loadList()
})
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
      <el-button @click="exportExcel">导出</el-button>
    </div>

    <div v-loading="loading" class="table-wrapper">
      <el-table-v2
        :columns="tableColumns"
        :data="list"
        :width="tableWidth"
        :height="500"
      />
    </div>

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

    <el-dialog
      v-model="dialogVisible"
      :title="dialogTitle"
      width="800"
      destroy-on-close
    >
      <el-form :model="form" label-width="100px">
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="采购订单">
              <el-select-v2
                v-model="form.order_id"
                :options="orderV2Options"
                filterable
                remote
                remote-show-suffix
                clearable
                :loading="orderLoading"
                popper-class="order-select-v2-popper"
                placeholder="请选择"
                style="width: 100%"
                @remote-method="onOrderRemoteSearch"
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
                @remote-method="onSupplierRemoteSearch"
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
              />
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="备注">
              <el-input v-model="form.remark" type="textarea" :rows="2" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item label="明细列表">
          <div style="width: 100%">
            <el-table :data="form.items" border size="small">
              <el-table-column label="物料" min-width="180">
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
                    @remote-method="onMaterialRemoteSearch"
                    @end-reached="onMaterialEndReached"
                    @change="onMaterialChange($index)"
                  >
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
              <el-table-column label="数量" width="120">
                <template #default="{ $index }">
                  <el-input-number
                    v-model="form.items[$index].quantity"
                    :min="0"
                    :precision="2"
                    size="small"
                    style="width: 100%"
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
                    style="width: 100%"
                    @change="calcItemAmount(form.items[$index])"
                  />
                </template>
              </el-table-column>
              <el-table-column label="金额" width="130">
                <template #default="{ $index }">
                  <span>{{
                    form.items[$index].amount?.toFixed(2) || '0.00'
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
              <span style="font-weight: bold">合计：{{ totalAmount }}</span>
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
    margin: 12px 0;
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
