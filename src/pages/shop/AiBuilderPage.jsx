import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { buildPcWithAi, checkBuildCompatibility } from '../../api/aiBuilder'
import { catalogApi } from '../../api/catalog'
import { useCart } from '../../context/CartContext'
import {
  AlertCircleIcon,
  CheckIcon,
  ShoppingCartIcon,
  SparklesIcon,
} from '../../components/Icons'
import { formatCurrencyVND } from '../../utils/format'

const SLOT_ORDER = [
  { key: 'CPU', label: 'CPU / Vi xử lý' },
  { key: 'MAINBOARD', label: 'Bo mạch chủ' },
  { key: 'RAM', label: 'Bộ nhớ RAM' },
  { key: 'GPU', label: 'Card đồ họa' },
  { key: 'PSU', label: 'Nguồn máy tính' },
  { key: 'STORAGE', label: 'Ổ cứng SSD' },
  { key: 'CASE', label: 'Vỏ máy tính' },
  { key: 'COOLER', label: 'Tản nhiệt' },
]

const BUDGET_PRESETS = [
  { label: '18.000.000 ₫ (Phổ thông)', value: 18000000 },
  { label: '25.000.000 ₫ (Gaming 1080p/2K)', value: 25000000 },
  { label: '35.000.000 ₫ (Gaming 2K & Stream)', value: 35000000 },
  { label: '50.000.000 ₫ (Đồ họa / 4K)', value: 50000000 },
]

const PURPOSE_OPTIONS = [
  'Gaming 2K / 4K & Stream',
  'Đồ họa 3D / Render AI',
  'Văn phòng & Lập trình',
]

function summarizeSpecs(specs) {
  if (!specs || typeof specs !== 'object') return ''
  const parts = []
  if (specs.socket) parts.push(`Socket ${specs.socket}`)
  if (specs.ramType) parts.push(specs.ramType)
  if (specs.formFactor) parts.push(specs.formFactor)
  if (specs.wattage) parts.push(`${specs.wattage}W`)
  if (specs.tdp) parts.push(`TDP ${specs.tdp}W`)
  if (specs.capacityGb) parts.push(`${specs.capacityGb}GB`)
  if (specs.lengthMm) parts.push(`Dài ${specs.lengthMm}mm`)
  if (specs.maxGpuLengthMm) parts.push(`GPU tối đa ${specs.maxGpuLengthMm}mm`)
  return parts.slice(0, 4).join(' · ')
}

export function AiBuilderPage() {
  const navigate = useNavigate()
  const { addBatchToCart } = useCart()

  const [userPrompt, setUserPrompt] = useState(
    'Build dàn PC chơi game 2K mượt mà, tản nhiệt mát mẻ, dễ nâng cấp về sau.'
  )
  const [maxBudget, setMaxBudget] = useState(30000000)
  const [purpose, setPurpose] = useState(PURPOSE_OPTIONS[0])
  const [preferredColor, setPreferredColor] = useState('')

  const [status, setStatus] = useState('idle') // idle | loading | success | error
  const [errorMessage, setErrorMessage] = useState('')
  const [components, setComponents] = useState({})
  const [aiExplanation, setAiExplanation] = useState('')
  const [fallbackUsed, setFallbackUsed] = useState(false)
  const [estimatedWattage, setEstimatedWattage] = useState(0)
  const [warnings, setWarnings] = useState([])
  const [checkingCompat, setCheckingCompat] = useState(false)
  const [addingBatch, setAddingBatch] = useState(false)
  const [batchError, setBatchError] = useState('')

  // Modal state for swapping a slot
  const [editingSlot, setEditingSlot] = useState(null)
  const [slotCandidates, setSlotCandidates] = useState([])
  const [candidatesStatus, setCandidatesStatus] = useState('idle') // idle | loading | error
  const [candidatesError, setCandidatesError] = useState('')

  const totalPrice = useMemo(
    () =>
      SLOT_ORDER.reduce(
        (sum, slot) => sum + Number(components[slot.key]?.price ?? 0),
        0
      ),
    [components]
  )

  const selectedCount = useMemo(
    () => SLOT_ORDER.filter((slot) => Boolean(components[slot.key])).length,
    [components]
  )

  const budgetPercent = useMemo(() => {
    if (!maxBudget || maxBudget <= 0) return 0
    return Math.min(100, Math.round((totalPrice / maxBudget) * 100))
  }, [totalPrice, maxBudget])

  const handleBuildSubmit = async (e) => {
    e.preventDefault()
    if (!userPrompt.trim()) {
      setStatus('error')
      setErrorMessage('Vui lòng nhập mô tả nhu cầu sử dụng.')
      return
    }
    if (Number(maxBudget) < 5000000) {
      setStatus('error')
      setErrorMessage('Ngân sách tối thiểu là 5.000.000 ₫.')
      return
    }

    setStatus('loading')
    setErrorMessage('')
    try {
      const result = await buildPcWithAi({
        userPrompt: userPrompt.trim(),
        maxBudget: Number(maxBudget),
        purpose,
        preferredColor: preferredColor || null,
      })
      setComponents(result.components || {})
      setEstimatedWattage(result.estimatedWattage || 0)
      setWarnings(result.warnings || [])
      setAiExplanation(result.aiExplanation || '')
      setFallbackUsed(Boolean(result.fallbackUsed))
      setStatus('success')
    } catch (err) {
      setStatus('error')
      setErrorMessage(err.message || 'Không thể tạo cấu hình PC. Vui lòng thử lại.')
    }
  }

  const openSwapModal = async (slotKey) => {
    setEditingSlot(slotKey)
    setCandidatesStatus('loading')
    setCandidatesError('')
    try {
      const data = await catalogApi.getProducts({ category: slotKey, page: 0, size: 50 })
      setSlotCandidates(data.products || [])
      setCandidatesStatus('success')
    } catch (err) {
      setCandidatesStatus('error')
      setCandidatesError(err.message || 'Không tải được danh sách linh kiện.')
    }
  }

  const handleSelectCandidate = async (slotKey, product) => {
    const nextComponents = { ...components, [slotKey]: product }
    setComponents(nextComponents)
    setEditingSlot(null)

    const ids = SLOT_ORDER.map((s) => nextComponents[s.key]?.id).filter(Boolean)
    if (ids.length < 2) return

    setCheckingCompat(true)
    try {
      const checkRes = await checkBuildCompatibility(ids)
      setWarnings(checkRes.warnings || [])
      setEstimatedWattage(checkRes.totalWattage || 0)
    } catch (err) {
      setWarnings([err.message || 'Không kiểm tra được tương thích.'])
    } finally {
      setCheckingCompat(false)
    }
  }

  const handleAddAllToCart = async () => {
    const items = SLOT_ORDER.map((s) => components[s.key]?.id)
      .filter(Boolean)
      .map((productId) => ({ productId, quantity: 1 }))

    if (items.length === 0) return

    setAddingBatch(true)
    setBatchError('')
    try {
      await addBatchToCart(items)
      navigate('/cart')
    } catch (err) {
      if (err.status === 401) {
        navigate('/login', { state: { from: '/ai-builder' } })
        return
      }
      setBatchError(err.message || 'Không thể thêm trọn bộ vào giỏ hàng.')
    } finally {
      setAddingBatch(false)
    }
  }

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-2 border-b border-border pb-6">
        <div className="inline-flex w-fit items-center gap-1.5 rounded-full border border-brand-100 bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
          <SparklesIcon className="size-4" />
          <span>AI Smart PC Builder</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
          Tự động lắp ráp PC bằng AI
        </h1>
        <p className="max-w-2xl text-sm text-text-muted sm:text-base">
          Nhập ngân sách và nhu cầu sử dụng. Hệ thống sẽ đề xuất 8 linh kiện khả dụng và kiểm tra
          tương thích phần cứng tự động (Socket, chuẩn RAM, kích thước Case/GPU, công suất nguồn).
        </p>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Cột trái: Form thông số yêu cầu */}
        <form onSubmit={handleBuildSubmit} className="card space-y-5 p-5 lg:col-span-4">
          <h2 className="border-b border-border pb-3 text-base font-semibold text-ink">
            Thông số yêu cầu
          </h2>

          <div>
            <label htmlFor="ai-prompt" className="label">
              Mô tả nhu cầu sử dụng
            </label>
            <textarea
              id="ai-prompt"
              rows={3}
              maxLength={500}
              value={userPrompt}
              onChange={(e) => setUserPrompt(e.target.value)}
              placeholder="Ví dụ: Build PC chơi game 2K, chạy Premiere mượt..."
              className="input min-h-24 resize-y"
            />
            <p className="mt-1 text-xs text-text-muted">{userPrompt.length}/500 ký tự</p>
          </div>

          <div>
            <label htmlFor="ai-budget" className="label">
              Ngân sách tối đa (VNĐ)
            </label>
            <input
              id="ai-budget"
              type="number"
              min={5000000}
              step={500000}
              value={maxBudget}
              onChange={(e) => setMaxBudget(e.target.value)}
              className="input tabular-nums"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {BUDGET_PRESETS.map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => setMaxBudget(preset.value)}
                  className={`min-h-11 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                    Number(maxBudget) === preset.value
                      ? 'border-brand-600 bg-brand-50 text-brand-700'
                      : 'border-border bg-surface text-text-secondary hover:bg-surface-muted'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="ai-purpose" className="label">
              Mục đích chính
            </label>
            <select
              id="ai-purpose"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              className="input"
            >
              {PURPOSE_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="ai-color" className="label">
              Tông màu ưu tiên (tùy chọn)
            </label>
            <select
              id="ai-color"
              value={preferredColor}
              onChange={(e) => setPreferredColor(e.target.value)}
              className="input"
            >
              <option value="">Không yêu cầu</option>
              <option value="BLACK">Đen (Black)</option>
              <option value="WHITE">Trắng (White)</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={status === 'loading'}
            className="btn-primary w-full"
          >
            <SparklesIcon className="size-4" />
            <span>{status === 'loading' ? 'Đang tối ưu cấu hình...' : 'Tạo cấu hình AI'}</span>
          </button>
        </form>

        {/* Cột giữa & phải: Danh sách 8 linh kiện + Tóm tắt */}
        <div className="space-y-6 lg:col-span-8">
          {status === 'error' && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-2xl border border-error-border bg-error-bg p-4 text-sm text-error-text"
            >
              <AlertCircleIcon className="mt-0.5 size-5 shrink-0" />
              <div className="space-y-1">
                <p className="font-semibold">Không thể tạo cấu hình</p>
                <p>{errorMessage}</p>
              </div>
            </div>
          )}

          {status === 'idle' && (
            <div className="card flex flex-col items-center justify-center gap-3 p-10 text-center">
              <SparklesIcon className="size-10 text-brand-600" />
              <h2 className="text-lg font-semibold text-ink">Sẵn sàng tư vấn cấu hình</h2>
              <p className="max-w-md text-sm text-text-muted">
                Chọn ngân sách và nhấn <strong>Tạo cấu hình AI</strong> để hệ thống chọn 8 linh
                kiện tương thích 100% từ kho hiện có.
              </p>
            </div>
          )}

          {status === 'loading' && (
            <div className="card divide-y divide-border" aria-busy="true">
              {SLOT_ORDER.map((slot) => (
                <div key={slot.key} className="flex items-center justify-between gap-4 p-4">
                  <div className="flex items-center gap-3">
                    <div className="size-14 animate-pulse rounded-xl bg-surface-muted" />
                    <div className="space-y-2">
                      <div className="h-3 w-24 animate-pulse rounded bg-surface-muted" />
                      <div className="h-4 w-56 animate-pulse rounded bg-surface-muted" />
                    </div>
                  </div>
                  <div className="h-5 w-24 animate-pulse rounded bg-surface-muted" />
                </div>
              ))}
            </div>
          )}

          {status === 'success' && (
            <>
              {aiExplanation && (
                <div className="rounded-2xl border border-brand-100 bg-brand-50 p-4 text-sm text-ink">
                  <p className="font-semibold text-brand-700">
                    {fallbackUsed ? 'Gợi ý tối ưu theo bộ quy tắc phần cứng' : 'Tư vấn từ AI SmartBuild'}
                  </p>
                  <p className="mt-1 text-text-secondary">{aiExplanation}</p>
                </div>
              )}

              <section className="card divide-y divide-border overflow-hidden">
                {SLOT_ORDER.map((slot) => {
                  const item = components[slot.key]

                  return (
                    <div
                      key={slot.key}
                      className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
                    >
                      <div className="flex min-w-0 items-center gap-3.5">
                        <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-surface-muted">
                          {item?.imageUrl ? (
                            <img
                              src={item.imageUrl}
                              alt={item.name}
                              className="size-full object-cover"
                            />
                          ) : (
                            <span className="text-xs font-semibold text-text-muted">{slot.key}</span>
                          )}
                        </div>
                        <div className="min-w-0 space-y-0.5">
                          <span className="text-xs font-semibold uppercase tracking-wide text-text-muted">
                            {slot.label}
                          </span>
                          {item ? (
                            <>
                              <Link
                                to={`/products/${item.id}`}
                                className="block truncate text-sm font-semibold text-ink hover:text-brand-700"
                              >
                                {item.name}
                              </Link>
                              <p className="text-xs text-text-muted">
                                {summarizeSpecs(item.specs) || `Còn ${item.stockQuantity} sản phẩm`}
                              </p>
                            </>
                          ) : (
                            <p className="text-sm text-text-muted">Chưa chọn linh kiện</p>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
                        <span className="text-sm font-bold text-ink tabular-nums">
                          {item ? formatCurrencyVND(Number(item.price)) : '—'}
                        </span>
                        <button
                          type="button"
                          onClick={() => openSwapModal(slot.key)}
                          className="btn-secondary min-h-11 px-3 py-2 text-xs"
                        >
                          Đổi
                        </button>
                      </div>
                    </div>
                  )
                })}
              </section>

              {/* Tóm tắt & Kiểm tra tương thích */}
              <section className="card space-y-4 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                  <h2 className="text-base font-semibold text-ink">
                    Tổng quan cấu hình ({selectedCount}/8 món)
                  </h2>
                  <span className="text-xs font-medium text-text-muted tabular-nums">
                    Công suất ước tính: ~{estimatedWattage}W
                  </span>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-text-secondary tabular-nums">
                    <span>Ngân sách mục tiêu: {formatCurrencyVND(Number(maxBudget))}</span>
                    <span className="font-semibold text-brand-700">{budgetPercent}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                    <div
                      className={`h-full rounded-full transition-all ${
                        totalPrice > Number(maxBudget) ? 'bg-error-text' : 'bg-brand-600'
                      }`}
                      style={{ width: `${budgetPercent}%` }}
                    />
                  </div>
                </div>

                {checkingCompat ? (
                  <p className="text-sm text-text-muted">Đang kiểm tra lại tương thích...</p>
                ) : warnings.length === 0 ? (
                  <div className="flex items-start gap-2.5 rounded-xl border border-success-border bg-success-bg p-3 text-sm text-success-text">
                    <CheckIcon className="mt-0.5 size-4 shrink-0" />
                    <span>Tương thích 100%: Không phát hiện xung đột phần cứng.</span>
                  </div>
                ) : (
                  <div className="space-y-1.5 rounded-xl border border-error-border bg-error-bg p-3 text-sm text-error-text">
                    <div className="flex items-center gap-2 font-semibold">
                      <AlertCircleIcon className="size-4 shrink-0" />
                      <span>Phát hiện {warnings.length} vấn đề tương thích:</span>
                    </div>
                    <ul className="list-disc space-y-1 pl-5 text-xs">
                      {warnings.map((w, idx) => (
                        <li key={idx}>{w}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {batchError && (
                  <p role="alert" className="text-sm text-error-text">
                    {batchError}
                  </p>
                )}

                <div className="flex flex-col justify-between gap-4 border-t border-border pt-4 sm:flex-row sm:items-center">
                  <div>
                    <p className="text-xs text-text-muted">Tổng chi phí dự kiến</p>
                    <p className="text-2xl font-bold text-ink tabular-nums">
                      {formatCurrencyVND(totalPrice)}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={addingBatch || selectedCount === 0}
                    onClick={handleAddAllToCart}
                    className="btn-primary min-h-11 px-4"
                  >
                    <ShoppingCartIcon className="size-4" />
                    <span>{addingBatch ? 'Đang thêm...' : 'Thêm trọn bộ vào giỏ'}</span>
                  </button>
                </div>
              </section>
            </>
          )}
        </div>
      </div>

      {/* Modal chọn linh kiện thay thế */}
      {editingSlot && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="swap-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4"
        >
          <div className="card flex max-h-[80vh] w-full max-w-xl flex-col overflow-hidden">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <h3 id="swap-modal-title" className="text-base font-semibold text-ink">
                Chọn linh kiện thay thế ({editingSlot})
              </h3>
              <button
                type="button"
                onClick={() => setEditingSlot(null)}
                className="btn-ghost min-h-11 px-3 py-1.5 text-sm"
              >
                Đóng
              </button>
            </div>

            <div className="divide-y divide-border overflow-y-auto">
              {candidatesStatus === 'loading' && (
                <p className="p-6 text-center text-sm text-text-muted">Đang tải danh sách...</p>
              )}
              {candidatesStatus === 'error' && (
                <p className="p-6 text-center text-sm text-error-text">{candidatesError}</p>
              )}
              {candidatesStatus === 'success' && slotCandidates.length === 0 && (
                <p className="p-6 text-center text-sm text-text-muted">
                  Không có linh kiện khả dụng trong danh mục này.
                </p>
              )}
              {candidatesStatus === 'success' &&
                slotCandidates.map((cand) => {
                  const isCurrent = components[editingSlot]?.id === cand.id

                  return (
                    <div
                      key={cand.id}
                      className={`flex items-center justify-between gap-4 p-4 ${
                        isCurrent ? 'bg-brand-50/70' : ''
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink">{cand.name}</p>
                        <p className="text-xs text-text-muted">
                          {summarizeSpecs(cand.specs) || `Tồn kho: ${cand.stockQuantity}`}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-3">
                        <span className="text-sm font-bold text-ink tabular-nums">
                          {formatCurrencyVND(Number(cand.price))}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleSelectCandidate(editingSlot, cand)}
                          className="btn-primary min-h-11 px-3 py-1.5 text-xs"
                        >
                          {isCurrent ? 'Đang chọn' : 'Chọn'}
                        </button>
                      </div>
                    </div>
                  )
                })}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
