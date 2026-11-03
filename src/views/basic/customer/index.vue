<script setup lang="ts">
import {
  ref,
  reactive,
  computed,
  onMounted,
  onBeforeUnmount,
  markRaw,
  h
} from 'vue'
import {
  ElMessage,
  ElMessageBox,
  ElTag,
  ElButton,
  ElCheckbox
} from 'element-plus'
import { Delete } from '@element-plus/icons-vue'
import {
  customerList,
  customerCreate,
  customerUpdate,
  customerDelete,
  customerBatchDelete
} from '@/api/basic'
import type {
  CustomerItem,
  CustomerFormState,
  CustomerListParams,
  CustomerCreateParams,
  CustomerUpdateParams
} from '@/types/basic/customer'
import { usePermission } from '@/composables/usePermission'
import { useTableWidth } from '@/composables/useTableWidth'
import { useAutoFillColumns } from '@/composables/useAutoFillColumns'
import { useTableHeight } from '@/composables/useTableHeight'
import { useActionColWidth } from '@/composables/useActionColWidth'
import { exportToExcel } from '@/utils/export'
import type { ExportColumn } from '@/utils/export'
import { useTableScrollRestore } from '@/composables/useTableScrollRestore'

defineOptions({ name: 'BasicCustomer' })

const { isSuperAdmin } = usePermission()
const canEdit = computed(() => isSuperAdmin())
const tableWidth = useTableWidth()

const CACHE_KEY = 'page:basic:customer:query'

const list = ref<CustomerItem[]>([])
const actionColWidth = useActionColWidth(list, (_row) => 2)
const tableWrapperRef = ref<HTMLElement>()
const tableRef = ref<any>(null)
useTableScrollRestore(tableRef)
const tableHeight = useTableHeight(list, tableWrapperRef)
const total = ref(0)
const loading = ref(false)
const saving = ref(false)
const selectedIds = ref<Set<number>>(new Set())
const dialogVisible = ref(false)
const dialogTitle = ref('')
const dialogType = ref<'create' | 'edit'>('create')

const query = reactive<CustomerListParams>({
  code: '',
  name: '',
  level: '',
  status: undefined,
  page: 1,
  page_size: 20
})

const form = reactive<CustomerFormState>({
  id: undefined,
  code: '',
  name: '',
  contact: '',
  phone: '',
  email: '',
  address: '',
  level: '',
  status: 1,
  remark: ''
})

const formRef = ref()

const rules = {
  code: [{ required: true, message: '请输入客户编码', trigger: 'blur' }],
  name: [{ required: true, message: '请输入客户名称', trigger: 'blur' }]
}

function resetForm() {
  form.id = undefined
  form.code = ''
  form.name = ''
  form.contact = ''
  form.phone = ''
  form.email = ''
  form.address = ''
  form.level = ''
  form.status = 1
  form.remark = ''
}

function resetQuery() {
  query.code = ''
  query.name = ''
  query.level = ''
  query.status = undefined
  query.page = 1
  query.page_size = 20
  loadList()
}

async function loadList() {
  loading.value = true
  try {
    const data: any = await customerList(query)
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
  dialogTitle.value = '新增客户'
  resetForm()
  dialogVisible.value = true
}

function openEdit(row: any) {
  const item = row as CustomerItem
  dialogType.value = 'edit'
  dialogTitle.value = '编辑客户'
  Object.assign(form, {
    id: item.id,
    code: item.code || '',
    name: item.name || '',
    contact: item.contact || '',
    phone: item.phone || '',
    email: item.email || '',
    address: item.address || '',
    level: item.level || '',
    status: item.status ?? 1,
    remark: item.remark || ''
  })
  dialogVisible.value = true
}

async function submitForm() {
  try {
    await formRef.value?.validate()
  } catch {
    return
  }
  saving.value = true
  try {
    const payload: CustomerCreateParams = {
      code: form.code,
      name: form.name,
      contact: form.contact,
      phone: form.phone,
      email: form.email,
      address: form.address,
      level: form.level,
      status: form.status,
      remark: form.remark
    }
    if (dialogType.value === 'create') {
      await customerCreate(payload)
    } else {
      await customerUpdate({ id: form.id!, ...payload } as CustomerUpdateParams)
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
  const item = row as CustomerItem
  try {
    await ElMessageBox.confirm('确定删除该客户吗？', '提示', {
      type: 'error',
      icon: markRaw(Delete),
      customClass: 'delete-message-box'
    })
    await customerDelete(item.id!)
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
  try {
    await ElMessageBox.confirm(
      `确定删除选中的 ${selectedIds.value.size} 个客户吗？`,
      '提示',
      {
        type: 'error',
        icon: markRaw(Delete),
        customClass: 'delete-message-box'
      }
    )
    const ids = Array.from(selectedIds.value)
    const res: any = await customerBatchDelete(ids)
    const msg = res?.data?.message || res?.message || '操作完成'
    ElMessage.success(msg)
    selectedIds.value = new Set()
    loadList()
  } catch {
    // cancel
  }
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
  { key: 'id', dataKey: 'id', title: 'ID', width: 80, resizable: true },
  {
    key: 'code',
    dataKey: 'code',
    title: '客户编码',
    width: 140,
    resizable: true
  },
  {
    key: 'name',
    dataKey: 'name',
    title: '客户名称',
    width: 180,
    resizable: true
  },
  {
    key: 'contact',
    dataKey: 'contact',
    title: '联系人',
    width: 120,
    resizable: true
  },
  {
    key: 'phone',
    dataKey: 'phone',
    title: '电话',
    width: 140,
    resizable: true
  },
  {
    key: 'email',
    dataKey: 'email',
    title: '邮箱',
    width: 180,
    resizable: true
  },
  {
    key: 'level',
    dataKey: 'level',
    title: '等级',
    width: 100,
    resizable: true,
    cellRenderer: ({ rowData }: any) =>
      rowData.level === 'vip' ? 'VIP' : '普通'
  },
  {
    key: 'address',
    dataKey: 'address',
    title: '地址',
    width: 200,
    resizable: true
  },
  {
    key: 'status',
    dataKey: 'status',
    title: '状态',
    width: 90,
    resizable: true,
    cellRenderer: ({ rowData }: any) =>
      h(ElTag, { type: rowData.status === 1 ? 'success' : 'danger' }, () =>
        rowData.status === 1 ? '启用' : '禁用'
      )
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
            disabled: !canEdit.value,
            onClick: () => openEdit(rowData)
          },
          () => '编辑'
        ),
        h(
          ElButton,
          {
            link: true,
            type: 'danger',
            disabled: !canEdit.value,
            onClick: () => handleDelete(rowData)
          },
          () => '删除'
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
  { prop: 'id', label: 'ID' },
  { prop: 'code', label: '客户编码' },
  { prop: 'name', label: '客户名称' },
  { prop: 'contact', label: '联系人' },
  { prop: 'phone', label: '电话' },
  { prop: 'email', label: '邮箱' },
  {
    prop: 'level',
    label: '等级',
    formatter: (_r, v) => (v === 'vip' ? 'VIP' : '普通')
  },
  { prop: 'address', label: '地址' },
  {
    prop: 'status',
    label: '状态',
    formatter: (_r, v) => (v === 1 ? '启用' : '禁用')
  }
]

async function exportExcel() {
  const params = { ...query, page: 1, page_size: 99999 }
  const data: any = await customerList(params)
  const rows = data?.list || data?.records || data || []
  exportToExcel(exportColumns, rows, '客户档案')
  ElMessage.success('导出成功')
}

function saveCache() {
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify(query))
  } catch {
    // ignore
  }
}

function restoreCache() {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY)
    if (raw) Object.assign(query, JSON.parse(raw))
  } catch {
    // ignore
  }
}

onMounted(() => {
  restoreCache()
  loadList()
})

onBeforeUnmount(() => {
  saveCache()
})
</script>

<template>
  <div class="page-container">
    <el-form :inline="true" :model="query" @submit.prevent>
      <el-form-item label="客户编码">
        <el-input
          v-model="query.code"
          placeholder="请输入"
          clearable
          @keyup.enter="loadList"
        />
      </el-form-item>
      <el-form-item label="客户名称">
        <el-input
          v-model="query.name"
          placeholder="请输入"
          clearable
          @keyup.enter="loadList"
        />
      </el-form-item>
      <el-form-item label="等级">
        <el-select
          v-model="query.level"
          placeholder="全部"
          clearable
          style="width: 120px"
        >
          <el-option label="VIP" value="vip" />
          <el-option label="普通" value="normal" />
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button type="primary" @click="loadList">查询</el-button>
        <el-button @click="resetQuery">重置</el-button>
      </el-form-item>
    </el-form>

    <div class="toolbar">
      <el-button type="primary" :disabled="!canEdit" @click="openCreate"
        >新增</el-button
      >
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

    <el-dialog v-model="dialogVisible" :title="dialogTitle" width="600">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="100px">
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="客户编码" prop="code">
              <el-input v-model="form.code" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="客户名称" prop="name">
              <el-input v-model="form.name" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="联系人">
              <el-input v-model="form.contact" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="电话">
              <el-input v-model="form.phone" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="邮箱">
              <el-input v-model="form.email" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="等级">
              <el-select
                v-model="form.level"
                placeholder="请选择"
                style="width: 100%"
              >
                <el-option label="VIP" value="vip" />
                <el-option label="普通" value="normal" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="地址">
              <el-input v-model="form.address" />
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="备注">
              <el-input v-model="form.remark" type="textarea" :rows="2" />
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="状态">
              <el-radio-group v-model="form.status">
                <el-radio :value="1">启用</el-radio>
                <el-radio :value="0">禁用</el-radio>
              </el-radio-group>
            </el-form-item>
          </el-col>
        </el-row>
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
</style>
