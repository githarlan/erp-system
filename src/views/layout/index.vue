<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref, watch, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessageBox } from 'element-plus'
import { useUserStore, useTagsStore } from '@/stores'
import type { MenuNode } from '@/types/system/menu'
import AiChatWidget from '@/components/AiChatWidget.vue'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const tagsStore = useTagsStore()

const collapse = ref(false)

function goScreen() {
  router.push('/screen')
}

const ctxMenuX = ref(0)
const ctxMenuY = ref(0)
const ctxMenuTag = ref<any>(null)
const ctxDropdownRef = ref<any>(null)
const anchorBtnRef = ref<HTMLElement | null>(null)
const tabsRef = ref<InstanceType<typeof import('element-plus').ElTabs> | null>(
  null
)

function closeCtxMenu() {
  ctxDropdownRef.value?.handleClose()
}

// 自定义 el-tabs 左右箭头：每次滚动 3 个 tab 宽度，而非一屏
// 注意：Element Plus 内部用 navOffset ref + transform: translateX 实现滚动，
// 且组件重渲染时会用 navOffset 覆盖内联 transform。我们用 CSS 变量 + !important
// 完全接管 transform，只在 Element Plus 执行 scrollToActiveTab 时才同步偏移。
function setupTabArrowScroll() {
  const tabsEl = tabsRef.value?.$el as HTMLElement | undefined
  if (!tabsEl) return
  const navScroll = tabsEl.querySelector(
    '.el-tabs__nav-scroll'
  ) as HTMLElement | null
  const navEl = tabsEl.querySelector('.el-tabs__nav') as HTMLElement | null
  if (!navScroll || !navEl) return

  const getBtns = () => ({
    prev: tabsEl.querySelector('.el-tabs__nav-prev') as HTMLElement | null,
    next: tabsEl.querySelector('.el-tabs__nav-next') as HTMLElement | null
  })

  const getMaxOffset = (): number =>
    Math.max(
      0,
      navEl.getBoundingClientRect().width -
        navScroll.getBoundingClientRect().width
    )

  // 当前偏移量（通过 CSS 变量控制，完全由我们管理）
  let desiredOffset = 0

  // 从 CSS 变量读取当前偏移量
  const getOffset = (): number => {
    const val = navEl.style.getPropertyValue('--tab-nav-offset')
    if (val) return parseFloat(val) || 0
    return 0
  }

  // 检查激活 tab 是否在可视区域内
  const isActiveTabVisible = (): boolean => {
    const activeTab = navEl.querySelector(
      '.el-tabs__item.is-active'
    ) as HTMLElement | null
    if (!activeTab) return true
    const navScrollRect = navScroll.getBoundingClientRect()
    const tabRect = activeTab.getBoundingClientRect()
    return (
      tabRect.left >= navScrollRect.left - 1 &&
      tabRect.right <= navScrollRect.right + 1
    )
  }

  const updateArrowState = () => {
    const { prev, next } = getBtns()
    const offset = getOffset()
    const maxOffset = getMaxOffset()
    if (prev) prev.classList.toggle('is-disabled', offset <= 1)
    if (next) next.classList.toggle('is-disabled', offset >= maxOffset - 1)
  }

  // 设置偏移量：通过 CSS 变量控制（!important 确保不被覆盖）
  const setOffset = (offset: number) => {
    const clamped = Math.max(0, Math.min(getMaxOffset(), offset))
    desiredOffset = clamped
    navEl.style.setProperty('--tab-nav-offset', `${clamped}px`)
    updateArrowState()
  }

  // MutationObserver：Element Plus 会反复设置箭头的 is-disabled class，
  // 我们拦截并按真实偏移量校正
  let classObserver: MutationObserver | null = null
  const observeButtons = () => {
    const { prev, next } = getBtns()
    classObserver?.disconnect()
    classObserver = new MutationObserver(() => {
      updateArrowState()
    })
    if (prev)
      classObserver.observe(prev, {
        attributes: true,
        attributeFilter: ['class']
      })
    if (next)
      classObserver.observe(next, {
        attributes: true,
        attributeFilter: ['class']
      })
  }

  // 监听 .el-tabs__nav 的 style 变化
  // 注意：setProperty('--tab-nav-offset') 也会触发 style 变化，
  // 所以必须记录上次内联 transform，只在 transform 真正变化时才处理。
  // Element Plus 修改内联 transform（被 !important 覆盖，不影响显示），
  // 我们解析它想要的偏移量：如果是 scrollToActiveTab（激活 tab 不可见），同步；
  // 否则忽略（保持我们的偏移量）。
  let lastInlineTransform = ''
  new MutationObserver(() => {
    const inlineTransform = navEl.style.transform
    if (inlineTransform === lastInlineTransform) return
    lastInlineTransform = inlineTransform
    if (!inlineTransform) return
    const match = inlineTransform.match(/translateX\((-?[\d.]+)px\)/)
    if (!match) return
    const epOffset = Math.abs(parseFloat(match[1]))
    const diff = Math.abs(epOffset - desiredOffset)
    if (diff <= 2) return
    // 激活 tab 不可见 → 是 scrollToActiveTab，同步偏移量
    if (!isActiveTabVisible()) {
      desiredOffset = epOffset
      navEl.style.setProperty('--tab-nav-offset', `${epOffset}px`)
    }
    updateArrowState()
  }).observe(navEl, { attributes: true, attributeFilter: ['style'] })

  tabsEl.addEventListener(
    'click',
    (e: Event) => {
      const target = e.target as HTMLElement
      const prevBtn = target.closest('.el-tabs__nav-prev') as HTMLElement | null
      const nextBtn = target.closest('.el-tabs__nav-next') as HTMLElement | null
      const btn = prevBtn || nextBtn
      if (!btn) return
      e.stopPropagation()
      e.preventDefault()
      if (btn.classList.contains('is-disabled')) return
      const items = Array.from(
        tabsEl.querySelectorAll('.el-tabs__item')
      ) as HTMLElement[]
      if (items.length === 0) return
      let step = 0
      for (let i = 0; i < Math.min(3, items.length); i++) {
        step += items[i].offsetWidth
      }
      const newOffset = getOffset() + (nextBtn ? step : -step)
      setOffset(newOffset)
    },
    true
  )

  // 监听 tab 数量变化：等待布局完成后同步状态
  new MutationObserver(() => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        // 让 Element Plus 的 scrollToActiveTab 先执行
        setTimeout(() => {
          // 如果当前偏移量超出新边界，夹紧
          const maxOffset = getMaxOffset()
          if (desiredOffset > maxOffset) {
            setOffset(maxOffset)
          } else {
            updateArrowState()
          }
          observeButtons()
        }, 60)
      })
    })
  }).observe(navEl, { childList: true })

  // 监听容器尺寸变化
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(() => {
      const maxOffset = getMaxOffset()
      if (desiredOffset > maxOffset) setOffset(maxOffset)
      else updateArrowState()
    }).observe(navScroll)
    new ResizeObserver(() => {
      const maxOffset = getMaxOffset()
      if (desiredOffset > maxOffset) setOffset(maxOffset)
      else updateArrowState()
    }).observe(navEl)
  }

  nextTick(() => {
    updateArrowState()
    observeButtons()
  })
}

function onTabsContextMenu(e: MouseEvent) {
  const target = e.target as HTMLElement
  const item = target.closest('.el-tabs__item') as HTMLElement | null
  if (!item || !tabsRef.value) return
  const els = Array.from(
    (tabsRef.value as any).$el.querySelectorAll('.el-tabs__item')
  ) as HTMLElement[]
  const idx = els.indexOf(item)
  if (idx === -1 || idx >= tagsStore.visitedViews.length) return
  const tag = tagsStore.visitedViews[idx]
  if (!tag) return
  e.preventDefault()
  ctxMenuTag.value = tag
  ctxMenuX.value = e.clientX
  ctxMenuY.value = e.clientY
  // 等 DOM 把 anchor button 定位到鼠标处，再手动触发它的 contextmenu
  // 让 el-dropdown 以为用户右键点在了 button 上
  nextTick(() => {
    const btn = anchorBtnRef.value
    if (!btn) return
    const ev = new MouseEvent('contextmenu', {
      bubbles: true,
      cancelable: true,
      clientX: e.clientX,
      clientY: e.clientY
    })
    btn.dispatchEvent(ev)
  })
}

function handleCtxCommand(cmd: string) {
  const tag = ctxMenuTag.value
  if (!tag) return
  const isActive = route.fullPath === tag.fullPath
  switch (cmd) {
    case 'close-current':
      tagsStore.removeView(tag).then((views) => {
        if (isActive) {
          const latest = views[views.length - 1]
          router.push(latest ? latest.fullPath : '/dashboard')
        }
      })
      break
    case 'close-other':
      tagsStore.removeOther(tag)
      if (!isActive) router.push(tag.fullPath)
      break
    case 'close-right':
      tagsStore.removeRight(tag)
      if (route.fullPath !== tag.fullPath) {
        const latest = tagsStore.visitedViews[tagsStore.visitedViews.length - 1]
        router.push(latest ? latest.fullPath : '/dashboard')
      }
      break
    case 'close-all':
      tagsStore.clearAll()
      router.push('/dashboard')
      break
  }
}

onMounted(() => {
  userStore.refreshMenuTree()
  document.addEventListener('click', closeCtxMenu)
  nextTick(() => setupTabArrowScroll())
})
onBeforeUnmount(() => {
  document.removeEventListener('click', closeCtxMenu)
})

function toMenuOptions(nodes: any[]): MenuNode[] {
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
  return toMenuOptions(userStore.menuTreeData)
})

onMounted(() => {
  userStore.refreshMenuTree()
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
        <el-icon class="collapse-btn" @click="collapse = !collapse">
          <Fold v-if="!collapse" />
          <Expand v-else />
        </el-icon>
        <el-tabs
          ref="tabsRef"
          v-model="activeTab"
          type="card"
          class="layout-tabs"
          @tab-click="handleTabClick"
          @contextmenu="onTabsContextMenu"
        >
          <el-tab-pane
            v-for="(tag, idx) in visitedViews"
            :key="tag.fullPath"
            :name="tag.fullPath"
            :data-tag-idx="idx"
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
        <div class="screen-entry" @click="goScreen">
          <el-icon><Monitor /></el-icon>
          <span>数据大屏</span>
        </div>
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
      </el-header>

      <el-main class="layout-main">
        <el-dropdown
          ref="ctxDropdownRef"
          trigger="contextmenu"
          placement="bottom-start"
          popper-class="ctx-menu-popper"
          @command="(cmd: string) => handleCtxCommand(cmd)"
        >
          <button
            ref="anchorBtnRef"
            class="ctx-menu-btn"
            :style="{ left: ctxMenuX + 'px', top: ctxMenuY + 'px' }"
          />
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item
                command="close-current"
                :disabled="ctxMenuTag?.meta?.affix"
                >关闭</el-dropdown-item
              >
              <el-dropdown-item command="close-other"
                >关闭其他页</el-dropdown-item
              >
              <el-dropdown-item command="close-right"
                >关闭右边页</el-dropdown-item
              >
              <el-dropdown-item divided command="close-all"
                >关闭所有页</el-dropdown-item
              >
            </el-dropdown-menu>
          </template>
        </el-dropdown>
        <router-view v-slot="{ Component, route: r }">
          <transition name="fade-transform" mode="out-in">
            <keep-alive :include="cachedViews" class="page-content">
              <component :is="Component" :key="r.fullPath" />
            </keep-alive>
          </transition>
        </router-view>
      </el-main>
    </el-container>
    <AiChatWidget />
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
  height: 56px;
  background: #fff;
  border-bottom: 1px solid #e4e7ed;
  padding: 0 16px;
  flex-shrink: 0;
  gap: 0;
}
.collapse-btn {
  font-size: 20px;
  cursor: pointer;
  flex-shrink: 0;
  margin-right: 12px;
}
.screen-entry {
  display: flex;
  align-items: center;
  line-height: 1;
  gap: 5px;
  height: 32px;
  padding: 0 12px;
  margin-right: 14px;
  flex-shrink: 0;
  border-radius: 16px;
  font-size: 13px;
  color: #1f7fd4;
  cursor: pointer;
  background: linear-gradient(135deg, rgba(0, 150, 255, 0.1), rgba(0, 200, 255, 0.16));
  border: 1px solid rgba(0, 150, 255, 0.3);
  transition: all 0.2s ease;
}
.screen-entry:hover {
  color: #fff;
  background: linear-gradient(135deg, #0b7ae0, #00b4ff);
  border-color: #00b4ff;
  box-shadow: 0 2px 10px rgba(0, 150, 255, 0.35);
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
  min-height: 0;
  display: flex;
  flex-direction: column;
}
.layout-tabs {
  flex: 1;
  min-width: 0;
  border-bottom: none;
}
.layout-tabs :deep(.el-tabs__header) {
  margin: 0;
  border: none;
}
/* 所有 tab 完整四周边框，强制覆盖 Element Plus card 的 border-bottom: none */
.layout-tabs :deep(.el-tabs__item) {
  border-top: 1px solid #dcdfe6 !important;
  border-right: 1px solid #dcdfe6 !important;
  border-bottom: 1px solid #dcdfe6 !important;
  border-left: 1px solid #dcdfe6 !important;
  top: 0;
  margin-bottom: 0 !important;
}
/* 激活 tab：背景白色，文字变主题色 */
.layout-tabs :deep(.el-tabs__item.is-active) {
  background: #fff;
  color: var(--el-color-primary);
}
/* 左右箭头：非禁用态始终 pointer，禁用态 not-allowed */
.layout-tabs :deep(.el-tabs__nav-prev),
.layout-tabs :deep(.el-tabs__nav-next) {
  cursor: pointer !important;
}
.layout-tabs :deep(.el-tabs__nav-prev.is-disabled),
.layout-tabs :deep(.el-tabs__nav-next.is-disabled) {
  cursor: not-allowed !important;
}
/* 用 CSS 变量 + !important 接管 .el-tabs__nav 的 transform，
   避免 Element Plus 重新渲染时用内部 navOffset 覆盖我们的偏移量 */
.layout-tabs :deep(.el-tabs__nav) {
  transform: translateX(calc(-1 * var(--tab-nav-offset, 0px))) !important;
}
.page-content {
  flex: 1;
  min-height: 0;
}
.layout-tabs .tab-label {
  margin-right: 4px;
}
.ctx-menu-btn {
  position: fixed;
  width: 1px;
  height: 1px;
  border: none;
  padding: 0;
  background: transparent;
  opacity: 0;
  overflow: hidden;
}
:deep(.ctx-menu-popper) {
  z-index: 9999;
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
