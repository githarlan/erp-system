<script setup lang="ts">
import { ref, reactive, computed, onMounted, markRaw } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Delete } from '@element-plus/icons-vue'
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

defineOptions({ name: 'PurchaseReceipt' })

interface ReceiptItem {
  id?: number
  order_item_id?: number
  material_id: number
  material_name?: string
  quantity: number
  unit_price: number
  amount?: number
}

const list = ref<any[]>([])
const total = ref(0)
const loading = ref(false)
const saving = ref(false)
const dialogVisible = ref(false)
const dialogTitle = ref('')
const dialogType = ref<'create' | 'edit'>('create')

const supplierOptions = ref<any[]>([])
const materialOptions = ref<any[]>([])
const orderOptions = ref<any[]>([])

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

async function loadMaterials() {
  try {
    const data: any = await materialList({
      page: 1,
      page_size: 9999,
      status: 1
    })
    materialOptions.value = data?.list || data?.records || data || []
  } catch {
    materialOptions.value = []
  }
}

async function loadOrders() {
  try {
    const data: any = await getOrderList({
      page: 1,
      page_size: 9999,
      status: 'confirmed'
    })
    let list2: any[] = data?.list || data?.records || data || []
    // 也包含 partial 状态
    const data2: any = await getOrderList({
      page: 1,
      page_size: 9999,
      status: 'partial'
    })
    list2 = list2.concat(data2?.list || data2?.records || data2 || [])
    orderOptions.value = list2
  } catch {
    orderOptions.value = []
  }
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
  loadOrders()
  dialogVisible.value = true
}

async function openEdit(row: any) {
  dialogType.value = 'edit'
  dialogTitle.value = '编辑采购入库'
  loadOrders()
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

onMounted(() => {
  loadSuppliers()
  loadMaterials()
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
    </div>

    <el-table :data="list" v-loading="loading" border stripe>
      <el-table-column prop="receipt_no" label="入库单号" width="180" />
      <el-table-column prop="order_no" label="采购订单号" width="180" />
      <el-table-column prop="supplier_name" label="供应商" width="160" />
      <el-table-column prop="receipt_date" label="入库日期" width="120" />
      <el-table-column label="总金额" width="110">
        <template #default="{ row }">
          {{ parseFloat(row.total_amount ?? 0).toFixed(2) }}
        </template>
      </el-table-column>
      <el-table-column label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="statusMap[row.status]?.type || 'info'">
            {{ statusMap[row.status]?.label || row.status }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="remark" label="备注" show-overflow-tooltip />
      <el-table-column prop="create_time" label="创建时间" width="170" />
      <el-table-column label="操作" fixed="right" width="220">
        <template #default="{ row }">
          <el-button
            plain
            size="small"
            @click="openEdit(row)"
            :disabled="!canEdit(row)"
            >编辑</el-button
          >
          <el-button
            plain
            size="small"
            type="danger"
            @click="handleDelete(row)"
            :disabled="!canDelete(row)"
            >删除</el-button
          >
          <el-button
            plain
            size="small"
            type="success"
            @click="handleConfirm(row)"
            :disabled="!canConfirm(row)"
            >审核</el-button
          >
        </template>
      </el-table-column>
    </el-table>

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
              <el-select
                v-model="form.order_id"
                placeholder="请选择"
                filterable
                clearable
                style="width: 100%"
                @change="onOrderChange"
              >
                <el-option
                  v-for="o in orderOptions"
                  :key="o.id"
                  :label="o.order_no"
                  :value="o.id"
                />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="供应商">
              <el-select
                v-model="form.supplier_id"
                placeholder="请选择"
                filterable
                clearable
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
                  <el-select
                    v-model="form.items[$index].material_id"
                    filterable
                    placeholder="请选择物料"
                    style="width: 100%"
                    @change="onMaterialChange($index)"
                  >
                    <el-option
                      v-for="m in materialOptions"
                      :key="m.id"
                      :label="m.code ? `${m.code} - ${m.name}` : m.name"
                      :value="m.id"
                    />
                  </el-select>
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
</style>
