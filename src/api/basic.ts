import request from '@/utils/request'
import type { ApiResponse, PageResult } from '@/types/common/global'
import type {
  MaterialItem,
  MaterialListParams,
  MaterialCreateParams,
  MaterialUpdateParams
} from '@/types/basic/material'
import type {
  SupplierItem,
  SupplierListParams,
  SupplierCreateParams,
  SupplierUpdateParams
} from '@/types/basic/supplier'
import type {
  CustomerItem,
  CustomerListParams,
  CustomerCreateParams,
  CustomerUpdateParams
} from '@/types/basic/customer'
import type {
  AccountItem,
  AccountListParams,
  AccountCreateParams,
  AccountUpdateParams
} from '@/types/basic/account'

// ========== 物料档案 ==========

/** 物料分页列表 */
export function materialList(params: MaterialListParams) {
  return request.get<ApiResponse<PageResult<MaterialItem>>>(
    '/basic/material/list',
    { params }
  )
}

/** 新增物料 */
export function materialCreate(data: MaterialCreateParams) {
  return request.post<ApiResponse<null>>('/basic/material/create', data)
}

/** 编辑物料 */
export function materialUpdate(data: MaterialUpdateParams) {
  return request.post<ApiResponse<null>>('/basic/material/update', data)
}

/** 删除物料 */
export function materialDelete(id: number) {
  return request.post<ApiResponse<null>>('/basic/material/delete', { id })
}

/** 批量删除物料 */
export function materialBatchDelete(ids: number[]) {
  return request.post<ApiResponse<any>>('/basic/material/batch-delete', { ids })
}

// ========== 供应商档案 ==========

/** 供应商分页列表 */
export function supplierList(params: SupplierListParams) {
  return request.get<ApiResponse<PageResult<SupplierItem>>>(
    '/basic/supplier/list',
    { params }
  )
}

/** 新增供应商 */
export function supplierCreate(data: SupplierCreateParams) {
  return request.post<ApiResponse<null>>('/basic/supplier/create', data)
}

/** 编辑供应商 */
export function supplierUpdate(data: SupplierUpdateParams) {
  return request.post<ApiResponse<null>>('/basic/supplier/update', data)
}

/** 删除供应商 */
export function supplierDelete(id: number) {
  return request.post<ApiResponse<null>>('/basic/supplier/delete', { id })
}

/** 批量删除供应商 */
export function supplierBatchDelete(ids: number[]) {
  return request.post<ApiResponse<any>>('/basic/supplier/batch-delete', { ids })
}

// ========== 客户档案 ==========

/** 客户分页列表 */
export function customerList(params: CustomerListParams) {
  return request.get<ApiResponse<PageResult<CustomerItem>>>(
    '/basic/customer/list',
    { params }
  )
}

/** 新增客户 */
export function customerCreate(data: CustomerCreateParams) {
  return request.post<ApiResponse<null>>('/basic/customer/create', data)
}

/** 编辑客户 */
export function customerUpdate(data: CustomerUpdateParams) {
  return request.post<ApiResponse<null>>('/basic/customer/update', data)
}

/** 删除客户 */
export function customerDelete(id: number) {
  return request.post<ApiResponse<null>>('/basic/customer/delete', { id })
}

/** 批量删除客户 */
export function customerBatchDelete(ids: number[]) {
  return request.post<ApiResponse<any>>('/basic/customer/batch-delete', { ids })
}

// ========== 结算账户 ==========

/** 结算账户分页列表 */
export function accountList(params: AccountListParams) {
  return request.get<ApiResponse<PageResult<AccountItem>>>(
    '/basic/account/list',
    { params }
  )
}

/** 新增结算账户 */
export function accountCreate(data: AccountCreateParams) {
  return request.post<ApiResponse<null>>('/basic/account/create', data)
}

/** 编辑结算账户 */
export function accountUpdate(data: AccountUpdateParams) {
  return request.post<ApiResponse<null>>('/basic/account/update', data)
}

/** 删除结算账户 */
export function accountDelete(id: number) {
  return request.post<ApiResponse<null>>('/basic/account/delete', { id })
}
