import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { paymentApi, recallVnpayOrder, rememberVnpayOrder } from '../../api/payments'
import { FormError } from '../../components/FormError'
import { OrderStage } from '../../components/OrderStage'
import { useCart } from '../../context/CartContext'
import { decidePaymentOutcome, readVnpayReturn, resolvePaymentUrl } from '../../utils/payment'
import { formatDong } from '../../utils/pcBuild'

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
      <ResultPage
        title="Không tìm thấy giao dịch"
        text="Trang này chỉ hiện kết quả sau khi bạn thanh toán qua VNPay."
        actions={<Link to="/" className="btn">Về trang chủ</Link>}
      />
    )
  }

  if (!result) {
    return <ResultPage busy title="Đang xác nhận thanh toán..." text="Việc này thường mất vài giây, bạn đừng đóng trang." />
  }

  const orderLink = result.orderId ? `/orders/${result.orderId}` : '/orders'
  const details = (
    <dl className="specs max-w-md">
      {local.txnRef && <div><dt>Mã giao dịch</dt><dd className="break-all">#{local.txnRef}</dd></div>}
      {local.amount > 0 && <div><dt>Số tiền</dt><dd>{formatDong(local.amount)}</dd></div>}
      <div><dt>Cách trả</dt><dd>VNPay</dd></div>
    </dl>
  )
  const nextSteps = (
    <>
      <Link to={orderLink} className="btn">Theo dõi đơn</Link>
      <Link to="/products" className="btn btn-line">Mua thêm</Link>
    </>
  )

  if (result.outcome === 'pending') {
    return (
      <ResultPage
        title="Đang chờ xác nhận thanh toán"
        text="VNPay đã báo giao dịch, hệ thống đang đối chiếu. Trạng thái sẽ cập nhật trong đơn hàng của bạn."
        details={details}
        actions={nextSteps}
      />
    )
  }

  if (result.outcome === 'success') {
    return (
      <ResultPage
        assembled
        title="Thanh toán thành công!"
        text="Đơn hàng đang chờ cửa hàng xác nhận."
        details={details}
        actions={nextSteps}
      />
    )
  }

  return (
    <ResultPage
      title="Thanh toán chưa thành công"
      text={
        result.error
          ? 'Không xác nhận được giao dịch. Mở đơn hàng để xem trạng thái mới nhất trước khi trả lại.'
          : 'Giao dịch bị hủy hoặc không thành công. Đơn vẫn được lưu, bạn có thể trả tiền lại.'
      }
      details={details}
      actions={
        <>
          {result.orderId && <RetryPaymentButton orderId={result.orderId} />}
          <Link to={orderLink} className={result.orderId ? 'btn btn-line' : 'btn'}>Xem đơn hàng</Link>
        </>
      }
    />
  )
}

// Thanh toán lại cho đơn VNPay chưa trả tiền: xin link mới rồi chuyển sang VNPay.
export function RetryPaymentButton({ orderId, className = 'btn' }) {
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
    <span className="flex flex-col gap-2">
      <button type="button" className={className} disabled={busy} onClick={handleClick}>
        {busy ? 'Đang chuyển tới VNPay...' : 'Thử lại thanh toán'}
      </button>
      <FormError message={error} />
    </span>
  )
}

function ResultPage({ title, text, details, actions, busy = false, assembled = false }) {
  return (
    <div className="status-page" aria-busy={busy}>
      <div>
        <h1 role={busy ? 'status' : undefined}>{title}</h1>
        <p className="lead">{text}</p>
        {details}
        {actions && <div className="actions">{actions}</div>}
      </div>
      <OrderStage
        key={String(assembled)}
        productIds={[]}
        startAt={assembled ? 1 : 0}
        poster={assembled ? 'st2' : 'st0'}
        alt={assembled ? 'Máy đã ráp xong' : 'Thùng máy trống'}
      />
    </div>
  )
}
