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
import { ElMessage, ElMessageBox, ElTag, ElButton } from 'element-plus'
import { Delete } from '@element-plus/icons-vue'
import {
  accountList,
  accountCreate,
  accountUpdate,
  accountDelete
} from '@/api/basic'
import type {
  AccountType,
  AccountItem,
  AccountFormState,
  AccountListParams,
  AccountCreateParams,
  AccountUpdateParams
} from '@/types/basic/account'
import { usePermission } from '@/composables/usePermission'
import { useTableWidth } from '@/composables/useTableWidth'
import { useAutoFillColumns } from '@/composables/useAutoFillColumns'
import { useTableHeight } from '@/composables/useTableHeight'
import { useActionColWidth } from '@/composables/useActionColWidth'
import { exportToExcel } from '@/utils/export'
import type { ExportColumn } from '@/utils/export'
import { useTableScrollRestore } from '@/composables/useTableScrollRestore'

defineOptions({ name: 'BasicAccount' })

const { isSuperAdmin } = usePermission()
const canEdit = computed(() => isSuperAdmin())
const tableWidth = useTableWidth()

const CACHE_KEY = 'page:basic:account:query'

const list = ref<AccountItem[]>([])
const actionColWidth = useActionColWidth(list, (_row) => 2)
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

const query = reactive<AccountListParams>({
  code: '',
  name: '',
  type: undefined,
  status: undefined,
  page: 1,
  page_size: 20
})

const form = reactive<AccountFormState>({
  id: undefined,
  code: '',
  name: '',
  type: 'bank',
  bank_name: '',
  bank_account: '',
  holder: '',
  opening_balance: 0,
  currency: 'CNY',
  status: 1,
  remark: ''
})

const formRef = ref()

const rules = {
  code: [{ required: true, message: '请输入账户编码', trigger: 'blur' }],
  name: [{ required: true, message: '请输入账户名称', trigger: 'blur' }],
  type: [{ required: true, message: '请选择账户类型', trigger: 'change' }],
  opening_balance: [
    { required: true, message: '请输入期初余额', trigger: 'blur' }
  ]
}

function resetForm() {
  form.id = undefined
  form.code = ''
  form.name = ''
  form.type = 'bank'
  form.bank_name = ''
  form.bank_account = ''
  form.holder = ''
  form.opening_balance = 0
  form.currency = 'CNY'
  form.status = 1
  form.remark = ''
}

function resetQuery() {
  query.code = ''
  query.name = ''
  query.type = undefined
  query.status = undefined
  query.page = 1
  query.page_size = 20
  loadList()
}

async function loadList() {
  loading.value = true
  try {
    const data: any = await accountList(query)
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
  dialogTitle.value = '新增结算账户'
  resetForm()
  dialogVisible.value = true
}

function openEdit(row: any) {
  const item = row as AccountItem
  dialogType.value = 'edit'
  dialogTitle.value = '编辑结算账户'
  Object.assign(form, {
    id: item.id,
    code: item.code || '',
    name: item.name || '',
    type: (item.type || 'bank') as AccountType,
    bank_name: item.bank_name || '',
    bank_account: item.bank_account || '',
    holder: item.holder || '',
    opening_balance: item.opening_balance ?? 0,
    currency: item.currency || 'CNY',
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
    const payload: AccountCreateParams = {
      code: form.code,
      name: form.name,
      type: form.type,
      bank_name: form.bank_name,
      bank_account: form.bank_account,
      holder: form.holder,
      opening_balance: form.opening_balance,
      currency: form.currency,
      status: form.status,
      remark: form.remark
    }
    if (dialogType.value === 'create') {
      await accountCreate(payload)
    } else {
      await accountUpdate({ id: form.id!, ...payload } as AccountUpdateParams)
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
  const item = row as AccountItem
  try {
    await ElMessageBox.confirm('确定删除该账户吗？', '提示', {
      type: 'error',
      icon: markRaw(Delete),
      customClass: 'delete-message-box'
    })
    await accountDelete(item.id!)
    ElMessage.success('操作成功')
    loadList()
  } catch {
    // cancel
  }
}

const _rawColumns: any[] = [
  { key: 'id', dataKey: 'id', title: 'ID', width: 80, resizable: true },
  {
    key: 'code',
    dataKey: 'code',
    title: '账户编码',
    width: 140,
    resizable: true
  },
  {
    key: 'name',
    dataKey: 'name',
    title: '账户名称',
    width: 160,
    resizable: true
  },
  {
    key: 'type',
    dataKey: 'type',
    title: '类型',
    width: 100,
    resizable: true,
    cellRenderer: ({ rowData }: any) =>
      h(ElTag, () =>
        rowData.type === 'bank'
          ? '银行账户'
          : rowData.type === 'cash'
            ? '现金账户'
            : '其他'
      )
  },
  {
    key: 'bank_name',
    dataKey: 'bank_name',
    title: '开户行',
    width: 140,
    resizable: true
  },
  {
    key: 'bank_account',
    dataKey: 'bank_account',
    title: '银行账号',
    width: 160,
    resizable: true
  },
  {
    key: 'holder',
    dataKey: 'holder',
    title: '开户人',
    width: 120,
    resizable: true
  },
  {
    key: 'currency',
    dataKey: 'currency',
    title: '币种',
    width: 80,
    resizable: true
  },
  {
    key: 'opening_balance',
    dataKey: 'opening_balance',
    title: '期初余额',
    width: 120,
    resizable: true
  },
  {
    key: 'balance',
    dataKey: 'balance',
    title: '当前余额',
    width: 120,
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
  { prop: 'code', label: '账户编码' },
  { prop: 'name', label: '账户名称' },
  {
    prop: 'type',
    label: '类型',
    formatter: (_r, v) =>
      v === 'bank' ? '银行账户' : v === 'cash' ? '现金账户' : '其他'
  },
  { prop: 'bank_name', label: '开户行' },
  { prop: 'bank_account', label: '银行账号' },
  { prop: 'holder', label: '开户人' },
  { prop: 'currency', label: '币种' },
  { prop: 'opening_balance', label: '期初余额' },
  { prop: 'balance', label: '当前余额' },
  {
    prop: 'status',
    label: '状态',
    formatter: (_r, v) => (v === 1 ? '启用' : '禁用')
  }
]

async function exportExcel() {
  const params = { ...query, page: 1, page_size: 99999 }
  const data: any = await accountList(params)
  const rows = data?.list || data?.records || data || []
  exportToExcel(exportColumns, rows, '结算账户')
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
      <el-form-item label="账户编码">
        <el-input
          v-model="query.code"
          placeholder="请输入"
          clearable
          @keyup.enter="loadList"
        />
      </el-form-item>
      <el-form-item label="账户名称">
        <el-input
          v-model="query.name"
          placeholder="请输入"
          clearable
          @keyup.enter="loadList"
        />
      </el-form-item>
      <el-form-item label="类型">
        <el-select
          v-model="query.type"
          placeholder="全部"
          clearable
          style="width: 120px"
        >
          <el-option label="银行账户" value="bank" />
          <el-option label="现金账户" value="cash" />
          <el-option label="其他" value="other" />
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

    <el-dialog v-model="dialogVisible" :title="dialogTitle" width="600">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="120px">
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="账户编码" prop="code">
              <el-input v-model="form.code" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="账户名称" prop="name">
              <el-input v-model="form.name" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="账户类型" prop="type">
              <el-select v-model="form.type" style="width: 100%">
                <el-option label="银行账户" value="bank" />
                <el-option label="现金账户" value="cash" />
                <el-option label="其他" value="other" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="币种">
              <el-input v-model="form.currency" />
            </el-form-item>
          </el-col>
          <el-col v-if="form.type === 'bank'" :span="12">
            <el-form-item label="开户行">
              <el-input v-model="form.bank_name" />
            </el-form-item>
          </el-col>
          <el-col v-if="form.type === 'bank'" :span="12">
            <el-form-item label="银行账号">
              <el-input v-model="form.bank_account" />
            </el-form-item>
          </el-col>
          <el-col v-if="form.type === 'bank'" :span="24">
            <el-form-item label="开户人">
              <el-input v-model="form.holder" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="期初余额" prop="opening_balance">
              <el-input-number
                v-model="form.opening_balance"
                :precision="2"
                :step="0.01"
                style="width: 100%"
              />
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
