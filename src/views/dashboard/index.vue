<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, nextTick } from 'vue'
import * as echarts from 'echarts/core'
import { BarChart, LineChart, PieChart } from 'echarts/charts'
import {
  GridComponent,
  LegendComponent,
  TooltipComponent
} from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'

echarts.use([
  BarChart,
  LineChart,
  PieChart,
  GridComponent,
  LegendComponent,
  TooltipComponent,
  CanvasRenderer
])
import {
  getDashboardOverview,
  getDashboardTrend,
  getDashboardStockByCategory,
  getDashboardTopSuppliers,
  getDashboardTopCustomers,
  getDashboardReceivablePayable
} from '@/api/dashboard'
import type { StatCard } from '@/types/layout/dashboard'

defineOptions({ name: 'Dashboard' })

const cards = ref<StatCard[]>([
  { title: '用户总数', value: '0', icon: '', color: '#409EFF' },
  { title: '物料总数', value: '0', icon: '', color: '#67C23A' },
  { title: '采购订单', value: '0', icon: '', color: '#E6A23C' },
  { title: '销售订单', value: '0', icon: '', color: '#F56C6C' },
  { title: '库存总值', value: '¥0', icon: '', color: '#909399' },
  { title: '应收账款', value: '¥0', icon: '', color: '#E6A23C' },
  { title: '应付账款', value: '¥0', icon: '', color: '#F56C6C' },
  { title: '账户余额', value: '¥0', icon: '', color: '#67C23A' }
])

const trendDays = ref(30)
const trendRef = ref<HTMLDivElement>()
const pieRef = ref<HTMLDivElement>()
const supplierRef = ref<HTMLDivElement>()
const customerRef = ref<HTMLDivElement>()
const arApRef = ref<HTMLDivElement>()

let trendChart: echarts.ECharts | null = null
let pieChart: echarts.ECharts | null = null
let supplierChart: echarts.ECharts | null = null
let customerChart: echarts.ECharts | null = null
let arApChart: echarts.ECharts | null = null

const fmtMoney = (n: number) => {
  if (n >= 100000000) return '¥' + (n / 100000000).toFixed(2) + '亿'
  if (n >= 10000) return '¥' + (n / 10000).toFixed(2) + '万'
  return '¥' + n.toFixed(2)
}

async function loadOverview() {
  const d: any = await getDashboardOverview()
  cards.value[0].value = String(d.user_count ?? 0)
  cards.value[1].value = String(d.material_count ?? 0)
  cards.value[2].value = String(d.pur_order_count ?? 0)
  cards.value[3].value = String(d.sales_order_count ?? 0)
  cards.value[4].value = fmtMoney(d.stock_value ?? 0)
  cards.value[5].value = fmtMoney(d.ar_total ?? 0)
  cards.value[6].value = fmtMoney(d.ap_total ?? 0)
  cards.value[7].value = fmtMoney(d.account_balance ?? 0)
}

async function loadTrend() {
  const d: any = await getDashboardTrend(trendDays.value)
  if (!trendChart) return
  trendChart.setOption({
    tooltip: { trigger: 'axis', valueFormatter: (v: number) => fmtMoney(v) },
    legend: { data: ['采购入库', '销售出库'], top: 0 },
    grid: { left: 50, right: 20, top: 40, bottom: 30 },
    xAxis: {
      type: 'category',
      data: d.dates,
      axisLabel: {
        formatter: (val: string) => val.slice(5)
      }
    },
    yAxis: {
      type: 'value',
      axisLabel: {
        formatter: (v: number) => (v >= 10000 ? v / 10000 + '万' : v)
      }
    },
    series: [
      {
        name: '采购入库',
        type: 'line',
        smooth: true,
        data: d.purchase,
        itemStyle: { color: '#409EFF' },
        areaStyle: { color: 'rgba(64,158,255,0.15)' }
      },
      {
        name: '销售出库',
        type: 'line',
        smooth: true,
        data: d.sales,
        itemStyle: { color: '#67C23A' },
        areaStyle: { color: 'rgba(103,194,58,0.15)' }
      }
    ]
  })
}

async function loadPie() {
  const data: any[] = (await getDashboardStockByCategory()) || []
  if (!pieChart) return
  pieChart.setOption({
    tooltip: { trigger: 'item', formatter: '{b}: ¥{c} ({d}%)' },
    legend: { bottom: 0, type: 'scroll' },
    series: [
      {
        type: 'pie',
        radius: ['40%', '68%'],
        center: ['50%', '45%'],
        avoidLabelOverlap: true,
        itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
        label: { show: true, formatter: '{b}\n{d}%' },
        data
      }
    ]
  })
}

async function loadTopSuppliers() {
  const data: { name: string; value: number }[] =
    (await getDashboardTopSuppliers(10)) || []
  if (!supplierChart) return
  const names = data.map((d) => d.name)
  const values = data.map((d) => d.value)
  supplierChart.setOption({
    tooltip: { trigger: 'axis', valueFormatter: (v: number) => fmtMoney(v) },
    grid: { left: 100, right: 30, top: 20, bottom: 30 },
    xAxis: {
      type: 'value',
      axisLabel: {
        formatter: (v: number) => (v >= 10000 ? v / 10000 + '万' : v)
      }
    },
    yAxis: {
      type: 'category',
      data: names.reverse(),
      axisLabel: { width: 90, overflow: 'truncate' }
    },
    series: [
      {
        type: 'bar',
        data: values.reverse(),
        itemStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [
            { offset: 0, color: '#56CCF2' },
            { offset: 1, color: '#2F80ED' }
          ]),
          borderRadius: [0, 4, 4, 0]
        },
        label: {
          show: true,
          position: 'right',
          formatter: (p: any) => fmtMoney(p.value)
        }
      }
    ]
  })
}

async function loadTopCustomers() {
  const data: { name: string; value: number }[] =
    (await getDashboardTopCustomers(10)) || []
  if (!customerChart) return
  const names = data.map((d) => d.name)
  const values = data.map((d) => d.value)
  customerChart.setOption({
    tooltip: { trigger: 'axis', valueFormatter: (v: number) => fmtMoney(v) },
    grid: { left: 100, right: 30, top: 20, bottom: 30 },
    xAxis: {
      type: 'value',
      axisLabel: {
        formatter: (v: number) => (v >= 10000 ? v / 10000 + '万' : v)
      }
    },
    yAxis: {
      type: 'category',
      data: names.reverse(),
      axisLabel: { width: 90, overflow: 'truncate' }
    },
    series: [
      {
        type: 'bar',
        data: values.reverse(),
        itemStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [
            { offset: 0, color: '#F2994A' },
            { offset: 1, color: '#EB5757' }
          ]),
          borderRadius: [0, 4, 4, 0]
        },
        label: {
          show: true,
          position: 'right',
          formatter: (p: any) => fmtMoney(p.value)
        }
      }
    ]
  })
}

async function loadArAp() {
  const d: any = await getDashboardReceivablePayable(6)
  if (!arApChart) return
  arApChart.setOption({
    tooltip: { trigger: 'axis', valueFormatter: (v: number) => fmtMoney(v) },
    legend: { data: ['应收账款', '应付账款'], top: 0 },
    grid: { left: 60, right: 20, top: 40, bottom: 30 },
    xAxis: { type: 'category', data: d.labels },
    yAxis: {
      type: 'value',
      axisLabel: {
        formatter: (v: number) => (v >= 10000 ? v / 10000 + '万' : v)
      }
    },
    series: [
      {
        name: '应收账款',
        type: 'bar',
        data: d.receivable,
        itemStyle: { color: '#E6A23C', borderRadius: [4, 4, 0, 0] }
      },
      {
        name: '应付账款',
        type: 'bar',
        data: d.payable,
        itemStyle: { color: '#F56C6C', borderRadius: [4, 4, 0, 0] }
      }
    ]
  })
}

function onResize() {
  trendChart?.resize()
  pieChart?.resize()
  supplierChart?.resize()
  customerChart?.resize()
  arApChart?.resize()
}

async function refreshTrend() {
  await loadTrend()
}

onMounted(async () => {
  await loadOverview()
  await nextTick()
  if (trendRef.value) trendChart = echarts.init(trendRef.value)
  if (pieRef.value) pieChart = echarts.init(pieRef.value)
  if (supplierRef.value) supplierChart = echarts.init(supplierRef.value)
  if (customerRef.value) customerChart = echarts.init(customerRef.value)
  if (arApRef.value) arApChart = echarts.init(arApRef.value)
  await Promise.all([
    loadTrend(),
    loadPie(),
    loadTopSuppliers(),
    loadTopCustomers(),
    loadArAp()
  ])
  window.addEventListener('resize', onResize)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', onResize)
  trendChart?.dispose()
  pieChart?.dispose()
  supplierChart?.dispose()
  customerChart?.dispose()
  arApChart?.dispose()
})
</script>

<template>
  <div class="dashboard-container">
    <div class="page-title">运营总览</div>

    <div class="stat-panel">
      <div class="stat-panel-title">核心指标</div>
      <div class="stat-grid">
        <div v-for="card in cards" :key="card.title" class="stat-item">
          <span class="stat-label" :style="{ color: card.color }">●</span>
          <span class="stat-name">{{ card.title }}</span>
          <span class="stat-val">{{ card.value }}</span>
        </div>
      </div>
    </div>

    <el-row :gutter="16" style="margin-top: 16px">
      <el-col :xs="24" :md="16">
        <div class="panel">
          <div class="panel-head">
            <span class="panel-title">采购 / 销售金额趋势</span>
            <el-radio-group
              v-model="trendDays"
              size="small"
              @change="refreshTrend"
            >
              <el-radio-button :value="7">近7天</el-radio-button>
              <el-radio-button :value="30">近30天</el-radio-button>
              <el-radio-button :value="90">近90天</el-radio-button>
            </el-radio-group>
          </div>
          <div ref="trendRef" class="chart" />
        </div>
      </el-col>
      <el-col :xs="24" :md="8">
        <div class="panel">
          <div class="panel-title">库存分类占比</div>
          <div ref="pieRef" class="chart" />
        </div>
      </el-col>
    </el-row>

    <el-row :gutter="16" style="margin-top: 16px">
      <el-col :xs="24" :md="12">
        <div class="panel">
          <div class="panel-title">供应商采购金额 TOP10</div>
          <div ref="supplierRef" class="chart" />
        </div>
      </el-col>
      <el-col :xs="24" :md="12">
        <div class="panel">
          <div class="panel-title">客户销售金额 TOP10</div>
          <div ref="customerRef" class="chart" />
        </div>
      </el-col>
    </el-row>

    <el-row :gutter="16" style="margin-top: 16px">
      <el-col :xs="24">
        <div class="panel">
          <div class="panel-title">近 6 个月应收 / 应付余额对比</div>
          <div ref="arApRef" class="chart" style="height: 320px" />
        </div>
      </el-col>
    </el-row>
  </div>
</template>

<style lang="scss" scoped>
.dashboard-container {
  .page-title {
    font-size: 20px;
    font-weight: 600;
    margin-bottom: 16px;
    color: #303133;
  }
  .stat-panel {
    background: #fff;
    padding: 16px 20px;
    border-radius: 6px;
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.06);
    .stat-panel-title {
      font-size: 16px;
      font-weight: 600;
      color: #303133;
      margin-bottom: 12px;
    }
    .stat-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 12px 24px;
    }
    .stat-item {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 14px;
    }
    .stat-label {
      font-size: 10px;
    }
    .stat-name {
      color: #909399;
      flex-shrink: 0;
    }
    .stat-val {
      font-size: 20px;
      font-weight: 600;
      color: #303133;
    }
    @media (max-width: 900px) {
      .stat-grid {
        grid-template-columns: repeat(2, 1fr);
      }
    }
  }
  .panel {
    background: #fff;
    padding: 20px;
    border-radius: 6px;
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.06);
    margin-bottom: 16px;
    .panel-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 16px;
    }
    .panel-title {
      font-size: 16px;
      font-weight: 600;
      color: #303133;
    }
    .chart {
      width: 100%;
      height: 360px;
    }
  }
}
</style>
