import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import { useUserStore } from '@/stores'
import { ElMessage } from 'element-plus'

export const constantRoutes: RouteRecordRaw[] = [
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/views/login/index.vue'),
    meta: { title: '登录', hidden: true }
  }
]

export const asyncRoutes: RouteRecordRaw[] = [
  {
    path: '/',
    component: () => import('@/views/layout/index.vue'),
    redirect: '/dashboard',
    children: [
      {
        path: 'dashboard',
        name: 'Dashboard',
        component: () => import('@/views/dashboard/index.vue'),
        meta: { title: '首页', icon: 'HomeFilled', affix: true }
      },
      {
        path: 'system/user',
        name: 'SystemUser',
        component: () => import('@/views/system/user/index.vue'),
        meta: { title: '用户管理', icon: 'User', roles: ['super_admin'] }
      },
      {
        path: 'system/role',
        name: 'SystemRole',
        component: () => import('@/views/system/role/index.vue'),
        meta: { title: '角色管理', icon: 'UserFilled', roles: ['super_admin'] }
      },
      {
        path: 'system/menu',
        name: 'SystemMenu',
        component: () => import('@/views/system/menu/index.vue'),
        meta: { title: '菜单管理', icon: 'Menu', roles: ['super_admin'] }
      },
      {
        path: 'system/log',
        name: 'SystemLog',
        component: () => import('@/views/system/log/index.vue'),
        meta: { title: '操作日志', icon: 'Document' }
      },
      {
        path: 'basic/material',
        name: 'BasicMaterial',
        component: () => import('@/views/basic/material/index.vue'),
        meta: { title: '物料管理', icon: 'Box' }
      },
      {
        path: 'basic/supplier',
        name: 'BasicSupplier',
        component: () => import('@/views/basic/supplier/index.vue'),
        meta: { title: '供应商管理', icon: 'OfficeBuilding' }
      },
      {
        path: 'basic/customer',
        name: 'BasicCustomer',
        component: () => import('@/views/basic/customer/index.vue'),
        meta: { title: '客户管理', icon: 'Shop' }
      },
      {
        path: 'basic/account',
        name: 'BasicAccount',
        component: () => import('@/views/basic/account/index.vue'),
        meta: { title: '结算账户', icon: 'Wallet' }
      },
      {
        path: 'purchase/order',
        name: 'PurchaseOrder',
        component: () => import('@/views/purchase/order/index.vue'),
        meta: { title: '采购订单', icon: 'DocumentCopy' }
      },
      {
        path: 'purchase/receipt',
        name: 'PurchaseReceipt',
        component: () => import('@/views/purchase/receipt/index.vue'),
        meta: { title: '采购入库', icon: 'Box' }
      },
      {
        path: 'inventory/stock',
        name: 'InvStock',
        component: () => import('@/views/inventory/stock/index.vue'),
        meta: { title: '库存台账', icon: 'Grid' }
      },
      {
        path: 'inventory/flow',
        name: 'InvStockFlow',
        component: () => import('@/views/inventory/flow/index.vue'),
        meta: { title: '库存流水', icon: 'Tickets' }
      },
      {
        path: 'inventory/stocktake',
        name: 'InvStocktake',
        component: () => import('@/views/inventory/stocktake/index.vue'),
        meta: { title: '库存盘点', icon: 'Clipboard' }
      },
      {
        path: 'finance/ap-bill',
        name: 'FinanceApBill',
        component: () => import('@/views/finance/ap-bill/index.vue'),
        meta: { title: '应付对账单', icon: 'Money' }
      },
      {
        path: 'finance/payment',
        name: 'FinancePayment',
        component: () => import('@/views/finance/payment/index.vue'),
        meta: { title: '付款单', icon: 'Wallet' }
      },
      {
        path: 'finance/ar-bill',
        name: 'FinanceArBill',
        component: () => import('@/views/finance/ar-bill/index.vue'),
        meta: { title: '应收对账单', icon: 'Money' }
      },
      {
        path: 'finance/receipt',
        name: 'FinanceReceipt',
        component: () => import('@/views/finance/receipt/index.vue'),
        meta: { title: '收款单', icon: 'Wallet' }
      },
      {
        path: 'finance/cash-flow',
        name: 'FinanceCashFlow',
        component: () => import('@/views/finance/cash-flow/index.vue'),
        meta: { title: '资金流水', icon: 'Tickets' }
      },
      {
        path: 'finance/report',
        name: 'FinanceReport',
        component: () => import('@/views/finance/report/index.vue'),
        meta: { title: '财务报表', icon: 'DataAnalysis' }
      }
    ]
  },
  {
    path: '/screen',
    name: 'Screen',
    component: () => import('@/views/screen/index.vue'),
    meta: { title: '数据大屏', hidden: true }
  },
  { path: '/:pathMatch(.*)*', redirect: '/dashboard', meta: { hidden: true } }
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: constantRoutes.concat(asyncRoutes)
})

const whiteList = ['/login']

router.beforeEach(async (to) => {
  const userStore = useUserStore()
  if (userStore.access_token) {
    if (to.path === '/login') {
      return '/dashboard'
    }
    if (!userStore.loaded) {
      try {
        await userStore.getInfo()
      } catch {
        userStore.resetStore()
        return `/login?redirect=${encodeURIComponent(to.fullPath)}`
      }
    }
    const requiredRoles = to.meta?.roles as string[] | undefined
    if (requiredRoles && requiredRoles.length > 0) {
      const roleCode = userStore.roleCode
      if (!roleCode || !requiredRoles.includes(roleCode)) {
        ElMessage.warning('无权限访问')
        return '/dashboard'
      }
    }
    return true
  } else {
    if (whiteList.includes(to.path)) {
      return true
    }
    return `/login?redirect=${encodeURIComponent(to.fullPath)}`
  }
})

router.afterEach((to) => {
  const title = to.meta?.title
  document.title = title ? `${title as string} - ERP` : 'ERP'
})

export default router
