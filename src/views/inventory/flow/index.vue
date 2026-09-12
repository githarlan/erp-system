<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { getFlowList } from '@/api/inventory'
import type { TagMap } from '@/types/common/global'

defineOptions({ name: 'InvStockFlow' })

const list = ref<any[]>([])
const total = ref(0)
const loading = ref(false)

const query = reactive({
  keyword: '',
  flow_type: '' as string,
  page: 1,
  page_size: 20
})

const flowTypeMap: TagMap = {
  purchase_in: { type: 'success', label: '采购入库' },
  sale_out: { type: 'danger', label: '销售出库' },
  stock_in: { type: 'primary', label: '盘盈入库' },
  stock_out: { type: 'warning', label: '盘亏出库' },
  stocktake: { type: 'info', label: '盘点' },
  adjust: { type: 'info', label: '调整' }
}

function resetQuery() {
  query.keyword = ''
  query.flow_type = ''
  query.page = 1
  query.page_size = 20
  loadList()
}

async function loadList() {
  loading.value = true
  try {
    const params: any = { page: query.page, page_size: query.page_size }
    if (query.keyword) params.keyword = query.keyword
    if (query.flow_type) params.flow_type = query.flow_type
    const data: any = await getFlowList(params)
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
      <el-form-item label="流水类型">
        <el-select
          v-model="query.flow_type"
          placeholder="全部"
          clearable
          style="width: 140px"
        >
          <el-option label="采购入库" value="purchase_in" />
          <el-option label="销售出库" value="sale_out" />
          <el-option label="盘盈入库" value="stock_in" />
          <el-option label="盘亏出库" value="stock_out" />
          <el-option label="盘点" value="stocktake" />
          <el-option label="调整" value="adjust" />
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button type="primary" @click="loadList">查询</el-button>
        <el-button @click="resetQuery">重置</el-button>
      </el-form-item>
    </el-form>

    <el-table :data="list" v-loading="loading" border stripe>
      <el-table-column prop="create_time" label="时间" width="170" />
      <el-table-column label="流水类型" width="110">
        <template #default="{ row }">
          <el-tag :type="flowTypeMap[row.flow_type]?.type || 'info'">
            {{ flowTypeMap[row.flow_type]?.label || row.flow_type }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="biz_no" label="业务单据号" width="180" />
      <el-table-column prop="material_code" label="物料编码" width="140" />
      <el-table-column prop="material_name" label="物料名称" />
      <el-table-column label="变动数量" width="110">
        <template #default="{ row }">
          <span
            :style="{
              color: (row.change_qty ?? 0) >= 0 ? '#67c23a' : '#f56c6c'
            }"
          >
            {{ (row.change_qty ?? 0) >= 0 ? '+' : ''
            }}{{ parseFloat(row.change_qty ?? 0).toFixed(2) }}
          </span>
        </template>
      </el-table-column>
      <el-table-column label="变动前" width="100">
        <template #default="{ row }">
          {{ parseFloat(row.before_qty ?? 0).toFixed(2) }}
        </template>
      </el-table-column>
      <el-table-column label="变动后" width="100">
        <template #default="{ row }">
          {{ parseFloat(row.after_qty ?? 0).toFixed(2) }}
        </template>
      </el-table-column>
      <el-table-column label="单价" width="100">
        <template #default="{ row }">
          {{ parseFloat(row.price ?? 0).toFixed(2) }}
        </template>
      </el-table-column>
      <el-table-column label="金额" width="110">
        <template #default="{ row }">
          {{ parseFloat(row.amount ?? 0).toFixed(2) }}
        </template>
      </el-table-column>
      <el-table-column prop="remark" label="备注" show-overflow-tooltip />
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
  </div>
</template>

<style lang="scss" scoped>
.page-container {
  background: #fff;
  padding: 16px;
  border-radius: 6px;
}
</style>
