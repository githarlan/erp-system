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
  roleList,
  roleCreate,
  roleUpdate,
  roleDelete,
  menuTree,
  roleMenuGet,
  roleMenuSave
} from '@/api/system'
import type {
  RoleItem,
  RoleFormState,
  RoleListParams
} from '@/types/system/role'
import type { MenuItem } from '@/types/system/menu'
import { usePermission } from '@/composables/usePermission'
import { useTableWidth } from '@/composables/useTableWidth'
import { useAutoFillColumns } from '@/composables/useAutoFillColumns'
import { useTableHeight } from '@/composables/useTableHeight'
import { useActionColWidth } from '@/composables/useActionColWidth'
import { exportToExcel } from '@/utils/export'
import type { ExportColumn } from '@/utils/export'
import { useTableScrollRestore } from '@/composables/useTableScrollRestore'

defineOptions({ name: 'SystemRole' })

const { isSuperAdmin } = usePermission()
const canEdit = computed(() => isSuperAdmin())
const tableWidth = useTableWidth()

const CACHE_KEY = 'page:system:role:query'

const list = ref<RoleItem[]>([])
const actionColWidth = useActionColWidth(list, (_row) => 3)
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

const permVisible = ref(false)
const menuTreeData = ref<MenuItem[]>([])
const checkedMenuKeys = ref<number[]>([])
const permRoleId = ref(0)

const query = reactive<RoleListParams>({
  name: '',
  code: '',
  status: undefined,
  page: 1,
  page_size: 20
})

const form = reactive<RoleFormState>({
  id: undefined,
  name: '',
  code: '',
  description: '',
  status: 1
})

const formRef = ref()
const treeRef = ref()

const rules = {
  name: [{ required: true, message: '请输入角色名称', trigger: 'blur' }],
  code: [{ required: true, message: '请输入角色编码', trigger: 'blur' }]
}

function resetForm() {
  form.id = undefined
  form.name = ''
  form.code = ''
  form.description = ''
  form.status = 1
}

function resetQuery() {
  query.name = ''
  query.code = ''
  query.status = undefined
  query.page = 1
  query.page_size = 20
  loadList()
}

async function loadList() {
  loading.value = true
  try {
    const data: any = await roleList(query)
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
  dialogTitle.value = '新增角色'
  resetForm()
  dialogVisible.value = true
}

function openEdit(row: any) {
  const item = row as RoleItem
  dialogType.value = 'edit'
  dialogTitle.value = '编辑角色'
  Object.assign(form, {
    id: item.id,
    name: item.name,
    code: item.code,
    description: item.description || '',
    status: item.status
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
    if (dialogType.value === 'create') {
      await roleCreate({
        name: form.name,
        code: form.code,
        description: form.description || undefined,
        status: form.status
      })
    } else {
      await roleUpdate({
        id: form.id!,
        name: form.name,
        code: form.code,
        description: form.description || undefined,
        status: form.status
      })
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
  const item = row as RoleItem
  try {
    await ElMessageBox.confirm('确定删除该角色吗？', '提示', {
      type: 'error',
      icon: markRaw(Delete),
      customClass: 'delete-message-box'
    })
    await roleDelete(item.id!)
    ElMessage.success('操作成功')
    loadList()
  } catch {
    // cancel
  }
}

async function openPerm(row: any) {
  const item = row as RoleItem
  permRoleId.value = item.id!
  try {
    menuTreeData.value = await menuTree()
    const checked: any = await roleMenuGet(item.id!)
    checkedMenuKeys.value = Array.isArray(checked)
      ? checked
      : checked?.ids || []
  } catch {
    menuTreeData.value = []
    checkedMenuKeys.value = []
  }
  permVisible.value = true
}

async function submitPerm() {
  saving.value = true
  try {
    const keys = treeRef.value?.getCheckedKeys(false) || []
    await roleMenuSave({ role_id: permRoleId.value, menu_ids: keys })
    ElMessage.success('操作成功')
    permVisible.value = false
  } catch {
    // handled
  } finally {
    saving.value = false
  }
}

const _rawColumns: any[] = [
  { key: 'id', dataKey: 'id', title: 'ID', width: 80, resizable: true },
  {
    key: 'name',
    dataKey: 'name',
    title: '角色名称',
    width: 160,
    resizable: true
  },
  {
    key: 'code',
    dataKey: 'code',
    title: '角色编码',
    width: 160,
    resizable: true
  },
  {
    key: 'description',
    dataKey: 'description',
    title: '角色描述',
    width: 200,
    resizable: true
  },
  {
    key: 'status',
    dataKey: 'status',
    title: '状态',
    width: 100,
    resizable: true,
    cellRenderer: ({ rowData }: any) =>
      h(ElTag, { type: rowData.status === 1 ? 'success' : 'danger' }, () =>
        rowData.status === 1 ? '启用' : '禁用'
      )
  },
  {
    key: 'create_time',
    dataKey: 'create_time',
    title: '创建时间',
    width: 180,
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
            disabled: !canEdit.value,
            onClick: () => openEdit(rowData)
          },
          () => '编辑'
        ),
        h(
          ElButton,
          {
            link: true,
            type: 'warning',
            disabled: !canEdit.value,
            onClick: () => openPerm(rowData)
          },
          () => '分配权限'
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
  { prop: 'name', label: '角色名称' },
  { prop: 'code', label: '角色编码' },
  { prop: 'description', label: '角色描述' },
  {
    prop: 'status',
    label: '状态',
    formatter: (_r, v) => (v === 1 ? '启用' : '禁用')
  },
  { prop: 'create_time', label: '创建时间' }
]

async function exportExcel() {
  const params = { ...query, page: 1, page_size: 99999 }
  const data: any = await roleList(params)
  const rows = data?.list || data?.records || data || []
  exportToExcel(exportColumns, rows, '角色列表')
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
      <el-form-item label="角色名称">
        <el-input
          v-model="query.name"
          placeholder="请输入"
          clearable
          @keyup.enter="loadList"
        />
      </el-form-item>
      <el-form-item label="角色编码">
        <el-input
          v-model="query.code"
          placeholder="请输入"
          clearable
          @keyup.enter="loadList"
        />
      </el-form-item>
      <el-form-item label="状态">
        <el-select
          v-model="query.status"
          placeholder="全部"
          clearable
          style="width: 120px"
        >
          <el-option label="启用" :value="1" />
          <el-option label="禁用" :value="0" />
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

    <el-dialog v-model="dialogVisible" :title="dialogTitle" width="560">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="100px">
        <el-form-item label="角色名称" prop="name">
          <el-input v-model="form.name" />
        </el-form-item>
        <el-form-item label="角色编码" prop="code">
          <el-input v-model="form.code" />
        </el-form-item>
        <el-form-item label="角色描述">
          <el-input v-model="form.description" type="textarea" :rows="3" />
        </el-form-item>
        <el-form-item label="状态">
          <el-radio-group v-model="form.status">
            <el-radio :value="1">启用</el-radio>
            <el-radio :value="0">禁用</el-radio>
          </el-radio-group>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitForm"
          >确定</el-button
        >
      </template>
    </el-dialog>

    <el-dialog v-model="permVisible" title="分配菜单" width="520">
      <el-tree
        ref="treeRef"
        :data="menuTreeData"
        :props="{ label: 'name', children: 'children' }"
        node-key="id"
        show-checkbox
        :default-checked-keys="checkedMenuKeys"
      />
      <template #footer>
        <el-button @click="permVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitPerm"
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
