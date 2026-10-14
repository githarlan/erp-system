/**
 * 时间口径约定：
 * 后端 Laravel 统一用 UTC 存储（config/app.php timezone=UTC），
 * 接口返回的时间文本格式为 `Y-m-d H:i:s`（不带时区后缀，约定为 UTC）。
 * 前端在 axios 响应拦截器中调用 convertUtcTimes，
 * 递归把时间字段转为浏览器本地时区后再展示，做到“存 UTC、显本地”。
 */

// 时间字段命名规则：create_time / update_time / last_login_time / deleted_at 等
// 纯日期字段（order_date / receipt_date 等）不匹配，不会被转换
const TIME_KEY_RE = /(^|_)(time|at)$/

// 后端 datetime 文本：2026-10-08 11:20:52（纯日期 2026-10-08 不匹配）
const UTC_TEXT_RE = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/

function pad(n: number) {
  return String(n).padStart(2, '0')
}

/**
 * 把后端返回的 UTC 文本时间转换为浏览器本地时区的 `Y-m-d H:i:s`
 * 非时间文本原样返回
 */
export function utcTextToLocal(value: unknown): unknown {
  if (typeof value !== 'string' || !UTC_TEXT_RE.test(value)) return value
  // 末尾补 Z，明确按 UTC 解析（避免被 new Date 当成本地时间）
  const d = new Date(`${value.replace(' ', 'T')}Z`)
  if (Number.isNaN(d.getTime())) return value
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

/**
 * 递归转换接口响应数据中的所有时间字段（对象 / 数组）
 * Blob、FormData 等特殊对象原样返回
 */
export function convertUtcTimes<T>(data: T): T {
  if (Array.isArray(data)) {
    return data.map((item) => convertUtcTimes(item)) as unknown as T
  }
  if (data && typeof data === 'object') {
    if (
      data instanceof Blob ||
      data instanceof ArrayBuffer ||
      data instanceof FormData ||
      data instanceof URLSearchParams
    ) {
      return data
    }
    const result: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
      if (typeof value === 'string' && TIME_KEY_RE.test(key)) {
        result[key] = utcTextToLocal(value)
      } else if (value && typeof value === 'object') {
        result[key] = convertUtcTimes(value)
      } else {
        result[key] = value
      }
    }
    return result as unknown as T
  }
  return data
}
