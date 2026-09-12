<script setup lang="ts">
import { computed, ref, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessageBox } from 'element-plus'
import { useUserStore, useTagsStore } from '@/stores'
import { menuTree } from '@/api/system'
import type { MenuItem, MenuNode } from '@/types/system/menu'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const tagsStore = useTagsStore()

const collapse = ref(false)
const rawMenuTree = ref<MenuItem[]>([])

function toMenuOptions(nodes: MenuItem[]): MenuNode[] {
  return nodes
    .filter(
      (n) => n.visible === 1 && n.status !== 'disabled' && n.type !== 'button'
    )
    .map((n) => {
      const item: MenuNode = {
        path: '/' + n.path,
        title: n.name,
        icon: n.icon || undefined
      }
      if (n.children && n.children.length) {
        const subChildren = toMenuOptions(n.children)
        if (subChildren.length > 0) item.children = subChildren
      }
      return item
    })
}

const menuItems = computed(() => {
  return toMenuOptions(rawMenuTree.value)
})

async function loadMenuTree() {
  try {
    rawMenuTree.value = await menuTree()
  } catch {
    rawMenuTree.value = []
  }
}

onMounted(() => {
  loadMenuTree()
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
    const routeName = route.name
    if (typeof routeName === 'string' && routeName !== 'Login') {
      tagsStore.addView({
        name: routeName,
        path: route.path,
        fullPath: route.fullPath,
        title: (route.meta?.title as string) || routeName,
        meta: route.meta as Record<string, unknown>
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
      cancelButtonText: '取消'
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
  display: flex;
  flex-direction: column;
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
  flex-shrink: 0;
}
.layout-aside .el-menu {
  border-right: none;
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
  height: 0;
}
.layout-aside .el-menu::-webkit-scrollbar {
  width: 6px;
}
.layout-aside .el-menu::-webkit-scrollbar-thumb {
  background: rgba(255, 255, 255, 0.2);
  border-radius: 3px;
}
.layout-aside .el-menu::-webkit-scrollbar-thumb:hover {
  background: rgba(255, 255, 255, 0.4);
}
.layout-aside .el-menu::-webkit-scrollbar-track {
  background: transparent;
}
.layout-aside .el-menu :deep(.el-sub-menu__title) {
  background-color: #263445 !important;
}
.layout-aside .el-menu :deep(.el-sub-menu .el-menu-item) {
  background-color: #304156;
}
.layout-aside .el-menu :deep(.el-sub-menu .el-menu-item:hover) {
  background-color: #263445;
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
