/* oxlint-disable react/only-export-components */
// Trạng thái dùng chung của phần ráp máy: danh sách linh kiện, máy đang ráp, màu thùng máy, đèn phòng.
// Máy đang ráp lưu ở localStorage. Mức tiền trang chủ, màu và đèn phòng chỉ nhớ tới khi đóng trang. Giỏ hàng vẫn do CartContext và backend quản lý.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { DEFAULT_LEVEL } from '../data/presets'
import { loadParts } from '../services/partsService'
import { artOf, caseModelOf } from '../utils/partArt'
import { PURPOSES, createPicker } from '../utils/pcBuild'

const StudioContext = createContext(null)
const STORAGE_KEY = 'sbpc.studio.v2'
const VISIT_KEYS = ['level', 'look', 'dark']

export const MIN_BUDGET = 14
export const MAX_BUDGET = 80

const INITIAL = {
  picks: {}, // loại linh kiện → id sản phẩm
  owned: [], // loại đã có sẵn, không tính tiền
  skipped: [], // loại không cần
  compare: [], // id các món đang so sánh, cùng một loại
  budget: 30,
  level: DEFAULT_LEVEL, // mức tiền đang xem ở trang chủ
  purpose: 'game',
  look: { shell: '', light: '', cable: '' }, // rỗng = theo phối màu riêng của từng case
  dark: false,
}

const splitVisit = (state) => {
  const isVisit = ([key]) => VISIT_KEYS.includes(key)
  const entries = Object.entries(state)
  return [Object.fromEntries(entries.filter((item) => !isVisit(item))), Object.fromEntries(entries.filter(isVisit))]
}

function readSaved() {
  try {
    const [kept] = splitVisit(JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? {})
    const visit = JSON.parse(sessionStorage.getItem(STORAGE_KEY)) ?? {}
    const next = { ...INITIAL, ...kept, ...visit, look: { ...INITIAL.look, ...visit.look } }
    if (!PURPOSES[next.purpose]) next.purpose = INITIAL.purpose
    return next
  } catch {
    return INITIAL
  }
}

const EMPTY_CATALOG = { status: 'idle', source: 'api', parts: [] }

export function StudioProvider({ children }) {
  const [saved, setSaved] = useState(readSaved)
  const [catalog, setCatalog] = useState(EMPTY_CATALOG)
  const [catalogNeeded, setCatalogNeeded] = useState(false)

  useEffect(() => {
    try {
      const [kept, visit] = splitVisit(saved)
      localStorage.setItem(STORAGE_KEY, JSON.stringify(kept))
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(visit))
    } catch {
      // Chế độ riêng tư không cho lưu: bỏ qua, chỉ mất phần nhớ giữa các lần mở trang.
    }
  }, [saved])

  // "Tắt đèn phòng" đổi cả trang sang bảng màu tối (xem src/index.css).
  useEffect(() => {
    document.documentElement.dataset.theme = saved.dark ? 'dark' : 'light'
  }, [saved.dark])

  // Chỉ tải linh kiện khi có trang cần tới (usePartsCatalog), trang đăng nhập hay quản trị thì không.
  useEffect(() => {
    if (!catalogNeeded) return
    let ignore = false
    loadParts().then((result) => {
      if (!ignore) setCatalog({ status: 'ready', ...result })
    })
    return () => {
      ignore = true
    }
  }, [catalogNeeded])

  const requestCatalog = useCallback(() => setCatalogNeeded(true), [])
  const update = useCallback(
    (change) => setSaved((current) => ({ ...current, ...(typeof change === 'function' ? change(current) : change) })),
    [],
  )

  const tools = useMemo(() => {
    const byId = new Map(catalog.parts.map((part) => [String(part.id), part]))
    const picker = createPicker(catalog.parts.filter((part) => part.available))
    // Máy ráp sẵn theo ngân sách, ưu tiên các mẫu case trong `cases`.
    const preset = (budget, purpose, cases = []) => {
      for (const model of cases) {
        const chassis = picker.bySlot.CASE.find((part) => artOf(part) === model || caseModelOf(part) === model)
        const build = chassis && picker.pick(budget * 1e6, purpose, { CASE: chassis })
        if (build) return build
      }
      return picker.pick(budget * 1e6, purpose)
    }
    return { byId, picker, preset }
  }, [catalog.parts])

  const build = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(saved.picks)
          .map(([slot, id]) => [slot, tools.byId.get(String(id))])
          .filter(([, part]) => part),
      ),
    [saved.picks, tools.byId],
  )

  const putParts = useCallback(
    (parts) =>
      update((current) => ({
        picks: { ...current.picks, ...Object.fromEntries(parts.map((part) => [part.slot, part.id])) },
        skipped: current.skipped.filter((slot) => !parts.some((part) => part.slot === slot)),
      })),
    [update],
  )
  const replaceBuild = useCallback(
    (nextBuild, extra) =>
      update({
        picks: Object.fromEntries(Object.entries(nextBuild).map(([slot, part]) => [slot, part.id])),
        owned: [],
        skipped: [],
        ...extra,
      }),
    [update],
  )

  const value = useMemo(
    () => ({ ...saved, ...tools, catalog, build, update, putParts, replaceBuild, requestCatalog }),
    [saved, tools, catalog, build, update, putParts, replaceBuild, requestCatalog],
  )
  return <StudioContext.Provider value={value}>{children}</StudioContext.Provider>
}

export function useStudio() {
  const context = useContext(StudioContext)
  if (!context) throw new Error('useStudio phải nằm trong <StudioProvider>.')
  return context
}

// Như useStudio, đồng thời báo rằng trang này cần danh sách linh kiện.
export function usePartsCatalog() {
  const studio = useStudio()
  const { requestCatalog } = studio
  useEffect(requestCatalog, [requestCatalog])
  return studio
}
