<script setup lang="ts">
import {
  ref,
  reactive,
  computed,
  onMounted,
  onBeforeUnmount,
  markRaw
} from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Delete } from '@element-plus/icons-vue'
import {
  userList,
  userCreate,
  userUpdate,
  userDelete,
  userResetPassword,
  roleGetAll
} from '@/api/system'
import type {
  UserItem,
  UserFormState,
  RoleOption,
  UserListParams
} from '@/types/system/user'
import { usePermission } from '@/composables/usePermission'
import { useUserStore } from '@/stores'

defineOptions({ name: 'SystemUser' })

const { isSuperAdmin } = usePermission()
const canEdit = computed(() => isSuperAdmin())
const userStore = useUserStore()

function isSelf(row: UserItem) {
  return userStore.user?.id === row.id
}

const CACHE_KEY = 'page:system:user:query'

const list = ref<UserItem[]>([])
const total = ref(0)
const loading = ref(false)
const saving = ref(false)
const dialogVisible = ref(false)
const dialogTitle = ref('')
const dialogType = ref<'create' | 'edit'>('create')
const resetPwdVisible = ref(false)

const roles = ref<RoleOption[]>([])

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

async function loadRoles() {
  try {
    roles.value = await roleGetAll()
  } catch {
    roles.value = []
  }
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
  dialogVisible.value = true
}

function openEdit(row: any) {
  dialogType.value = 'edit'
  dialogTitle.value = '编辑用户'
  Object.assign(form, row as UserItem)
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

function exportExcel() {
  ElMessage.info('导出功能待实现')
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
  loadRoles()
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

    <el-table :data="list" v-loading="loading" border stripe>
      <el-table-column prop="id" label="ID" width="80" />
      <el-table-column prop="username" label="账号">
        <template #default="{ row }">
          {{ row.username
          }}<span v-if="isSelf(row)" style="color: #409eff; margin-left: 4px"
            >(我)</span
          >
        </template>
      </el-table-column>
      <el-table-column prop="real_name" label="姓名" />
      <el-table-column label="角色">
        <template #default="{ row }">
          {{ roles.find((r) => r.id === row.role_id)?.name || '-' }}
        </template>
      </el-table-column>
      <el-table-column label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="row.status === 1 ? 'success' : 'danger'">
            {{ row.status === 1 ? '启用' : '禁用' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="create_time" label="创建时间" width="180" />
      <el-table-column label="操作" fixed="right" width="280">
        <template #default="{ row }">
          <el-button
            link
            type="primary"
            :disabled="!canEdit || isSelf(row)"
            @click="openEdit(row)"
            >编辑</el-button
          >
          <el-button
            link
            type="warning"
            :disabled="!canEdit || isSelf(row)"
            @click="openResetPwd(row)"
            >重置密码</el-button
          >
          <el-button
            link
            type="danger"
            :disabled="!canEdit || isSelf(row)"
            @click="handleDelete(row)"
            >删除</el-button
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
          <el-select
            v-model="form.role_id"
            placeholder="请选择"
            style="width: 100%"
          >
            <el-option
              v-for="r in roles"
              :key="r.id"
              :label="r.name"
              :value="r.id"
            />
          </el-select>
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
