<script setup lang="ts">
import { ref, reactive, computed, onMounted, markRaw } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Delete } from '@element-plus/icons-vue'
import { menuTree, menuCreate, menuUpdate, menuDelete } from '@/api/system'
import type {
  MenuItem,
  MenuFormState,
  MenuCreateParams
} from '@/types/system/menu'
import { usePermission } from '@/composables/usePermission'
import { useUserStore } from '@/stores'

defineOptions({ name: 'SystemMenu' })

const userStore = useUserStore()

const { isSuperAdmin } = usePermission()
const canEdit = computed(() => isSuperAdmin())

const list = ref<MenuItem[]>([])
const loading = ref(false)
const saving = ref(false)
const dialogVisible = ref(false)
const dialogTitle = ref('')
const dialogType = ref<'create' | 'edit'>('create')

const parentTreeData = computed(() => {
  const filterBtn = (nodes: MenuItem[]): MenuItem[] => {
    return nodes
      .filter((n) => n.type !== 'button')
      .map((n) => {
        if (n.children && n.children.length) {
          return { ...n, children: filterBtn(n.children) }
        }
        return { ...n }
      })
  }
  return [{ id: 0, name: '根目录', children: filterBtn(list.value) }]
})

const form = reactive<MenuFormState>({
  id: undefined,
  parent_id: 0,
  name: '',
  type: 'directory',
  path: '',
  component: '',
  icon: '',
  permission: '',
  sort: 0,
  visible: 1,
  status: 1
})

const formRef = ref()

const rules = {
  name: [{ required: true, message: '请输入菜单名称', trigger: 'blur' }],
  type: [{ required: true, message: '请选择菜单类型', trigger: 'change' }]
}

const icons = [
  'HomeFilled',
  'User',
  'UserFilled',
  'Setting',
  'Menu',
  'Document',
  'Box',
  'OfficeBuilding',
  'Shop',
  'Wallet',
  'Files',
  'Fold',
  'Expand',
  'DataBoard',
  'Tools',
  'Monitor',
  'Key',
  'Lock',
  'CircleCheck',
  'Warning'
]

function resetForm() {
  form.id = undefined
  form.parent_id = 0
  form.name = ''
  form.path = ''
  form.component = ''
  form.icon = ''
  form.type = 'directory'
  form.permission = ''
  form.sort = 0
  form.visible = 1
  form.status = 1
}

async function loadList() {
  loading.value = true
  try {
    const raw = await menuTree()
    list.value = markLevel(raw, 1)
  } catch {
    list.value = []
  } finally {
    loading.value = false
  }
}

function markLevel(nodes: MenuItem[], level: number): MenuItem[] {
  return nodes.map((n) => {
    const item: any = { ...n, _level: level }
    if (n.children && n.children.length) {
      item.children = markLevel(n.children, level + 1)
    }
    return item
  })
}

function rowClassName({ row }: { row: any }) {
  const lv = row._level || 1
  if (lv === 1) return 'menu-row-l1'
  if (lv === 2) return 'menu-row-l2'
  return 'menu-row-l3'
}

function openCreate() {
  dialogType.value = 'create'
  dialogTitle.value = '新增菜单'
  resetForm()
  dialogVisible.value = true
}

function openEdit(row: any) {
  const item = row as MenuItem
  dialogType.value = 'edit'
  dialogTitle.value = '编辑菜单'
  form.id = item.id
  form.parent_id = item.parent_id
  form.name = item.name
  form.path = item.path || ''
  form.component = item.component || ''
  form.icon = item.icon || ''
  form.type = item.type
  form.permission = item.permission || ''
  form.sort = item.sort
  form.visible = item.visible
  form.status = 1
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
    const payload: MenuCreateParams = {
      parent_id: form.parent_id,
      name: form.name,
      type: form.type,
      path: form.path || undefined,
      component: form.component || undefined,
      icon: form.icon || undefined,
      permission: form.permission || undefined,
      sort: form.sort,
      visible: form.visible,
      status: form.status
    }
    if (dialogType.value === 'create') {
      await menuCreate(payload)
    } else {
      await menuUpdate({ id: form.id!, ...payload })
    }
    ElMessage.success('操作成功')
    dialogVisible.value = false
    loadList()
    userStore.refreshMenuTree()
  } catch {
    // handled
  } finally {
    saving.value = false
  }
}

async function handleDelete(row: any) {
  const item = row as MenuItem
  try {
    await ElMessageBox.confirm('确定删除该菜单吗？', '提示', {
      type: 'error',
      icon: markRaw(Delete),
      customClass: 'delete-message-box'
    })
    await menuDelete(item.id!)
    ElMessage.success('操作成功')
    loadList()
    userStore.refreshMenuTree()
  } catch {
    // cancel
  }
}

function renderRowIcon(row: any) {
  const type = (row as MenuItem).type
  const map: Record<string, string> = {
    directory: 'Folder',
    menu: 'Document',
    button: 'Operation'
  }
  return map[type] || 'Document'
}

onMounted(() => {
  loadList()
})
</script>

<template>
  <div class="page-container">
    <div class="toolbar">
      <el-button type="primary" :disabled="!canEdit" @click="openCreate"
        >新增</el-button
      >
    </div>

    <el-table
      :data="list"
      v-loading="loading"
      border
      row-key="id"
      default-expand-all
      :tree-props="{ children: 'children' }"
      :row-class-name="rowClassName"
    >
      <el-table-column prop="name" label="菜单名称" width="220">
        <template #default="{ row }">
          <el-icon style="margin-right: 4px"
            ><component :is="renderRowIcon(row)"
          /></el-icon>
          {{ row.name }}
        </template>
      </el-table-column>
      <el-table-column label="类型" width="100">
        <template #default="{ row }">
          <el-tag size="small">
            {{
              row.type === 'directory'
                ? '目录'
                : row.type === 'menu'
                  ? '菜单'
                  : '按钮'
            }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column
        prop="path"
        label="路由路径"
        width="200"
        show-overflow-tooltip
      />
      <el-table-column
        prop="component"
        label="组件路径"
        width="200"
        show-overflow-tooltip
      />
      <el-table-column label="图标" width="80">
        <template #default="{ row }">
          <el-icon v-if="row.icon"><component :is="row.icon" /></el-icon>
        </template>
      </el-table-column>
      <el-table-column
        prop="permission"
        label="权限标识"
        width="160"
        show-overflow-tooltip
      />
      <el-table-column prop="sort" label="排序" width="80" />
      <el-table-column label="是否显示" min-width="80">
        <template #default="{ row }">
          {{ row.visible === 1 ? '是' : '否' }}
        </template>
      </el-table-column>
      <el-table-column label="操作" fixed="right" width="180">
        <template #default="{ row }">
          <el-button
            link
            type="primary"
            :disabled="!canEdit"
            @click="openEdit(row)"
            >编辑</el-button
          >
          <el-button
            link
            type="danger"
            :disabled="!canEdit"
            @click="handleDelete(row)"
            >删除</el-button
          >
        </template>
      </el-table-column>
    </el-table>

    <el-dialog v-model="dialogVisible" :title="dialogTitle" width="600">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="100px">
        <el-form-item label="上级菜单">
          <el-tree-select
            v-model="form.parent_id"
            :data="parentTreeData"
            :props="{ label: 'name', children: 'children' }"
            node-key="id"
            check-strictly
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="类型" prop="type">
          <el-radio-group v-model="form.type">
            <el-radio value="directory">目录</el-radio>
            <el-radio value="menu">菜单</el-radio>
            <el-radio value="button">按钮</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="菜单名称" prop="name">
          <el-input v-model="form.name" />
        </el-form-item>
        <el-form-item v-if="form.type !== 'button'" label="路由路径">
          <el-input v-model="form.path" />
        </el-form-item>
        <el-form-item v-if="form.type === 'menu'" label="组件路径">
          <el-input
            v-model="form.component"
            placeholder="例如：system/user/index"
          />
        </el-form-item>
        <el-form-item v-if="form.type !== 'button'" label="图标">
          <el-input v-model="form.icon" placeholder="图标名称" />
          <div class="icon-picker">
            <el-icon
              v-for="ic in icons"
              :key="ic"
              class="icon-item"
              :class="{ active: form.icon === ic }"
              @click="form.icon = ic"
            >
              <component :is="ic" />
            </el-icon>
          </div>
        </el-form-item>
        <el-form-item label="权限标识">
          <el-input v-model="form.permission" />
        </el-form-item>
        <el-form-item label="排序">
          <el-input-number v-model="form.sort" :min="0" />
        </el-form-item>
        <el-form-item label="是否显示">
          <el-radio-group v-model="form.visible">
            <el-radio :value="1">是</el-radio>
            <el-radio :value="0">否</el-radio>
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
  .icon-picker {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 8px;
    .icon-item {
      width: 32px;
      height: 32px;
      display: flex;
      align-items: center;
      justify-content: center;
      border: 1px solid #dcdfe6;
      border-radius: 4px;
      cursor: pointer;
      &:hover,
      &.active {
        border-color: #409eff;
        color: #409eff;
      }
    }
  }
  :deep(.menu-row-l1) {
    background-color: #e8ecf1 !important;
    td {
      background-color: #e8ecf1 !important;
      font-weight: 600;
    }
  }
  :deep(.menu-row-l2) {
    background-color: #f2f4f8 !important;
    td {
      background-color: #f2f4f8 !important;
    }
  }
  :deep(.menu-row-l3) {
    background-color: #fff !important;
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
