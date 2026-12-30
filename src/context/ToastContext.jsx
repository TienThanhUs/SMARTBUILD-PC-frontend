/* oxlint-disable react/only-export-components */
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'

const ToastContext = createContext(() => {})
const VISIBLE_MS = 2800

// Thông báo ngắn ở đầu trang. Dùng: const toast = useToast(); toast('Đã thêm 8 món vào giỏ')
export function ToastProvider({ children }) {
  const [message, setMessage] = useState('')
  const [visible, setVisible] = useState(false)
  const timer = useRef(null)

  const toast = useCallback((text) => {
    clearTimeout(timer.current)
    setMessage(text)
    setVisible(true)
    timer.current = setTimeout(() => setVisible(false), VISIBLE_MS)
  }, [])
  useEffect(() => () => clearTimeout(timer.current), [])

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div role="status" className={`toast ${visible ? 'is-visible' : ''}`}>
        {message}
      </div>
    </ToastContext.Provider>
  )
}

export const useToast = () => useContext(ToastContext)
