<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import * as echarts from 'echarts'
import { getDashboardScreen } from '@/api/dashboard'

defineOptions({ name: 'Screen' })

const router = useRouter()

/* ============================ 数据 ============================ */
const overview = reactive<Record<string, number>>({})
const trend = reactive({
  dates: [] as string[],
  purchase: [] as number[],
  sales: [] as number[]
})
const stockCategory = ref<{ name: string; value: number }[]>([])
const topSuppliers = ref<{ name: string; value: number }[]>([])
const topCustomers = ref<{ name: string; value: number }[]>([])
const arAp = reactive({
  labels: [] as string[],
  receivable: [] as number[],
  payable: [] as number[]
})
const lowStock = ref<any[]>([])
const flows = ref<any[]>([])
const receipts = ref<any[]>([])
const serverTime = ref('')
const loading = ref(false)

/* ============================ 数字滚动 ============================ */
const counters = reactive<Record<string, number>>({})
let animId = 0

function countUp(targets: Record<string, number>) {
  cancelAnimationFrame(animId)
  const from: Record<string, number> = {}
  Object.keys(targets).forEach((k) => {
    from[k] = Number(counters[k] || 0)
  })
  const start = performance.now()
  const duration = 1100
  const tick = (now: number) => {
    const p = Math.min(1, (now - start) / duration)
    const e = 1 - Math.pow(1 - p, 3)
    Object.keys(targets).forEach((k) => {
      counters[k] = from[k] + (targets[k] - from[k]) * e
    })
    if (p < 1) animId = requestAnimationFrame(tick)
  }
  animId = requestAnimationFrame(tick)
}

const categoryTotal = computed(() =>
  stockCategory.value.reduce((sum, item) => sum + Number(item.value || 0), 0)
)

/* ============================ 指标卡 ============================ */
const kpis = computed(() => [
  { key: 'stock_value', label: '库存总值', unit: '元', color: '#00e5ff', money: true },
  { key: 'ar_total', label: '应收余额', unit: '元', color: '#4d8bff', money: true },
  { key: 'ap_total', label: '应付余额', unit: '元', color: '#a06bff', money: true },
  { key: 'account_balance', label: '账户余额', unit: '元', color: '#00ffa3', money: true },
  { key: 'material_count', label: '物料种类', unit: '种', color: '#37c2ff', money: false },
  { key: 'pur_order_count', label: '采购订单', unit: '单', color: '#ffb020', money: false },
  { key: 'sales_order_count', label: '销售订单', unit: '单', color: '#ff7a5f', money: false },
  { key: 'user_count', label: '系统用户', unit: '人', color: '#7c5cff', money: false }
])

/* ============================ 时钟 ============================ */
const now = ref(new Date())
let clockTimer = 0
const weekMap = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']
const pad = (n: number) => String(n).padStart(2, '0')
const clockTime = computed(
  () => `${pad(now.value.getHours())}:${pad(now.value.getMinutes())}:${pad(now.value.getSeconds())}`
)
const clockDate = computed(
  () =>
    `${now.value.getFullYear()} 年 ${pad(now.value.getMonth() + 1)} 月 ${pad(now.value.getDate())} 日 ${weekMap[now.value.getDay()]}`
)

/* ============================ 格式化 ============================ */
function fmtMoney(v: number | string) {
  const n = Number(v) || 0
  const abs = Math.abs(n)
  if (abs >= 1e8) return (n / 1e8).toFixed(2) + ' 亿'
  if (abs >= 1e4) return (n / 1e4).toFixed(2) + ' 万'
  return n.toFixed(2)
}
function fmtInt(v: number | string) {
  return Math.round(Number(v) || 0).toLocaleString()
}
function fmtShort(v: number) {
  const n = Number(v) || 0
  if (Math.abs(n) >= 1e8) return (n / 1e8).toFixed(1) + '亿'
  if (Math.abs(n) >= 1e4) return (n / 1e4).toFixed(1) + '万'
  return String(Math.round(n))
}
const flowTextMap: Record<string, string> = {
  purchase_in: '采购入库',
  sale_out: '销售出库',
  stock_in: '其他入库',
  stock_out: '其他出库',
  stocktake: '盘点调整',
  adjust: '手工调整'
}
const flowText = (t: string) => flowTextMap[t] || '库存变动'
const flowClass = (t: string) => (t === 'purchase_in' || t === 'stock_in' ? 'in' : t === 'stocktake' ? 'adjust' : 'out')
const statusTextMap: Record<string, string> = {
  pending: '待确认',
  confirmed: '已确认',
  cancelled: '已取消',
  partial: '部分入库',
  completed: '已完成'
}
const statusText = (s: string) => statusTextMap[s] || s

/* ============================ 图表 ============================ */
const PALETTE = ['#00e5ff', '#4d8bff', '#a06bff', '#00ffa3', '#ffb020', '#ff5f6d', '#37c2ff', '#7c5cff']
const AXIS_COLOR = 'rgba(120, 170, 220, 0.55)'
const SPLIT_COLOR = 'rgba(90, 150, 210, 0.12)'
const LABEL_COLOR = '#8fb4d9'

const categoryRef = ref<HTMLElement>()
const supplierRef = ref<HTMLElement>()
const customerRef = ref<HTMLElement>()
const trendRef = ref<HTMLElement>()
const arApRef = ref<HTMLElement>()

let categoryChart: echarts.ECharts | null = null
let supplierChart: echarts.ECharts | null = null
let customerChart: echarts.ECharts | null = null
let trendChart: echarts.ECharts | null = null
let arApChart: echarts.ECharts | null = null

function emptyOption(text: string) {
  return {
    title: {
      text,
      left: 'center',
      top: 'middle',
      textStyle: { color: '#40627f', fontSize: 14, fontWeight: 400 }
    },
    series: []
  }
}

/* 库存分类：环形图 */
function renderCategory() {
  if (!categoryChart) return
  if (!stockCategory.value.length) {
    categoryChart.setOption(emptyOption('暂无库存数据'), true)
    return
  }
  categoryChart.setOption(
    {
      color: PALETTE,
      tooltip: {
        trigger: 'item',
        backgroundColor: 'rgba(6, 20, 42, 0.92)',
        borderColor: 'rgba(0, 180, 255, 0.4)',
        textStyle: { color: '#cfe3ff', fontSize: 12 },
        formatter: (p: any) => `${p.name}<br/>${fmtMoney(p.value)} 元（${p.percent}%）`
      },
      legend: {
        orient: 'vertical',
        right: 6,
        top: 'center',
        itemWidth: 8,
        itemHeight: 8,
        itemGap: 12,
        textStyle: { color: LABEL_COLOR, fontSize: 12 },
        formatter: (name: string) => (name.length > 8 ? name.slice(0, 8) + '…' : name)
      },
      series: [
        {
          type: 'pie',
          radius: ['48%', '70%'],
          center: ['32%', '50%'],
          avoidLabelOverlap: true,
          itemStyle: {
            borderColor: '#071528',
            borderWidth: 2
          },
          label: { show: false },
          labelLine: { show: false },
          emphasis: {
            scaleSize: 6,
            label: {
              show: true,
              color: '#fff',
              fontSize: 13,
              fontWeight: 'bold',
              formatter: '{b}\n{d}%'
            }
          },
          data: stockCategory.value
        }
      ]
    },
    true
  )
}

/* 横向排行：供应商 / 客户 */
function renderRank(
  chart: echarts.ECharts | null,
  list: { name: string; value: number }[],
  colors: [string, string],
  emptyText: string
) {
  if (!chart) return
  if (!list.length) {
    chart.setOption(emptyOption(emptyText), true)
    return
  }
  const sorted = [...list].sort((a, b) => Number(a.value) - Number(b.value))
  const max = Math.max(...sorted.map((i) => Number(i.value) || 0), 1)
  chart.setOption(
    {
      grid: { left: 84, right: 56, top: 8, bottom: 8 },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: 'rgba(6, 20, 42, 0.92)',
        borderColor: 'rgba(0, 180, 255, 0.4)',
        textStyle: { color: '#cfe3ff', fontSize: 12 },
        formatter: (p: any) => {
          const item = p[0]
          return `${item.name}<br/>${fmtMoney(item.value)} 元`
        }
      },
      xAxis: { type: 'value', max: max * 1.18, show: false },
      yAxis: {
        type: 'category',
        data: sorted.map((i) => i.name),
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: {
          color: LABEL_COLOR,
          fontSize: 12,
          width: 76,
          overflow: 'truncate'
        }
      },
      series: [
        {
          type: 'bar',
          barWidth: 10,
          showBackground: true,
          backgroundStyle: { color: 'rgba(60, 120, 190, 0.1)', borderRadius: 5 },
          itemStyle: {
            borderRadius: 5,
            color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [
              { offset: 0, color: colors[0] },
              { offset: 1, color: colors[1] }
            ])
          },
          label: {
            show: true,
            position: 'right',
            color: '#b9d4ee',
            fontSize: 11,
            formatter: (p: any) => fmtShort(p.value)
          },
          data: sorted.map((i) => i.value)
        }
      ]
    },
    true
  )
}

/* 采购 / 销售趋势 */
function renderTrend() {
  if (!trendChart) return
  if (!trend.dates.length) {
    trendChart.setOption(emptyOption('暂无趋势数据'), true)
    return
  }
  const gradient = (c1: string, c2: string) =>
    new echarts.graphic.LinearGradient(0, 0, 0, 1, [
      { offset: 0, color: c1 },
      { offset: 1, color: c2 }
    ])
  trendChart.setOption(
    {
      color: PALETTE,
      tooltip: {
        trigger: 'axis',
        backgroundColor: 'rgba(6, 20, 42, 0.92)',
        borderColor: 'rgba(0, 180, 255, 0.4)',
        textStyle: { color: '#cfe3ff', fontSize: 12 },
        valueFormatter: (v: any) => fmtMoney(v)
      },
      legend: {
        data: ['采购入库', '销售出库'],
        top: 2,
        right: 10,
        itemWidth: 14,
        itemHeight: 8,
        textStyle: { color: LABEL_COLOR, fontSize: 12 }
      },
      grid: { left: 52, right: 22, top: 38, bottom: 26 },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: trend.dates,
        axisLine: { lineStyle: { color: AXIS_COLOR } },
        axisTick: { show: false },
        axisLabel: {
          color: LABEL_COLOR,
          fontSize: 11,
          formatter: (v: string) => v.slice(5)
        }
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: SPLIT_COLOR, type: 'dashed' } },
        axisLabel: {
          color: LABEL_COLOR,
          fontSize: 11,
          formatter: (v: number) => fmtShort(v)
        }
      },
      series: [
        {
          name: '采购入库',
          type: 'line',
          smooth: true,
          symbol: 'circle',
          symbolSize: 5,
          showSymbol: false,
          lineStyle: {
            width: 2.2,
            color: '#00e5ff',
            shadowColor: 'rgba(0, 229, 255, 0.65)',
            shadowBlur: 12
          },
          itemStyle: { color: '#00e5ff' },
          areaStyle: { color: gradient('rgba(0, 229, 255, 0.32)', 'rgba(0, 229, 255, 0)') },
          data: trend.purchase
        },
        {
          name: '销售出库',
          type: 'line',
          smooth: true,
          symbol: 'circle',
          symbolSize: 5,
          showSymbol: false,
          lineStyle: {
            width: 2.2,
            color: '#a06bff',
            shadowColor: 'rgba(160, 107, 255, 0.65)',
            shadowBlur: 12
          },
          itemStyle: { color: '#a06bff' },
          areaStyle: { color: gradient('rgba(160, 107, 255, 0.3)', 'rgba(160, 107, 255, 0)') },
          data: trend.sales
        }
      ]
    },
    true
  )
}

/* 应收 / 应付 */
function renderArAp() {
  if (!arApChart) return
  if (!arAp.labels.length) {
    arApChart.setOption(emptyOption('暂无财务数据'), true)
    return
  }
  arApChart.setOption(
    {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: 'rgba(6, 20, 42, 0.92)',
        borderColor: 'rgba(0, 180, 255, 0.4)',
        textStyle: { color: '#cfe3ff', fontSize: 12 },
        valueFormatter: (v: any) => fmtMoney(v)
      },
      legend: {
        data: ['应收余额', '应付余额'],
        top: 2,
        right: 10,
        itemWidth: 12,
        itemHeight: 8,
        textStyle: { color: LABEL_COLOR, fontSize: 12 }
      },
      grid: { left: 52, right: 22, top: 38, bottom: 26 },
      xAxis: {
        type: 'category',
        data: arAp.labels,
        axisLine: { lineStyle: { color: AXIS_COLOR } },
        axisTick: { show: false },
        axisLabel: { color: LABEL_COLOR, fontSize: 11 }
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: SPLIT_COLOR, type: 'dashed' } },
        axisLabel: {
          color: LABEL_COLOR,
          fontSize: 11,
          formatter: (v: number) => fmtShort(v)
        }
      },
      series: [
        {
          name: '应收余额',
          type: 'bar',
          barWidth: 14,
          itemStyle: {
            borderRadius: [3, 3, 0, 0],
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: '#00e5ff' },
              { offset: 1, color: 'rgba(0, 120, 200, 0.25)' }
            ])
          },
          data: arAp.receivable
        },
        {
          name: '应付余额',
          type: 'bar',
          barWidth: 14,
          itemStyle: {
            borderRadius: [3, 3, 0, 0],
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: '#ffb020' },
              { offset: 1, color: 'rgba(200, 110, 0, 0.25)' }
            ])
          },
          data: arAp.payable
        }
      ]
    },
    true
  )
}

function initCharts() {
  if (categoryRef.value) categoryChart = echarts.init(categoryRef.value)
  if (supplierRef.value) supplierChart = echarts.init(supplierRef.value)
  if (customerRef.value) customerChart = echarts.init(customerRef.value)
  if (trendRef.value) trendChart = echarts.init(trendRef.value)
  if (arApRef.value) arApChart = echarts.init(arApRef.value)
}

/* ============================ 数据加载 ============================ */
async function loadAll() {
  loading.value = true
  try {
    const res: any = await getDashboardScreen(30, 6)
    Object.assign(overview, res.overview || {})
    Object.assign(trend, {
      dates: res.trend?.dates || [],
      purchase: res.trend?.purchase || [],
      sales: res.trend?.sales || []
    })
    stockCategory.value = res.stock_category || []
    topSuppliers.value = res.top_suppliers || []
    topCustomers.value = res.top_customers || []
    Object.assign(arAp, {
      labels: res.ar_ap?.labels || [],
      receivable: res.ar_ap?.receivable || [],
      payable: res.ar_ap?.payable || []
    })
    lowStock.value = res.low_stock || []
    flows.value = res.flows || []
    receipts.value = res.receipts || []
    serverTime.value = res.server_time || ''

    countUp({
      stock_value: Number(overview.stock_value || 0),
      ar_total: Number(overview.ar_total || 0),
      ap_total: Number(overview.ap_total || 0),
      account_balance: Number(overview.account_balance || 0),
      material_count: Number(overview.material_count || 0),
      pur_order_count: Number(overview.pur_order_count || 0),
      sales_order_count: Number(overview.sales_order_count || 0),
      user_count: Number(overview.user_count || 0)
    })

    renderCategory()
    renderRank(supplierChart, topSuppliers.value, ['#0066ff', '#00e5ff'], '暂无采购数据')
    renderRank(customerChart, topCustomers.value, ['#7c3cff', '#c79bff'], '暂无账户数据')
    renderTrend()
    renderArAp()
  } catch (e) {
    console.error('[screen] 加载失败', e)
  } finally {
    loading.value = false
  }
}

/* ============================ 缩放适配 ============================ */
const scale = ref(1)
const stageStyle = computed(() => ({ transform: `scale(${scale.value})` }))

function resize() {
  scale.value = Math.min(window.innerWidth / 1920, window.innerHeight / 1080)
}

/* ============================ 交互 ============================ */
function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.()
  } else {
    document.exitFullscreen?.()
  }
}

async function goBack() {
  // 若处于全屏，先退出再跳转
  if (document.fullscreenElement) {
    try {
      await document.exitFullscreen()
    } catch {
      /* ignore */
    }
  }
  router.push('/dashboard')
}

/* ============================ 生命周期 ============================ */
let refreshTimer = 0

onMounted(() => {
  resize()
  window.addEventListener('resize', resize)
  clockTimer = window.setInterval(() => {
    now.value = new Date()
  }, 1000)
  initCharts()
  loadAll()
  refreshTimer = window.setInterval(loadAll, 60000)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', resize)
  clearInterval(clockTimer)
  clearInterval(refreshTimer)
  cancelAnimationFrame(animId)
  ;[categoryChart, supplierChart, customerChart, trendChart, arApChart].forEach((c) => c?.dispose())
})
</script>

<template>
  <div class="screen-page">
    <div class="screen-stage" :style="stageStyle">
      <!-- 背景装饰 -->
      <div class="bg-grid"></div>
      <div class="bg-glow"></div>
      <div class="bg-scan"></div>

      <!-- 顶部 -->
      <header class="sc-header">
        <div class="header-side">
          <span class="live-dot"></span>
          <span class="live-text">数据实时同步</span>
          <span class="live-time">{{ serverTime || '—' }}</span>
        </div>
        <div class="sc-title">
          <h1>ERP 数据可视化中心</h1>
          <p>ENTERPRISE RESOURCE PLANNING · DATA CENTER</p>
        </div>
        <div class="header-side right">
          <div class="clock">
            <div class="clock-time">{{ clockTime }}</div>
            <div class="clock-date">{{ clockDate }}</div>
          </div>
          <div class="actions">
            <button class="act-btn" title="刷新数据" @click="loadAll">
              <el-icon><Refresh /></el-icon>
            </button>
            <button class="act-btn" title="全屏切换" @click="toggleFullscreen">
              <el-icon><FullScreen /></el-icon>
            </button>
            <button class="act-btn" title="返回系统" @click="goBack">
              <el-icon><Back /></el-icon>
            </button>
          </div>
        </div>
      </header>

      <!-- 主体 -->
      <main class="sc-body">
        <!-- 左列 -->
        <section class="sc-col sc-col-side">
          <div class="sc-panel">
            <div class="panel-head">
              <span class="panel-title">库存分类占比</span>
              <span class="panel-sub">STOCK CATEGORY</span>
            </div>
            <div class="panel-body">
              <div class="chart-wrap">
                <div ref="categoryRef" class="chart"></div>
                <div class="chart-center">
                  <span>库存总值</span>
                  <strong>{{ fmtShort(categoryTotal) }}</strong>
                </div>
              </div>
            </div>
          </div>
          <div class="sc-panel">
            <div class="panel-head">
              <span class="panel-title">供应商采购 TOP</span>
              <span class="panel-sub">SUPPLIER RANK</span>
            </div>
            <div class="panel-body">
              <div ref="supplierRef" class="chart"></div>
            </div>
          </div>
          <div class="sc-panel">
            <div class="panel-head">
              <span class="panel-title">账户资金 TOP</span>
              <span class="panel-sub">ACCOUNT BALANCE</span>
            </div>
            <div class="panel-body">
              <div ref="customerRef" class="chart"></div>
            </div>
          </div>
        </section>

        <!-- 中列 -->
        <section class="sc-col sc-col-center">
          <div class="kpi-grid">
            <div
              v-for="k in kpis"
              :key="k.key"
              class="kpi"
              :style="{ '--kc': k.color }"
            >
              <div class="kpi-label">{{ k.label }}</div>
              <div class="kpi-value">
                <span>{{ k.money ? fmtMoney(counters[k.key] || 0) : fmtInt(counters[k.key] || 0) }}</span>
                <em>{{ k.unit }}</em>
              </div>
              <div class="kpi-bar"></div>
            </div>
          </div>

          <div class="sc-panel panel-trend">
            <div class="panel-head">
              <span class="panel-title">采购 / 销售趋势（近 30 天）</span>
              <span class="panel-sub">PURCHASE &amp; SALES TREND</span>
            </div>
            <div class="panel-body">
              <div ref="trendRef" class="chart"></div>
            </div>
          </div>

          <div class="sc-panel panel-arap">
            <div class="panel-head">
              <span class="panel-title">应收 / 应付余额</span>
              <span class="panel-sub">RECEIVABLE &amp; PAYABLE</span>
            </div>
            <div class="panel-body">
              <div ref="arApRef" class="chart"></div>
            </div>
          </div>
        </section>

        <!-- 右列 -->
        <section class="sc-col sc-col-side">
          <div class="sc-panel">
            <div class="panel-head">
              <span class="panel-title">库存预警</span>
              <span class="panel-sub">LOW STOCK</span>
            </div>
            <div class="panel-body list-body">
              <ul v-if="lowStock.length" class="warn-list">
                <li v-for="(it, i) in lowStock" :key="it.material_code + i">
                  <span class="warn-idx" :class="it.level">{{ i + 1 }}</span>
                  <div class="warn-main">
                    <div class="warn-name">{{ it.material_name || '—' }}</div>
                    <div class="warn-code">{{ it.material_code }}</div>
                  </div>
                  <span class="warn-qty" :class="it.level">
                    {{ it.quantity }}<em>{{ it.unit }}</em>
                  </span>
                </li>
              </ul>
              <div v-else class="empty-tip">库存状态良好，无预警</div>
            </div>
          </div>

          <div class="sc-panel">
            <div class="panel-head">
              <span class="panel-title">实时库存动态</span>
              <span class="panel-sub">STOCK FLOW</span>
            </div>
            <div class="panel-body list-body">
              <ul v-if="flows.length" class="flow-list">
                <li v-for="(f, i) in flows" :key="i">
                  <span class="flow-tag" :class="flowClass(f.flow_type)">{{ flowText(f.flow_type) }}</span>
                  <span class="flow-name">{{ f.material_name || '—' }}</span>
                  <span class="flow-qty" :class="Number(f.quantity) >= 0 ? 'in' : 'out'">
                    {{ Number(f.quantity) > 0 ? '+' : '' }}{{ f.quantity }}
                  </span>
                  <span class="flow-after">余 {{ f.after_qty }}</span>
                </li>
              </ul>
              <div v-else class="empty-tip">暂无库存变动</div>
            </div>
          </div>

          <div class="sc-panel">
            <div class="panel-head">
              <span class="panel-title">最新采购入库</span>
              <span class="panel-sub">LATEST RECEIPTS</span>
            </div>
            <div class="panel-body list-body">
              <ul v-if="receipts.length" class="receipt-list">
                <li v-for="(r, i) in receipts" :key="i">
                  <div class="rc-main">
                    <span class="rc-no">{{ r.receipt_no }}</span>
                    <span class="rc-supplier">{{ r.supplier_name || '—' }}</span>
                  </div>
                  <div class="rc-right">
                    <span class="rc-amt">{{ fmtMoney(r.total_amount) }}</span>
                    <span class="rc-status" :class="r.status">{{ statusText(r.status) }}</span>
                  </div>
                </li>
              </ul>
              <div v-else class="empty-tip">暂无入库单据</div>
            </div>
          </div>
        </section>
      </main>

      <!-- 底部滚动 -->
      <footer class="sc-footer">
        <span class="footer-label">最新动态</span>
        <div class="ticker-wrap">
          <div class="ticker" :class="{ paused: !receipts.length }">
            <template v-for="n in 2" :key="n">
              <span v-for="(r, i) in receipts" :key="`${n}-${i}`" class="ticker-item">
                {{ r.receipt_no }} · {{ r.supplier_name || '—' }} · ¥{{ fmtMoney(r.total_amount) }} ·
                {{ statusText(r.status) }}
              </span>
              <span v-if="!receipts.length" class="ticker-item empty">暂无业务动态</span>
            </template>
          </div>
        </div>
      </footer>

      <!-- 加载遮罩 -->
      <transition name="fade">
        <div v-if="loading" class="loading-mask">
          <div class="loading-ring"></div>
        </div>
      </transition>
    </div>
  </div>
</template>

<style scoped lang="scss">
/* ============================ 基础 ============================ */
.screen-page {
  position: fixed;
  inset: 0;
  background: #03060d;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: 'PingFang SC', 'Microsoft YaHei', 'Helvetica Neue', Arial, sans-serif;
}

.screen-stage {
  position: relative;
  width: 1920px;
  height: 1080px;
  flex-shrink: 0;
  transform-origin: center center;
  display: flex;
  flex-direction: column;
  color: #cfe3ff;
  background:
    radial-gradient(ellipse 60% 45% at 50% 0%, rgba(0, 110, 210, 0.22), transparent 70%),
    radial-gradient(ellipse 40% 40% at 0% 100%, rgba(0, 90, 180, 0.12), transparent 70%),
    linear-gradient(180deg, #050c18 0%, #03060d 100%);
  overflow: hidden;
}

/* 网格 */
.bg-grid {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background-image:
    linear-gradient(rgba(0, 170, 255, 0.045) 1px, transparent 1px),
    linear-gradient(90deg, rgba(0, 170, 255, 0.045) 1px, transparent 1px);
  background-size: 56px 56px;
  mask-image: radial-gradient(ellipse 80% 70% at 50% 40%, #000 40%, transparent 100%);
}

/* 顶部光晕 */
.bg-glow {
  position: absolute;
  left: 50%;
  top: -320px;
  width: 1500px;
  height: 700px;
  transform: translateX(-50%);
  pointer-events: none;
  background: radial-gradient(ellipse, rgba(0, 150, 255, 0.18), transparent 62%);
}

/* 扫描线 */
.bg-scan {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: linear-gradient(180deg, transparent 0%, rgba(0, 200, 255, 0.05) 50%, transparent 100%);
  background-size: 100% 220px;
  animation: scan 9s linear infinite;
  opacity: 0.55;
}

@keyframes scan {
  0% {
    background-position: 0 -220px;
  }
  100% {
    background-position: 0 1080px;
  }
}

/* ============================ 顶部 ============================ */
.sc-header {
  position: relative;
  height: 92px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 28px;
  z-index: 2;
}

.sc-header::after {
  content: '';
  position: absolute;
  left: 28px;
  right: 28px;
  bottom: 0;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(0, 190, 255, 0.5) 20%, rgba(0, 190, 255, 0.5) 80%, transparent);
}

.sc-title {
  position: absolute;
  left: 50%;
  top: 16px;
  transform: translateX(-50%);
  text-align: center;
  pointer-events: none;
}

.sc-title h1 {
  margin: 0;
  font-size: 32px;
  font-weight: 700;
  letter-spacing: 6px;
  background: linear-gradient(180deg, #ffffff 20%, #52c8ff 90%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  filter: drop-shadow(0 0 14px rgba(0, 180, 255, 0.55));
}

.sc-title p {
  margin: 6px 0 0;
  font-size: 11px;
  letter-spacing: 5px;
  color: rgba(110, 165, 215, 0.65);
}

.header-side {
  display: flex;
  align-items: center;
  gap: 10px;
  z-index: 1;
}

.header-side.right {
  gap: 18px;
}

.live-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #00ffa3;
  box-shadow: 0 0 10px #00ffa3;
  animation: blink 1.6s ease-in-out infinite;
}

@keyframes blink {
  0%,
  100% {
    opacity: 1;
    transform: scale(1);
  }
  50% {
    opacity: 0.4;
    transform: scale(0.8);
  }
}

.live-text {
  font-size: 13px;
  color: #7fd6bb;
  letter-spacing: 1px;
}

.live-time {
  font-size: 12px;
  color: rgba(120, 160, 200, 0.6);
  font-family: 'Bahnschrift', 'DIN Alternate', monospace;
}

.clock {
  text-align: right;
  line-height: 1.2;
}

.clock-time {
  font-size: 26px;
  font-weight: 700;
  font-family: 'Bahnschrift', 'DIN Alternate', monospace;
  color: #eaf7ff;
  letter-spacing: 2px;
  text-shadow: 0 0 16px rgba(0, 190, 255, 0.5);
}

.clock-date {
  font-size: 12px;
  color: rgba(120, 165, 205, 0.75);
  letter-spacing: 1px;
}

.actions {
  display: flex;
  gap: 8px;
}

.act-btn {
  width: 34px;
  height: 34px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  border: 1px solid rgba(0, 170, 255, 0.3);
  background: rgba(0, 90, 170, 0.14);
  color: #7ec6f5;
  cursor: pointer;
  transition: all 0.22s ease;
  font-size: 16px;
}

.act-btn:hover {
  color: #fff;
  border-color: rgba(0, 220, 255, 0.85);
  background: rgba(0, 150, 255, 0.28);
  box-shadow: 0 0 14px rgba(0, 190, 255, 0.45);
  transform: translateY(-1px);
}

/* ============================ 主体布局 ============================ */
.sc-body {
  flex: 1;
  min-height: 0;
  display: flex;
  gap: 16px;
  padding: 14px 24px 10px;
  z-index: 1;
}

.sc-col {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-height: 0;
}

.sc-col-side {
  flex: 0 0 430px;
  width: 430px;
}

.sc-col-center {
  flex: 1;
  min-width: 0;
}

/* ============================ 面板 ============================ */
.sc-panel {
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  border: 1px solid rgba(0, 160, 240, 0.2);
  border-radius: 4px;
  background: linear-gradient(165deg, rgba(12, 34, 64, 0.78), rgba(5, 14, 28, 0.88));
  box-shadow:
    inset 0 0 32px rgba(0, 120, 255, 0.07),
    0 4px 18px rgba(0, 0, 0, 0.25);
  overflow: hidden;
}

.sc-panel::before {
  content: '';
  position: absolute;
  left: -1px;
  top: -1px;
  width: 46px;
  height: 2px;
  background: linear-gradient(90deg, #00d4ff, transparent);
  z-index: 3;
}

.sc-panel::after {
  content: '';
  position: absolute;
  right: -1px;
  bottom: -1px;
  width: 46px;
  height: 2px;
  background: linear-gradient(270deg, #00d4ff, transparent);
  z-index: 3;
}

.panel-head {
  height: 42px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 14px;
  border-bottom: 1px solid rgba(0, 160, 240, 0.12);
  background: linear-gradient(90deg, rgba(0, 130, 240, 0.13), transparent 70%);
}

.panel-title {
  position: relative;
  padding-left: 12px;
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 1.5px;
  color: #e6f4ff;
}

.panel-title::before {
  content: '';
  position: absolute;
  left: 0;
  top: 50%;
  transform: translateY(-50%);
  width: 3px;
  height: 14px;
  border-radius: 2px;
  background: linear-gradient(180deg, #00e5ff, #0066ff);
  box-shadow: 0 0 10px rgba(0, 200, 255, 0.8);
}

.panel-sub {
  font-size: 10px;
  letter-spacing: 1.6px;
  color: rgba(100, 150, 200, 0.5);
}

.panel-body {
  flex: 1;
  min-height: 0;
  padding: 6px 8px 8px;
}

.chart {
  width: 100%;
  height: 100%;
}

.chart-wrap {
  position: relative;
  width: 100%;
  height: 100%;
}

/* 环形图圆心文字：脱离 ECharts 坐标系，用绝对定位精确居中 */
.chart-center {
  position: absolute;
  left: 32%;
  top: 50%;
  transform: translate(-50%, -50%);
  text-align: center;
  pointer-events: none;
  line-height: 1.25;
}

.chart-center span {
  display: block;
  font-size: 12px;
  color: #6d90b3;
  letter-spacing: 1px;
}

.chart-center strong {
  display: block;
  margin-top: 3px;
  font-family: 'Bahnschrift', 'DIN Alternate', monospace;
  font-size: 22px;
  font-weight: 700;
  color: #ffffff;
  text-shadow: 0 0 14px rgba(0, 229, 255, 0.65);
}

.panel-trend {
  flex: 1.45;
}

.panel-arap {
  flex: 1;
}

/* ============================ KPI ============================ */
.kpi-grid {
  flex-shrink: 0;
  height: 178px;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  grid-template-rows: repeat(2, 1fr);
  gap: 12px;
}

.kpi {
  position: relative;
  padding: 14px 16px;
  border: 1px solid rgba(0, 160, 240, 0.18);
  border-radius: 4px;
  background: linear-gradient(160deg, rgba(0, 90, 180, 0.16), rgba(0, 30, 70, 0.32));
  overflow: hidden;
  transition: all 0.28s ease;
}

.kpi::before {
  content: '';
  position: absolute;
  right: -26px;
  top: -26px;
  width: 86px;
  height: 86px;
  border-radius: 50%;
  background: radial-gradient(circle, var(--kc), transparent 70%);
  opacity: 0.22;
}

.kpi:hover {
  border-color: rgba(0, 210, 255, 0.42);
  box-shadow: 0 0 20px rgba(0, 160, 255, 0.18);
  transform: translateY(-2px);
}

.kpi-label {
  position: relative;
  font-size: 13px;
  letter-spacing: 1px;
  color: #7fa4cc;
}

.kpi-value {
  position: relative;
  margin-top: 10px;
  display: flex;
  align-items: baseline;
  gap: 6px;
}

.kpi-value span {
  font-family: 'Bahnschrift', 'DIN Alternate', monospace;
  font-size: 27px;
  font-weight: 700;
  color: #ffffff;
  text-shadow: 0 0 14px var(--kc);
  letter-spacing: 0.5px;
}

.kpi-value em {
  font-style: normal;
  font-size: 12px;
  color: #5f86ad;
}

.kpi-bar {
  position: absolute;
  left: 0;
  bottom: 0;
  height: 2px;
  width: 100%;
  background: linear-gradient(90deg, var(--kc), transparent 85%);
  opacity: 0.9;
}

/* ============================ 列表 ============================ */
.list-body {
  padding: 8px 12px;
  overflow: hidden;
}

.empty-tip {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #3f5f7c;
  font-size: 13px;
  letter-spacing: 1px;
}

.warn-list,
.flow-list,
.receipt-list {
  list-style: none;
  margin: 0;
  padding: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: space-around;
}

/* 库存预警 */
.warn-list li {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 4px 0;
  border-bottom: 1px dashed rgba(0, 140, 220, 0.1);
}

.warn-list li:last-child {
  border-bottom: none;
}

.warn-idx {
  width: 18px;
  height: 18px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 3px;
  font-size: 11px;
  font-family: 'Bahnschrift', monospace;
  color: #7ea9cc;
  background: rgba(0, 120, 200, 0.16);
}

.warn-idx.low {
  color: #ffb020;
  background: rgba(255, 176, 32, 0.14);
}

.warn-idx.out {
  color: #ff5f6d;
  background: rgba(255, 95, 109, 0.14);
}

.warn-main {
  flex: 1;
  min-width: 0;
}

.warn-name {
  font-size: 13px;
  color: #d5e8fa;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.warn-code {
  font-size: 11px;
  color: #5b7e9f;
  font-family: 'Bahnschrift', monospace;
}

.warn-qty {
  flex-shrink: 0;
  font-family: 'Bahnschrift', monospace;
  font-size: 15px;
  font-weight: 700;
  color: #00e5ff;
}

.warn-qty em {
  font-style: normal;
  font-size: 10px;
  color: #5f86ad;
  margin-left: 2px;
}

.warn-qty.low {
  color: #ffb020;
}

.warn-qty.out {
  color: #ff5f6d;
  text-shadow: 0 0 10px rgba(255, 95, 109, 0.6);
}

/* 库存动态 */
.flow-list li {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 0;
  font-size: 12px;
}

.flow-tag {
  flex-shrink: 0;
  padding: 1px 7px;
  border-radius: 3px;
  font-size: 11px;
  border: 1px solid transparent;
}

.flow-tag.in {
  color: #00ffa3;
  border-color: rgba(0, 255, 163, 0.35);
  background: rgba(0, 255, 163, 0.08);
}

.flow-tag.out {
  color: #ff8f6b;
  border-color: rgba(255, 143, 107, 0.35);
  background: rgba(255, 143, 107, 0.08);
}

.flow-tag.adjust {
  color: #a06bff;
  border-color: rgba(160, 107, 255, 0.35);
  background: rgba(160, 107, 255, 0.08);
}

.flow-name {
  flex: 1;
  min-width: 0;
  color: #b7d2ea;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.flow-qty {
  font-family: 'Bahnschrift', monospace;
  font-weight: 700;
}

.flow-qty.in {
  color: #00ffa3;
}

.flow-qty.out {
  color: #ff8f6b;
}

.flow-after {
  flex-shrink: 0;
  width: 72px;
  text-align: right;
  color: #5b7e9f;
  font-family: 'Bahnschrift', monospace;
  font-size: 11px;
}

/* 最新入库 */
.receipt-list li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 4px 0;
  border-bottom: 1px dashed rgba(0, 140, 220, 0.1);
}

.receipt-list li:last-child {
  border-bottom: none;
}

.rc-main {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.rc-no {
  font-size: 12px;
  color: #d5e8fa;
  font-family: 'Bahnschrift', monospace;
  letter-spacing: 0.5px;
}

.rc-supplier {
  font-size: 11px;
  color: #5b7e9f;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.rc-right {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
}

.rc-amt {
  font-size: 13px;
  font-weight: 700;
  color: #00e5ff;
  font-family: 'Bahnschrift', monospace;
}

.rc-status {
  font-size: 10px;
  color: #7fa4cc;
}

.rc-status.confirmed {
  color: #00ffa3;
}

.rc-status.pending {
  color: #ffb020;
}

.rc-status.cancelled {
  color: #7a8fa6;
}

/* ============================ 底部滚动 ============================ */
.sc-footer {
  height: 46px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 0 28px;
  border-top: 1px solid rgba(0, 160, 240, 0.16);
  background: linear-gradient(90deg, rgba(0, 110, 210, 0.1), transparent 40%);
  z-index: 1;
}

.footer-label {
  flex-shrink: 0;
  padding: 3px 10px;
  border: 1px solid rgba(0, 200, 255, 0.35);
  border-radius: 3px;
  font-size: 12px;
  color: #6fd6ff;
  letter-spacing: 1px;
  background: rgba(0, 150, 255, 0.1);
}

.ticker-wrap {
  flex: 1;
  overflow: hidden;
  mask-image: linear-gradient(90deg, transparent, #000 4%, #000 96%, transparent);
}

.ticker {
  display: inline-flex;
  gap: 56px;
  white-space: nowrap;
  animation: ticker 34s linear infinite;
}

.ticker.paused {
  animation: none;
}

.ticker:hover {
  animation-play-state: paused;
}

.ticker-item {
  font-size: 12px;
  color: #7fa4cc;
  letter-spacing: 0.5px;
}

.ticker-item.empty {
  color: #3f5f7c;
}

@keyframes ticker {
  0% {
    transform: translateX(0);
  }
  100% {
    transform: translateX(-50%);
  }
}

/* ============================ 加载 ============================ */
.loading-mask {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(3, 8, 16, 0.35);
  z-index: 20;
  pointer-events: none;
}

.loading-ring {
  width: 42px;
  height: 42px;
  border-radius: 50%;
  border: 2px solid rgba(0, 190, 255, 0.2);
  border-top-color: #00e5ff;
  animation: spin 0.9s linear infinite;
  box-shadow: 0 0 18px rgba(0, 190, 255, 0.4);
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.25s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
