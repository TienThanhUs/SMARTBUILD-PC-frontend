import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { paymentApi, recallVnpayOrder, rememberVnpayOrder } from '../../api/payments'
import { CheckoutSteps } from '../../components/CheckoutSteps'
import { AlertCircleIcon, CheckIcon } from '../../components/Icons'
import { useCart } from '../../context/CartContext'
import { formatCurrencyVND } from '../../utils/format'
import { decidePaymentOutcome, readVnpayReturn, resolvePaymentUrl } from '../../utils/payment'

// VNPay chuyển người dùng về đây kèm query vnp_*. Kết quả trong query chưa được
// kiểm tra chữ ký nên chỉ dùng tạm khi backend chưa xác nhận được.
export function PaymentResultPage() {
  const location = useLocation()
  const { refreshCart } = useCart()
  const local = useMemo(() => readVnpayReturn(new URLSearchParams(location.search)), [location.search])

  // null: đang hỏi backend; { outcome, orderId, error? }
  const [result, setResult] = useState(null)

  // Giỏ đã được backend xóa khi tạo đơn: tải lại để biểu tượng giỏ đúng.
  useEffect(() => {
    refreshCart().catch(() => {})
  }, [refreshCart])

  useEffect(() => {
    if (local.status === 'none') return
    let active = true
    paymentApi
      .verifyVnpayReturn(location.search.replace(/^\?/, ''))
      .then((verified) => {
        if (!active) return
        setResult({
          outcome: decidePaymentOutcome(local.status, verified),
          orderId: verified?.orderId ?? recallVnpayOrder(),
        })
      })
      .catch(() => {
        if (active) setResult({ outcome: 'failed', orderId: recallVnpayOrder(), error: true })
      })
    return () => {
      active = false
    }
  }, [local.status, location.search])

  if (local.status === 'none') {
    return (
      <ResultCard
        tone="error"
        title="Không tìm thấy giao dịch"
        text="Trang này chỉ hiển thị kết quả sau khi bạn thanh toán qua VNPay."
        actions={
          <Link to="/" className="btn-primary flex-1">
            Về trang chủ
          </Link>
        }
      />
    )
  }

  if (!result) {
    return (
      <div className="space-y-6">
        <CheckoutSteps current={3} />
        <section className="card mx-auto max-w-lg space-y-4 p-8" aria-busy="true">
          <div className="mx-auto size-16 animate-pulse rounded-full bg-surface-muted" />
          <div className="mx-auto h-6 w-2/3 animate-pulse rounded bg-surface-muted" />
          <div className="h-20 animate-pulse rounded-xl bg-surface-muted" />
          <p className="text-center text-sm text-text-muted" role="status">Đang xác nhận thanh toán...</p>
        </section>
      </div>
    )
  }

  const orderLink = result.orderId ? `/orders/${result.orderId}` : '/orders'
  const retry = result.orderId ? <RetryPaymentButton orderId={result.orderId} /> : null
  const details = (
    <dl className="w-full space-y-2 rounded-xl bg-surface-muted p-4 text-sm">
      {local.txnRef && (
        <div className="flex justify-between gap-3">
          <dt className="text-text-muted">Mã giao dịch</dt>
          <dd className="font-semibold text-ink">#{local.txnRef}</dd>
        </div>
      )}
      {local.amount > 0 && (
        <div className="flex justify-between gap-3">
          <dt className="text-text-muted">Số tiền</dt>
          <dd className="font-semibold text-brand-600">{formatCurrencyVND(local.amount)}</dd>
        </div>
      )}
      <div className="flex justify-between gap-3">
        <dt className="text-text-muted">Phương thức</dt>
        <dd className="font-medium text-ink">VNPay</dd>
      </div>
    </dl>
  )

  if (result.outcome === 'pending') {
    return (
      <ResultCard
        tone="pending"
        title="Đang xác nhận thanh toán"
        text="VNPay đã báo giao dịch, hệ thống đang chờ xác nhận. Trạng thái thanh toán sẽ được cập nhật trong đơn hàng của bạn."
        details={details}
        actions={
          <>
            <Link to={orderLink} className="btn-primary flex-1">
              Xem đơn hàng
            </Link>
            <Link to="/products" className="btn-secondary flex-1">
              Tiếp tục mua sắm
            </Link>
          </>
        }
      />
    )
  }

  if (result.outcome === 'success') {
    return (
      <ResultCard
        tone="success"
        title="Thanh toán thành công!"
        text="Cảm ơn bạn đã mua sắm tại SmartBuild PC. Đơn hàng đang chờ xác nhận."
        details={details}
        actions={
          <>
            <Link to={orderLink} className="btn-primary flex-1">
              Xem đơn hàng
            </Link>
            <Link to="/products" className="btn-secondary flex-1">
              Tiếp tục mua sắm
            </Link>
          </>
        }
      />
    )
  }

  return (
    <ResultCard
      tone="error"
      title="Thanh toán chưa thành công"
      text={
        result.error
          ? 'Không xác nhận được giao dịch. Vui lòng kiểm tra lại trong đơn hàng của bạn.'
          : 'Giao dịch không thành công hoặc đã bị hủy. Đơn hàng vẫn được lưu, bạn có thể xem lại trong Đơn hàng của tôi.'
      }
      details={details}
      actions={
        <>
          {retry}
          <Link to={orderLink} className={retry ? 'btn-secondary flex-1' : 'btn-primary flex-1'}>
            Xem đơn hàng
          </Link>
        </>
      }
    />
  )
}

// Thanh toán lại cho đơn VNPay chưa trả tiền: xin link mới rồi chuyển sang VNPay.
export function RetryPaymentButton({ orderId, className = 'btn-primary flex-1' }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const handleClick = async () => {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const url = await resolvePaymentUrl({ orderId }, paymentApi.createVnpay)
      rememberVnpayOrder(orderId)
      window.location.assign(url)
    } catch (err) {
      setError(err.message || 'Không mở được cổng thanh toán VNPay.')
      setBusy(false)
    }
  }
  return (
    <span className="flex flex-1 flex-col gap-1">
      <button type="button" className={className} disabled={busy} onClick={handleClick}>
        {busy ? 'Đang chuyển tới VNPay...' : 'Thử lại thanh toán'}
      </button>
      {error && <span role="alert" className="text-xs text-error-text">{error}</span>}
    </span>
  )
}

function ResultCard({ tone, title, text, details, actions }) {
  const success = tone === 'success'
  const pending = tone === 'pending'
  return (
    <div className="space-y-6">
      <CheckoutSteps current={3} />
      <section className="card mx-auto flex max-w-lg flex-col items-center gap-5 p-8 text-center motion-safe:animate-pop-in sm:p-10">
        <span
          className={`grid size-16 place-items-center rounded-full ring-8 ${
            success
              ? 'bg-success-bg text-success-text ring-success-bg/50'
              : pending
                ? 'bg-warning-bg text-warning-text ring-warning-bg/50'
                : 'bg-error-bg text-error-text ring-error-bg/50'
          }`}
        >
          {success ? <CheckIcon className="size-8" /> : <AlertCircleIcon className="size-8" />}
        </span>
        <div>
          <h1 className="text-2xl font-bold">{title}</h1>
          <p className="mt-2 text-sm text-text-muted">{text}</p>
        </div>
        {details}
        <div className="flex w-full flex-col gap-3 sm:flex-row">{actions}</div>
      </section>
    </div>
  )
}
