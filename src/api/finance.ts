import request from '@/utils/request'

export function getApBillList(params: any) {
  return request.get('/finance/ap-bill/list', { params })
}
export function getApBillShow(id: number) {
  return request.get('/finance/ap-bill/show', { params: { id } })
}
export function confirmApBill(id: number) {
  return request.post('/finance/ap-bill/confirm', { id })
}
export function cancelApBill(id: number) {
  return request.post('/finance/ap-bill/cancel', { id })
}
export function getApSummary(params?: any) {
  return request.get('/finance/ap-summary', { params })
}

export function getArBillList(params: any) {
  return request.get('/finance/ar-bill/list', { params })
}
export function getArBillShow(id: number) {
  return request.get('/finance/ar-bill/show', { params: { id } })
}
export function getArSummary(params?: any) {
  return request.get('/finance/ar-summary', { params })
}

export function getPaymentList(params: any) {
  return request.get('/finance/payment/list', { params })
}
export function getPaymentShow(id: number) {
  return request.get('/finance/payment/show', { params: { id } })
}
export function createPayment(data: any) {
  return request.post('/finance/payment/create', data)
}
export function confirmPayment(id: number) {
  return request.post('/finance/payment/confirm', { id })
}

export function getReceiptList(params: any) {
  return request.get('/finance/receipt/list', { params })
}
export function getReceiptShow(id: number) {
  return request.get('/finance/receipt/show', { params: { id } })
}
export function createReceipt(data: any) {
  return request.post('/finance/receipt/create', data)
}
export function confirmReceipt(id: number) {
  return request.post('/finance/receipt/confirm', { id })
}

export function getCashFlowList(params: any) {
  return request.get('/finance/cash-flow/list', { params })
}

export function getAccountSummary() {
  return request.get('/finance/account-summary')
}
