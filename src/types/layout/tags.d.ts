/** 标签页视图（扩展自路由信息，用于顶部标签栏展示） */
export type TagView = {
  /** 标题（显示在标签上） */
  title?: string
  /** 路由名称（与组件名保持一致，用于 keep-alive include 匹配） */
  name: string
  /** 路由路径 */
  path: string
  /** 完整路径（含 query） */
  fullPath: string
  /** 路由元信息 */
  meta: Record<string, unknown>
}

/** 标签页 Store 状态 */
export type TagsState = {
  /** 已打开的标签页列表 */
  visitedViews: TagView[]
  /** keep-alive 缓存的组件名数组 */
  cachedViews: string[]
}
