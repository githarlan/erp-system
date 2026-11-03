<script setup lang="ts">
import {
  ref,
  reactive,
  computed,
  onMounted,
  onBeforeUnmount,
  markRaw,
  h,
  nextTick
} from 'vue'
import { ElMessage, ElMessageBox, ElTag, ElButton } from 'element-plus'
import { Delete, Loading } from '@element-plus/icons-vue'
import {
  userList,
  userCreate,
  userUpdate,
  userDelete,
  userResetPassword,
  roleList
} from '@/api/system'
import type {
  UserItem,
  UserFormState,
  UserListParams
} from '@/types/system/user'
import { usePermission } from '@/composables/usePermission'
import { useTableWidth } from '@/composables/useTableWidth'
import { useAutoFillColumns } from '@/composables/useAutoFillColumns'
import { useTableHeight } from '@/composables/useTableHeight'
import { useActionColWidth } from '@/composables/useActionColWidth'
import { useUserStore } from '@/stores'
import { exportToExcel } from '@/utils/export'
import type { ExportColumn } from '@/utils/export'
import { useTableScrollRestore } from '@/composables/useTableScrollRestore'

defineOptions({ name: 'SystemUser' })

const { isSuperAdmin } = usePermission()
const canEdit = computed(() => isSuperAdmin())
const tableWidth = useTableWidth()
const userStore = useUserStore()

function isSelf(row: UserItem) {
  return userStore.user?.id === row.id
}

const CACHE_KEY = 'page:system:user:query'

const list = ref<UserItem[]>([])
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
const resetPwdVisible = ref(false)

const roleOptions = ref<any[]>([])
const rolePage = ref(1)
const rolePageSize = 50
const roleHasMore = ref(true)
const roleLoading = ref(false)
const roleAppending = ref(false)

const roleV2Options = computed(() =>
  roleOptions.value.map((m) => ({ value: m.id, label: m.name }))
)

const query = reactive<UserListParams>({
  username: '',
  real_name: '',
  status: undefined,
  page: 1,
  page_size: 20
})

const form = reactive<UserFormState>({
  id: undefined,
  username: '',
  real_name: '',
  role_id: null,
  status: 1,
  password: ''
})

const resetPwdForm = reactive({
  id: 0,
  password: ''
})

const formRef = ref()
const resetPwdRef = ref()

const rules = {
  username: [{ required: true, message: '请输入账号', trigger: 'blur' }],
  real_name: [{ required: true, message: '请输入姓名', trigger: 'blur' }],
  role_id: [{ required: true, message: '请选择角色', trigger: 'change' }],
  password: [
    { required: true, message: '请输入密码', trigger: 'blur' },
    { min: 6, message: '密码至少 6 位', trigger: 'blur' }
  ]
}

function resetForm() {
  form.id = undefined
  form.username = ''
  form.real_name = ''
  form.role_id = null
  form.status = 1
  form.password = ''
}

function resetQuery() {
  query.username = ''
  query.real_name = ''
  query.status = undefined
  query.page = 1
  query.page_size = 20
  loadList()
}

async function loadRole(keyword = '', append = false) {
  if (roleLoading.value || roleAppending.value) return
  if (!append) {
    rolePage.value = 1
    roleOptions.value = []
    roleHasMore.value = true
    roleLoading.value = true
  } else {
    roleAppending.value = true
  }
  if (!roleHasMore.value) {
    roleLoading.value = false
    roleAppending.value = false
    return
  }
  try {
    const data: any = await roleList({
      keyword,
      page: rolePage.value,
      page_size: rolePageSize
    })
    const pageData: any[] = data?.list || data?.records || data || []
    roleOptions.value = append ? [...roleOptions.value, ...pageData] : pageData
    roleHasMore.value = rolePage.value * rolePageSize < (data?.total || 0)
    rolePage.value++
  } catch {
    roleOptions.value = append ? roleOptions.value : []
    roleHasMore.value = false
  } finally {
    roleLoading.value = false
    roleAppending.value = false
  }
}

function onRoleRemoteSearch(query: string) {
  loadRole(query, false)
}

function onRoleEndReached(direction: string) {
  if (direction !== 'bottom') return
  const scrollEl = document.querySelector(
    '.role-select-v2-popper .el-vl__window'
  ) as HTMLElement | null
  const savedScrollTop = scrollEl?.scrollTop || 0
  loadRole('', true).then(() => {
    nextTick(() => {
      const el = document.querySelector(
        '.role-select-v2-popper .el-vl__window'
      ) as HTMLElement | null
      if (el) el.scrollTop = savedScrollTop
    })
  })
}

async function loadList() {
  loading.value = true
  try {
    const data: any = await userList(query)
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
  dialogTitle.value = '新增用户'
  resetForm()
  loadRole('')
  dialogVisible.value = true
}

function openEdit(row: any) {
  dialogType.value = 'edit'
  dialogTitle.value = '编辑用户'
  Object.assign(form, row as UserItem)
  loadRole('')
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
    const roleIds = form.role_id != null ? [form.role_id] : []
    if (dialogType.value === 'create') {
      await userCreate({
        username: form.username,
        password: form.password!,
        real_name: form.real_name,
        status: form.status,
        role_ids: roleIds
      })
    } else {
      await userUpdate({
        id: form.id!,
        real_name: form.real_name,
        password: form.password || undefined,
        status: form.status,
        role_ids: roleIds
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
  const item = row as UserItem
  try {
    await ElMessageBox.confirm('确定删除该用户吗？', '提示', {
      type: 'error',
      icon: markRaw(Delete),
      customClass: 'delete-message-box'
    })
    console.log('[DEBUG] delete row:', item, 'id:', item.id)
    await userDelete(item.id!)
    ElMessage.success('操作成功')
    loadList()
  } catch (e: any) {
    if (e !== 'cancel' && e !== 'close') {
      console.error('[DELETE ERROR]', e)
    }
  }
}

function openResetPwd(row: any) {
  const item = row as UserItem
  resetPwdForm.id = item.id!
  resetPwdForm.password = ''
  resetPwdVisible.value = true
}

async function submitResetPwd() {
  try {
    await resetPwdRef.value?.validate()
  } catch {
    return
  }
  saving.value = true
  try {
    await userResetPassword(resetPwdForm.id, {
      password: resetPwdForm.password
    })
    ElMessage.success('操作成功')
    resetPwdVisible.value = false
  } catch {
    // handled
  } finally {
    saving.value = false
  }
}

const _rawColumns: any[] = [
  { key: 'id', dataKey: 'id', title: 'ID', width: 80, resizable: true },
  {
    key: 'username',
    dataKey: 'username',
    title: '账号',
    width: 160,
    resizable: true,
    cellRenderer: ({ rowData }: any) =>
      h('span', [
        rowData.username,
        isSelf(rowData)
          ? h('span', { style: 'color: #409eff; margin-left: 4px' }, '(我)')
          : null
      ])
  },
  {
    key: 'real_name',
    dataKey: 'real_name',
    title: '姓名',
    width: 120,
    resizable: true
  },
  {
    key: 'role',
    dataKey: 'role',
    title: '角色',
    width: 140,
    resizable: true,
    cellRenderer: ({ rowData }: any) =>
      roleOptions.value.find((r) => r.id === rowData.role_id)?.name || '-'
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
            disabled: !(canEdit.value && !isSelf(rowData)),
            onClick: () => openEdit(rowData)
          },
          () => '编辑'
        ),
        h(
          ElButton,
          {
            link: true,
            type: 'warning',
            disabled: !(canEdit.value && !isSelf(rowData)),
            onClick: () => openResetPwd(rowData)
          },
          () => '重置密码'
        ),
        h(
          ElButton,
          {
            link: true,
            type: 'danger',
            disabled: !(canEdit.value && !isSelf(rowData)),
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
  { prop: 'username', label: '账号' },
  { prop: 'real_name', label: '姓名' },
  {
    prop: 'role_id',
    label: '角色',
    formatter: (_r, v) => roleOptions.value.find((r) => r.id === v)?.name || '-'
  },
  {
    prop: 'status',
    label: '状态',
    formatter: (_r, v) => (v === 1 ? '启用' : '禁用')
  },
  { prop: 'create_time', label: '创建时间' }
]

async function exportExcel() {
  const params = { ...query, page: 1, page_size: 99999 }
  const data: any = await userList(params)
  const rows = data?.list || data?.records || data || []
  exportToExcel(exportColumns, rows, '用户列表')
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
    if (raw) {
      const cached = JSON.parse(raw)
      Object.assign(query, cached)
    }
  } catch {
    // ignore
  }
}

onMounted(() => {
  restoreCache()
  loadRole('')
  loadList()
})

onBeforeUnmount(() => {
  saveCache()
})
</script>

<template>
  <div class="page-container">
    <el-form :inline="true" :model="query" @submit.prevent>
      <el-form-item label="账号">
        <el-input
          v-model="query.username"
          placeholder="请输入"
          clearable
          @keyup.enter="loadList"
        />
      </el-form-item>
      <el-form-item label="姓名">
        <el-input
          v-model="query.real_name"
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

    <el-dialog v-model="dialogVisible" :title="dialogTitle" width="600">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="100px">
        <el-form-item label="账号" prop="username">
          <el-input v-model="form.username" :disabled="dialogType === 'edit'" />
        </el-form-item>
        <el-form-item label="姓名" prop="real_name">
          <el-input v-model="form.real_name" />
        </el-form-item>
        <el-form-item
          v-if="dialogType === 'create'"
          label="密码"
          prop="password"
        >
          <el-input v-model="form.password" type="password" show-password />
        </el-form-item>
        <el-form-item label="角色" prop="role_id">
          <el-select-v2
            v-model="form.role_id"
            :options="roleV2Options"
            filterable
            remote
            remote-show-suffix
            clearable
            :loading="roleLoading"
            popper-class="role-select-v2-popper"
            placeholder="请选择"
            style="width: 100%"
            :remote-method="onRoleRemoteSearch"
            @end-reached="onRoleEndReached"
          >
            <template #footer>
              <div
                v-if="roleAppending"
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
                v-else-if="!roleHasMore && roleOptions.length > 0"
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

    <el-dialog v-model="resetPwdVisible" title="重置密码" width="480">
      <el-form
        ref="resetPwdRef"
        :model="resetPwdForm"
        :rules="{ password: rules.password }"
        label-width="100px"
      >
        <el-form-item label="新密码" prop="password">
          <el-input
            v-model="resetPwdForm.password"
            type="password"
            show-password
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="resetPwdVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitResetPwd"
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
.role-select-v2-popper {
  z-index: 3000 !important;
}
</style>
