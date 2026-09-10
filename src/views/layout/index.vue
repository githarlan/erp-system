<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessageBox } from 'element-plus'
import type { MenuOption } from 'element-plus'
import { useUserStore, useTagsStore } from '@/stores'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const tagsStore = useTagsStore()

const collapse = ref(false)

const menuItems = computed(() => {
  const roleCode = userStore.roleCode
  const items: MenuOption[] = [
    { path: '/dashboard', title: '首页', icon: 'HomeFilled' },
    {
      path: '/system',
      title: '系统管理',
      icon: 'Setting',
      children: [
        ...(roleCode === 'super_admin'
          ? [
              { path: '/system/user', title: '用户管理', icon: 'User' },
              {
                path: '/system/role',
                title: '角色管理',
                icon: 'UserFilled'
              },
              { path: '/system/menu', title: '菜单管理', icon: 'Menu' }
            ]
          : []),
        { path: '/system/log', title: '操作日志', icon: 'Document' }
      ].filter((c) => c)
    },
    {
      path: '/basic',
      title: '基础资料',
      icon: 'Files',
      children: [
        { path: '/basic/material', title: '物料管理', icon: 'Box' },
        {
          path: '/basic/supplier',
          title: '供应商管理',
          icon: 'OfficeBuilding'
        },
        { path: '/basic/customer', title: '客户管理', icon: 'Shop' },
        { path: '/basic/account', title: '结算账户', icon: 'Wallet' }
      ]
    }
  ]
  return items
})

const visitedViews = computed(() => tagsStore.visitedViews)
const cachedViews = computed(() => tagsStore.cachedViews)

const activeTab = ref(route.fullPath)

watch(
  () => route.fullPath,
  (val) => {
    activeTab.value = val
  },
  { immediate: true }
)

watch(
  () => route.fullPath,
  () => {
    if (route.name && route.name !== 'Login') {
      tagsStore.addView({
        name: route.name as string,
        path: route.path,
        fullPath: route.fullPath,
        title: (route.meta?.title as string) || route.name,
        meta: route.meta
      })
    }
  },
  { immediate: true }
)

function handleTabClick(tab: { paneName?: string | number }) {
  const fullPath = String(tab.paneName)
  if (fullPath && fullPath !== route.fullPath) {
    router.push(fullPath)
  }
}

function handleSelect(path: string) {
  if (path !== route.path) router.push(path)
}

function closeTag(view: any) {
  tagsStore.removeView(view).then((views) => {
    if (route.fullPath === view.fullPath) {
      const latest = views[views.length - 1]
      if (latest) router.push(latest.fullPath)
      else router.push('/dashboard')
    }
  })
}

async function handleLogout() {
  try {
    await ElMessageBox.confirm('确定要退出登录吗？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
    await userStore.logout()
    tagsStore.clearAll()
    router.replace('/login')
  } catch {
    // cancel
  }
}

function handlePersonal() {
  // placeholder
}

function handleCommand(cmd: string) {
  if (cmd === 'logout') handleLogout()
  else if (cmd === 'personal') handlePersonal()
}
</script>

<template>
  <el-container class="layout-container">
    <el-aside :width="collapse ? '64px' : '220px'" class="layout-aside">
      <div class="logo">
        <span v-if="!collapse">ERP 管理系统</span>
        <span v-else>ERP</span>
      </div>
      <el-menu
        :default-active="route.path"
        :collapse="collapse"
        :collapse-transition="false"
        router
        background-color="#304156"
        text-color="#bfcbd9"
        active-text-color="#409EFF"
        @select="handleSelect"
      >
        <template v-for="item in menuItems" :key="item.path">
          <el-sub-menu
            v-if="item.children && item.children.length"
            :index="item.path"
          >
            <template #title>
              <el-icon v-if="item.icon"><component :is="item.icon" /></el-icon>
              <span>{{ item.title }}</span>
            </template>
            <el-menu-item
              v-for="child in item.children"
              :key="child.path"
              :index="child.path"
            >
              <el-icon v-if="child.icon"
                ><component :is="child.icon"
              /></el-icon>
              <template #title>{{ child.title }}</template>
            </el-menu-item>
          </el-sub-menu>
          <el-menu-item v-else :index="item.path">
            <el-icon v-if="item.icon"><component :is="item.icon" /></el-icon>
            <template #title>{{ item.title }}</template>
          </el-menu-item>
        </template>
      </el-menu>
    </el-aside>

    <el-container>
      <el-header class="layout-header">
        <div class="header-left">
          <el-icon class="collapse-btn" @click="collapse = !collapse">
            <Fold v-if="!collapse" />
            <Expand v-else />
          </el-icon>
          <el-breadcrumb separator="/">
            <el-breadcrumb-item :to="{ path: '/dashboard' }"
              >首页</el-breadcrumb-item
            >
            <el-breadcrumb-item>{{
              route.meta?.title || route.name
            }}</el-breadcrumb-item>
          </el-breadcrumb>
        </div>
        <div class="header-right">
          <el-dropdown trigger="click" @command="handleCommand">
            <div class="user-info">
              <el-avatar :size="32" :src="userStore.user?.avatar">
                {{ userStore.user?.real_name?.charAt(0)?.toUpperCase() || 'U' }}
              </el-avatar>
              <span class="username">{{
                userStore.user?.real_name || userStore.user?.username
              }}</span>
              <el-icon><ArrowDown /></el-icon>
            </div>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="personal">个人中心</el-dropdown-item>
                <el-dropdown-item divided command="logout"
                  >退出登录</el-dropdown-item
                >
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </el-header>

      <el-main class="layout-main">
        <el-tabs
          :key="route.fullPath"
          v-model="activeTab"
          type="card"
          class="layout-tabs"
          @tab-click="handleTabClick"
        >
          <el-tab-pane
            v-for="tag in visitedViews"
            :key="tag.fullPath"
            :name="tag.fullPath"
          >
            <template #label>
              <span class="tab-label">{{ tag.title }}</span>
              <el-icon
                v-if="!tag.meta?.affix"
                class="tab-close"
                @click.stop="closeTag(tag)"
              >
                <Close />
              </el-icon>
            </template>
          </el-tab-pane>
        </el-tabs>
        <router-view v-slot="{ Component, route: r }">
          <transition name="fade-transform" mode="out-in">
            <keep-alive :include="cachedViews">
              <component :is="Component" :key="r.fullPath" />
            </keep-alive>
          </transition>
        </router-view>
      </el-main>
    </el-container>
  </el-container>
</template>

<style lang="scss" scoped>
.layout-container {
  height: 100vh;
}
.layout-aside {
  background-color: #304156;
  transition: width 0.28s;
  overflow: hidden;
}
.logo {
  height: 60px;
  line-height: 60px;
  text-align: center;
  font-size: 18px;
  font-weight: bold;
  color: #fff;
  background-color: #2b2f3a;
  overflow: hidden;
}
.layout-aside .el-menu {
  border-right: none;
}
.layout-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 60px;
  background: #fff;
  border-bottom: 1px solid #e4e7ed;
  padding: 0 16px;
}
.header-left {
  display: flex;
  align-items: center;
  gap: 16px;
}
.collapse-btn {
  font-size: 20px;
  cursor: pointer;
}
.header-right {
  display: flex;
  align-items: center;
}
.user-info {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}
.username {
  font-size: 14px;
}
.layout-main {
  background: #f5f7fa;
  padding: 12px;
  overflow: auto;
}
.layout-tabs {
  margin-bottom: 10px;
}
.layout-tabs .tab-label {
  margin-right: 4px;
}
.tab-close {
  font-size: 12px;
  border-radius: 50%;
  padding: 2px;
  &:hover {
    background-color: #f56c6c;
    color: #fff;
  }
}
.fade-transform-enter-active,
.fade-transform-leave-active {
  transition: all 0.2s;
}
.fade-transform-enter-from {
  opacity: 0;
  transform: translateX(-20px);
}
.fade-transform-leave-to {
  opacity: 0;
  transform: translateX(20px);
}
</style>
