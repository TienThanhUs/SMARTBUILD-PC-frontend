import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { paymentApi } from '../../api/payments'
import { CheckoutSteps } from '../../components/CheckoutSteps'
import { AlertCircleIcon, CheckIcon } from '../../components/Icons'
import { useCart } from '../../context/CartContext'
import { formatCurrencyVND } from '../../utils/format'
import { readVnpayReturn } from '../../utils/payment'

// VNPay chuyển người dùng về đây kèm query vnp_*. Kết quả trong query chưa được
// kiểm tra chữ ký nên chỉ dùng tạm khi backend chưa xác nhận được.
export function PaymentResultPage() {
  const location = useLocation()
  const { refreshCart } = useCart()
  const local = useMemo(() => readVnpayReturn(new URLSearchParams(location.search)), [location.search])

  // null: đang hỏi backend; { success, orderId, confirmed }
  const [result, setResult] = useState(null)

  useEffect(() => {
    if (local.status === 'none') return
    let active = true
    paymentApi
      .verifyVnpayReturn(location.search.replace(/^\?/, ''))
      .then((verified) => {
        if (!active) return
        setResult(
          verified
            ? { success: verified.success, orderId: verified.orderId, confirmed: true }
            : { success: local.status === 'success', orderId: null, confirmed: false },
        )
      })
      .catch(() => {
        if (active) setResult({ success: false, orderId: null, confirmed: true, error: true })
      })
    refreshCart()
    return () => {
      active = false
    }
  }, [local.status, location.search, refreshCart])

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

  if (result.success) {
    return (
      <ResultCard
        tone="success"
        title="Thanh toán thành công!"
        text="Cảm ơn bạn đã mua sắm tại SmartBuild PC. Đơn hàng đang chờ xác nhận."
        note={result.confirmed ? '' : 'Đang chờ hệ thống xác nhận thanh toán. Trạng thái sẽ được cập nhật trong đơn hàng.'}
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
          <Link to={orderLink} className="btn-primary flex-1">
            Xem đơn hàng
          </Link>
          <Link to="/cart" className="btn-secondary flex-1">
            Về giỏ hàng
          </Link>
        </>
      }
    />
  )
}

function ResultCard({ tone, title, text, note, details, actions }) {
  const success = tone === 'success'
  return (
    <div className="space-y-6">
      <CheckoutSteps current={3} />
      <section className="card mx-auto flex max-w-lg flex-col items-center gap-5 p-8 text-center motion-safe:animate-pop-in sm:p-10">
        <span
          className={`grid size-16 place-items-center rounded-full ring-8 ${
            success
              ? 'bg-success-bg text-success-text ring-success-bg/50'
              : 'bg-error-bg text-error-text ring-error-bg/50'
          }`}
        >
          {success ? <CheckIcon className="size-8" /> : <AlertCircleIcon className="size-8" />}
        </span>
        <div>
          <h1 className="text-2xl font-bold">{title}</h1>
          <p className="mt-2 text-sm text-text-muted">{text}</p>
          {note && (
            <p className="mt-2 text-xs text-text-muted" role="status">
              {note}
            </p>
          )}
        </div>
        {details}
        <div className="flex w-full flex-col gap-3 sm:flex-row">{actions}</div>
      </section>
    </div>
  )
}
