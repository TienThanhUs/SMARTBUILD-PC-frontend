import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pickPaymentUrl, resolvePaymentUrl, readVnpayReturn } from '../src/utils/payment.js'

const URL_A = 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html?a=1'

test('pickPaymentUrl reads known field names', () => {
  assert.equal(pickPaymentUrl({ paymentUrl: URL_A }), URL_A)
  assert.equal(pickPaymentUrl({ payUrl: URL_A }), URL_A)
  assert.equal(pickPaymentUrl({ redirectUrl: URL_A }), URL_A)
  assert.equal(pickPaymentUrl({ data: { paymentUrl: URL_A } }), URL_A)
})

test('pickPaymentUrl rejects non-http links and empty input', () => {
  assert.equal(pickPaymentUrl({ paymentUrl: 'javascript:alert(1)' }), null)
  assert.equal(pickPaymentUrl({ paymentUrl: '' }), null)
  assert.equal(pickPaymentUrl(null), null)
  assert.equal(pickPaymentUrl({}), null)
})

test('resolvePaymentUrl style (a): url in order response, no extra call', async () => {
  let called = false
  const url = await resolvePaymentUrl({ orderId: 7, paymentUrl: URL_A }, async () => {
    called = true
    return {}
  })
  assert.equal(url, URL_A)
  assert.equal(called, false)
})

test('resolvePaymentUrl style (b): calls requestPayment with the order id', async () => {
  const seen = []
  const url = await resolvePaymentUrl({ id: 9 }, async (orderId) => {
    seen.push(orderId)
    return { paymentUrl: URL_A }
  })
  assert.equal(url, URL_A)
  assert.deepEqual(seen, [9])
})

test('resolvePaymentUrl rejects when no link can be found', async () => {
  await assert.rejects(
    resolvePaymentUrl({ orderId: 1 }, async () => ({ status: 'PENDING' })),
    { message: 'Không lấy được liên kết thanh toán VNPay.' },
  )
})

test('readVnpayReturn', () => {
  assert.equal(readVnpayReturn(new URLSearchParams('')).status, 'none')
  const ok = readVnpayReturn(new URLSearchParams('vnp_ResponseCode=00&vnp_Amount=1500000000&vnp_TxnRef=123'))
  assert.equal(ok.status, 'success')
  assert.equal(ok.amount, 15000000)
  assert.equal(ok.txnRef, '123')
  assert.equal(readVnpayReturn(new URLSearchParams('vnp_ResponseCode=24')).status, 'failed')
  assert.equal(
    readVnpayReturn(new URLSearchParams('vnp_ResponseCode=00&vnp_TransactionStatus=02')).status,
    'failed',
  )
  assert.equal(
    readVnpayReturn(new URLSearchParams('vnp_ResponseCode=00&vnp_TransactionStatus=00')).status,
    'success',
  )
})

test('decidePaymentOutcome: unverified 00 is pending, never success', async () => {
  const { decidePaymentOutcome } = await import('../src/utils/payment.js')
  assert.equal(decidePaymentOutcome('success', null), 'pending')
  assert.equal(decidePaymentOutcome('failed', null), 'failed')
  assert.equal(decidePaymentOutcome('success', { success: false }), 'failed')
  assert.equal(decidePaymentOutcome('failed', { success: true }), 'success')
})

test('resolvePaymentUrl rejects without calling requestPayment when order has no id', async () => {
  let called = false
  await assert.rejects(
    resolvePaymentUrl({ status: 'CHO_XAC_NHAN' }, async () => {
      called = true
      return {}
    }),
    { message: 'Không xác định được đơn hàng để thanh toán.' },
  )
  assert.equal(called, false)
})
