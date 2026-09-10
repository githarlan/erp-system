import type { Directive } from 'vue'
import { useUserStore } from '@/stores'

/**
 * v-permission="'material:create'"  → 没有权限就移除元素
 * v-permission:hide="'material:create'" → 没有权限就隐藏元素（display:none）
 * v-permission:disabled="'material:create'" → 没有权限就禁用按钮
 */
export const permission: Directive<HTMLElement, string | string[]> = {
  mounted(el, binding) {
    const { value, arg } = binding
    if (!value) return

    const userStore = useUserStore()
    const perms = Array.isArray(value) ? value : [value]

    const has =
      userStore.roleCode === 'super_admin' ||
      perms.some((p) => userStore.permissions.includes(p))

    if (!has) {
      if (arg === 'hide') {
        el.style.display = 'none'
      } else if (arg === 'disabled') {
        el.setAttribute('disabled', 'true')
        el.classList.add('is-disabled')
      } else {
        el.parentNode?.removeChild(el)
      }
    }
  }
}
