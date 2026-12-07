import axios, {
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig
} from 'axios'
import { ElMessage } from 'element-plus'
import { useUserStore } from '@/stores'
import { convertUtcTimes } from '@/utils/datetime'

interface PendingTask {
  /** 被挂起的请求 config（用于重试） */
  config: InternalAxiosRequestConfig
  /** 原请求 Promise 的 resolve（放行后调用） */
  resolve: (value: any) => void
  /** 原请求 Promise 的 reject（放行后调用） */
  reject: (reason?: any) => void
}

let isRefreshing = false
let pendingQueue: PendingTask[] = []

const getBaseURL = () =>
  import.meta.env.VITE_API_BASE_URL || 'http://192.168.0.183:85/api'

const request = axios.create({
  baseURL: getBaseURL(),
  timeout: 15000
})

function retry(config: InternalAxiosRequestConfig, token: string) {
  config.headers.Authorization = `Bearer ${token}`
  return request(config as AxiosRequestConfig)
}

function redirectToLogin() {
  const userStore = useUserStore()
  userStore.resetStore()
  const redirect = encodeURIComponent(
    window.location.pathname + window.location.search
  )
  window.location.href = `/login?redirect=${redirect}`
}

/** auth 相关接口（login/refresh/captcha/logout 等），它们 401 不应该触发自动刷新 */
const AUTH_URLS = [
  '/auth/login',
  '/auth/refresh',
  '/auth/captcha',
  '/auth/logout',
  '/auth/captcha-status'
]

function isAuthUrl(url?: string) {
  if (!url) return false
  return AUTH_URLS.some((u) => url.includes(u))
}

request.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const userStore = useUserStore()
    const token = userStore.access_token
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    // 观察者角色：前端提前拦截非查询类写请求，避免发送到后端
    if (userStore.isViewer) {
      const method = (config.method || 'get').toUpperCase()
      const url = config.url || ''
      const allowWrite =
        url.includes('/auth/logout') ||
        url.includes('/auth/login') ||
        url.includes('/auth/refresh') ||
        url.includes('/auth/captcha') ||
        url.includes('/auth/captcha-status') ||
        url.includes('/ai/chat') ||
        url.includes('/dashboard/screen')
      if (!['GET', 'HEAD', 'OPTIONS'].includes(method) && !allowWrite) {
        ElMessage.warning('观察者角色仅可查看数据，不可修改')
        const err: any = new Error('观察者角色仅可查看数据，不可修改')
        err._viewerBlocked = true
        return Promise.reject(err)
      }
    }
    return config
  },
  (error) => Promise.reject(error)
)

request.interceptors.response.use(
  (response) => {
    const res = response.data
    const code = res?.code
    if (code === 0 || code === 200 || code === undefined) {
      const payload = res?.data !== undefined ? res.data : res
      // 后端时间统一存 UTC，这里递归转为浏览器本地时区后再交给页面
      return convertUtcTimes(payload)
    }
    if (code === 401) {
      const userStore = useUserStore()
      const url = response.config?.url || ''
      // auth 相关接口（login/refresh 等）401 不走自动刷新，直接 reject
      if (isAuthUrl(url)) {
        if (isRefreshing) {
          pendingQueue.forEach(({ reject }) =>
            reject(new Error('auth failed'))
          )
          pendingQueue = []
          isRefreshing = false
        }
        if (userStore.access_token) {
          userStore.resetStore()
        }
        const err: any = new Error(res.message || '登录已过期')
        err._response = res
        return Promise.reject(err)
      }
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          pendingQueue.push({
            config: response.config as InternalAxiosRequestConfig,
            resolve,
            reject
          })
        })
      }
      isRefreshing = true
      if (!userStore.refresh_token) {
        isRefreshing = false
        // 登录相关接口（没有 token 时）不自动跳转，让前端自行处理
        const url = response.config?.url || ''
        if (
          !userStore.access_token &&
          (url.includes('/auth/login') || url.includes('/auth/captcha'))
        ) {
          ElMessage.error(res.message || '请求失败')
          const err: any = new Error(res.message || '请求失败')
          err._response = res
          return Promise.reject(err)
        }
        redirectToLogin()
        const err: any = new Error(res.message || '未登录')
        err._response = res
        return Promise.reject(err)
      }
      return userStore
        .refreshToken()
        .then(() => {
          const newToken = userStore.access_token
          pendingQueue.forEach(({ config, resolve }) => {
            resolve(retry(config, newToken))
          })
          pendingQueue = []
          return retry(response.config as InternalAxiosRequestConfig, newToken)
        })
        .catch(() => {
          pendingQueue.forEach((reject) =>
            reject(new Error('token refresh failed'))
          )
          pendingQueue = []
          redirectToLogin()
          const err: any = new Error(res.message || '登录已过期')
          err._response = res
          return Promise.reject(err)
        })
        .finally(() => {
          isRefreshing = false
        })
    }
    if (code === 403) {
      ElMessage.error('无权限')
      const err: any = new Error('无权限')
      err._response = res
      return Promise.reject(err)
    }
    ElMessage.error(res.message || '请求失败')
    const err: any = new Error(res.message || '请求失败')
    err._response = res
    return Promise.reject(err)
  },
  (error) => {
    if (error.response?.status === 401) {
      const url = error.config?.url || ''
      // auth 相关接口 401 不走自动刷新，直接 reject
      if (isAuthUrl(url)) {
        if (isRefreshing) {
          pendingQueue.forEach(({ reject }) =>
            reject(new Error('auth failed'))
          )
          pendingQueue = []
          isRefreshing = false
        }
        return Promise.reject(error)
      }
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          pendingQueue.push({
            config: error.config as InternalAxiosRequestConfig,
            resolve,
            reject
          })
        })
      }
      const userStore = useUserStore()
      isRefreshing = true
      if (!userStore.refresh_token) {
        isRefreshing = false
        redirectToLogin()
        return Promise.reject(error)
      }
      return userStore
        .refreshToken()
        .then(() => {
          const newToken = userStore.access_token
          pendingQueue.forEach(({ config, resolve }) => {
            resolve(retry(config, newToken))
          })
          pendingQueue = []
          return retry(error.config as InternalAxiosRequestConfig, newToken)
        })
        .catch(() => {
          pendingQueue.forEach(({ reject }) =>
            reject(new Error('token refresh failed'))
          )
          pendingQueue = []
          redirectToLogin()
          return Promise.reject(error)
        })
        .finally(() => {
          isRefreshing = false
        })
    }
    ElMessage.error(
      error?.response?.data?.message || error.message || '网络异常'
    )
    return Promise.reject(error)
  }
)

export default request
