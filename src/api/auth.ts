import request from '@/utils/request'
import type { ApiResponse } from '@/types/common/global'
import type {
  LoginParams,
  LoginResult,
  RefreshParams,
  RefreshResult,
  UserInfoResult
} from '@/types/auth/auth'

/** 获取当前会话是否需要验证码 */
export function getCaptchaStatus() {
  return request.get<
    ApiResponse<{
      need_captcha: boolean
      fail_count: number
      lock_remaining: number
    }>
  >('/auth/captcha-status')
}

/** 获取图形验证码 */
export function getCaptcha() {
  return request.get<ApiResponse<{ image: string; expire: number }>>(
    '/auth/captcha'
  )
}

/** 登录 */
export function login(data: LoginParams) {
  return request.post<ApiResponse<LoginResult>>('/auth/login', data)
}

/** 退出登录 */
export function logout() {
  return request.post<ApiResponse<null>>('/auth/logout')
}

/** 用 refresh_token 换新 access_token */
export function refresh(data: RefreshParams) {
  return request.post<ApiResponse<RefreshResult>>('/auth/refresh', data)
}

/** 获取当前登录用户信息 + 菜单 + 权限 */
export function getUserInfo() {
  return request.get<ApiResponse<UserInfoResult>>('/auth/userinfo')
}
