<script setup lang="ts">
import { ref, reactive, onMounted, markRaw } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Delete } from '@element-plus/icons-vue'
import { getStockList, adjustStock } from '@/api/inventory'

defineOptions({ name: 'InvStock' })

const list = ref<any[]>([])
const total = ref(0)
const loading = ref(false)
const saving = ref(false)
const dialogVisible = ref(false)

const query = reactive({
  keyword: '',
  page: 1,
  page_size: 20
})

const form = reactive({
  material_id: undefined as number | undefined,
  material_code: '',
  material_name: '',
  qty: 0,
  price: 0,
  remark: ''
})

function resetQuery() {
  query.keyword = ''
  query.page = 1
  query.page_size = 20
  loadList()
}

async function loadList() {
  loading.value = true
  try {
    const params: any = { page: query.page, page_size: query.page_size }
    if (query.keyword) params.keyword = query.keyword
    const data: any = await getStockList(params)
    list.value = data?.list || data?.records || data || []
    total.value = data?.total || list.value.length
  } catch {
    list.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function openAdjust(row: any) {
  form.material_id = row.id ?? row.material_id
  form.material_code = row.material_code || row.code || ''
  form.material_name = row.material_name || row.name || ''
  form.qty = 0
  form.price = row.cost_price ?? row.price ?? 0
  form.remark = ''
  dialogVisible.value = true
}

async function submitAdjust() {
  if (!form.material_id) {
    ElMessage.warning('物料信息缺失')
    return
  }
  saving.value = true
  try {
    await ElMessageBox.confirm(
      `确定调整库存吗？${
        form.qty > 0
          ? `将入库 ${form.qty}`
          : form.qty < 0
          ? `将出库 ${Math.abs(form.qty)}`
          : ''
      }`,
      '提示',
      {
        type: 'warning',
        customClass: 'delete-message-box'
      }
    )
    await adjustStock({
      material_id: form.material_id,
      qty: parseFloat(String(form.qty)) || 0,
      price: parseFloat(String(form.price)) || 0,
      remark: form.remark || undefined
    })
    ElMessage.success('操作成功')
    dialogVisible.value = false
    loadList()
  } catch {
    // handled or cancel
  } finally {
    saving.value = false
  }
}

onMounted(() => {
  loadList()
})
</script>

<template>
  <div class="page-container">
    <el-form :inline="true" :model="query" @submit.prevent>
      <el-form-item label="物料编码/名称">
        <el-input
          v-model="query.keyword"
          placeholder="请输入"
          clearable
          @keyup.enter="loadList"
        />
      </el-form-item>
      <el-form-item>
        <el-button type="primary" @click="loadList">查询</el-button>
        <el-button @click="resetQuery">重置</el-button>
      </el-form-item>
    </el-form>

    <el-table :data="list" v-loading="loading" border stripe>
      <el-table-column prop="material_code" label="物料编码" width="140" />
      <el-table-column prop="material_name" label="物料名称" />
      <el-table-column prop="spec" label="规格" width="140" />
      <el-table-column prop="unit" label="单位" width="80" />
      <el-table-column label="当前库存" width="110">
        <template #default="{ row }">
          <span :style="{ color: (row.qty ?? 0) <= 0 ? '#f56c6c' : '' }">
            {{ parseFloat(row.qty ?? 0).toFixed(2) }}
          </span>
        </template>
      </el-table-column>
      <el-table-column label="成本价" width="100">
        <template #default="{ row }">
          {{ parseFloat(row.cost_price ?? 0).toFixed(2) }}
        </template>
      </el-table-column>
      <el-table-column label="库存金额" width="110">
        <template #default="{ row }">
          {{ parseFloat(row.stock_amount ?? ((row.qty || 0) * (row.cost_price || 0))).toFixed(2) }}
        </template>
      </el-table-column>
      <el-table-column prop="update_time" label="最后更新时间" width="170" />
      <el-table-column label="操作" fixed="right" width="120">
        <template #default="{ row }">
          <el-button plain size="small" type="warning" @click="openAdjust(row)">调整库存</el-button>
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

    <el-dialog v-model="dialogVisible" title="调整库存" width="500">
      <el-form label-width="100px">
        <el-form-item label="物料编码">
          <el-input :model-value="form.material_code" disabled />
        </el-form-item>
        <el-form-item label="物料名称">
          <el-input :model-value="form.material_name" disabled />
        </el-form-item>
        <el-form-item label="数量" required>
          <el-input-number
            v-model="form.qty"
            :precision="2"
            style="width: 100%"
          />
          <div style="font-size: 12px; color: #909399; margin-top: 4px">
            正数为入库，负数为出库
          </div>
        </el-form-item>
        <el-form-item label="单价">
          <el-input-number
            v-model="form.price"
            :min="0"
            :precision="2"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="form.remark" type="textarea" :rows="2" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitAdjust">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style lang="scss" scoped>
.page-container {
  background: #fff;
  padding: 16px;
  border-radius: 6px;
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
