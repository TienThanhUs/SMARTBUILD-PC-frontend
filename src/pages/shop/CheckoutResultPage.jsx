import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { verifyVnPayCallback } from '../../api/payment'
import { AlertCircleIcon, CheckIcon } from '../../components/Icons'
import { formatCurrencyVND } from '../../utils/format'

export function CheckoutResultPage() {
  const [searchParams] = useSearchParams()
  const params = useMemo(() => Object.fromEntries(searchParams.entries()), [searchParams])
  const hasRequiredParams = Boolean(params.vnp_TxnRef && params.vnp_SecureHash)

  const [status, setStatus] = useState(hasRequiredParams ? 'loading' : 'error')
  const [result, setResult] = useState(null)
  const [errorMessage, setErrorMessage] = useState(
    hasRequiredParams ? '' : 'Thiếu thông tin xác thực giao dịch từ VNPay.'
  )

  useEffect(() => {
    if (!hasRequiredParams) {
      return undefined
    }

    let cancelled = false
    verifyVnPayCallback(params)
      .then((data) => {
        if (cancelled) return
        setResult(data)
        setStatus(data.success ? 'success' : 'error')
        if (!data.success) {
          setErrorMessage(data.message || 'Giao dịch thanh toán không thành công.')
        }
      })
      .catch((err) => {
        if (cancelled) return
        setStatus('error')
        setErrorMessage(err.message || 'Không thể xác thực kết quả thanh toán.')
      })

    return () => {
      cancelled = true
    }
  }, [hasRequiredParams, params])

  if (status === 'loading') {
    return (
      <div className="mx-auto max-w-lg py-12">
        <div className="card space-y-4 p-8 text-center" aria-busy="true">
          <div className="mx-auto size-12 animate-pulse rounded-full bg-surface-muted" />
          <h1 className="text-lg font-semibold text-ink">Đang xác thực giao dịch VNPay...</h1>
          <p className="text-sm text-text-muted">Vui lòng không đóng trình duyệt trong giây lát.</p>
        </div>
      </div>
    )
  }

  if (status === 'success' && result) {
    return (
      <div className="mx-auto max-w-lg py-12">
        <div className="card space-y-6 p-8 text-center">
          <div className="mx-auto flex size-14 items-center justify-center rounded-full border border-success-border bg-success-bg text-success-text">
            <CheckIcon className="size-7" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-bold text-ink">Thanh toán thành công</h1>
            <p className="text-sm text-text-muted">{result.message}</p>
          </div>

          <dl className="space-y-2 rounded-xl border border-border bg-surface-muted p-4 text-left text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-text-muted">Mã đơn hàng</dt>
              <dd className="font-semibold text-ink tabular-nums">#{result.orderId}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-text-muted">Mã giao dịch</dt>
              <dd className="font-mono text-xs text-ink">{result.transactionRef}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-text-muted">Số tiền đã thanh toán</dt>
              <dd className="font-bold text-ink tabular-nums">
                {formatCurrencyVND(Number(result.amount))}
              </dd>
            </div>
          </dl>

          <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Link to={`/orders/${result.orderId}`} className="btn-primary">
              Xem chi tiết đơn hàng
            </Link>
            <Link to="/products" className="btn-secondary">
              Tiếp tục mua sắm
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-lg py-12">
      <div className="card space-y-6 p-8 text-center">
        <div className="mx-auto flex size-14 items-center justify-center rounded-full border border-error-border bg-error-bg text-error-text">
          <AlertCircleIcon className="size-7" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-ink">Thanh toán chưa hoàn tất</h1>
          <p className="text-sm text-error-text">{errorMessage}</p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Link to="/orders" className="btn-primary">
            Kiểm tra đơn hàng
          </Link>
          <Link to="/" className="btn-secondary">
            Về trang chủ
          </Link>
        </div>
      </div>
    </div>
  )
}
