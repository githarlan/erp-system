import { defineStore } from 'pinia'
import type { TagView, TagsState } from '@/types/layout/tags'

/** 首页固定标签（刷新后默认保留，作为第一个 tab） */
const HOME_TAG: TagView = {
  name: 'Dashboard',
  path: '/dashboard',
  fullPath: '/dashboard',
  title: '首页',
  meta: { affix: true, keepAlive: true, title: '首页', icon: 'HomeFilled' }
}

/** 标签页 Store（控制顶部 tab 切换和 keep-alive 缓存） */
export const useTagsStore = defineStore('tags', {
  state: (): TagsState => ({
    visitedViews: [HOME_TAG],
    cachedViews: ['Dashboard']
  }),
  actions: {
    /** 添加一个标签页（重复 path 不重复加） */
    addView(view: TagView) {
      const name = view.name as string
      if (!name || this.visitedViews.some((v) => v.path === view.path)) return
      this.visitedViews.push({ ...view })
      if (
        view.meta?.keepAlive !== false &&
        name &&
        !this.cachedViews.includes(name)
      ) {
        this.cachedViews.push(name)
      }
    },
    /** 关闭一个标签页，返回剩余的 visitedViews */
    removeView(view: TagView) {
      return new Promise<TagView[]>((resolve) => {
        const idx = this.visitedViews.findIndex((v) => v.path === view.path)
        if (idx > -1) this.visitedViews.splice(idx, 1)
        const cacheIdx = this.cachedViews.indexOf(view.name as string)
        if (cacheIdx > -1) this.cachedViews.splice(cacheIdx, 1)
        resolve([...this.visitedViews])
      })
    },
    /** 关闭除当前标签和 affix（固定）标签外的所有标签 */
    removeOther(view: TagView) {
      this.visitedViews = this.visitedViews.filter(
        (v) => v.path === view.path || v.meta?.affix
      )
      this.cachedViews = this.cachedViews.filter((name) => name === view.name)
    },
    /** 关闭当前标签左侧的所有非固定标签 */
    removeLeft(view: TagView) {
      const idx = this.visitedViews.findIndex((v) => v.path === view.path)
      if (idx === -1) return
      this.visitedViews = this.visitedViews.filter(
        (v, i) => i >= idx || v.meta?.affix
      )
      this.cachedViews = this.visitedViews
        .filter((v) => v.meta?.keepAlive !== false && v.name)
        .map((v) => v.name as string)
    },
    /** 关闭当前标签右侧的所有非固定标签 */
    removeRight(view: TagView) {
      const idx = this.visitedViews.findIndex((v) => v.path === view.path)
      if (idx === -1) return
      this.visitedViews = this.visitedViews.filter(
        (v, i) => i <= idx || v.meta?.affix
      )
      this.cachedViews = this.visitedViews
        .filter((v) => v.meta?.keepAlive !== false && v.name)
        .map((v) => v.name as string)
    },
    /** 清空所有非固定标签 */
    clearAll() {
      this.visitedViews = this.visitedViews.filter((v) => v.meta?.affix)
      this.cachedViews = this.visitedViews
        .filter((v) => v.meta?.keepAlive !== false && v.name)
        .map((v) => v.name as string)
    },
    /** 更新某个标签的标题 */
    updateTitle(view: TagView, title: string) {
      const t = this.visitedViews.find((v) => v.path === view.path)
      if (t) t.title = title
    }
  }
})
