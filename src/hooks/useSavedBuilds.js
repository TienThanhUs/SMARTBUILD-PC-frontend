import { useEffect, useState } from 'react'
import { addSaved, parseSaved } from '../utils/savedBuilds'

// Máy đã lưu nằm trong trình duyệt này: [{ code, name, savedAt }].
const KEY = 'sbpc.builds.v1'

function read() {
  try {
    return parseSaved(localStorage.getItem(KEY))
  } catch {
    return []
  }
}

export function useSavedBuilds() {
  const [saved, setSaved] = useState(read)

  useEffect(() => {
    const sync = (event) => event.key === KEY && setSaved(read())
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  // Đọc lại trước khi ghi để không mất máy vừa lưu ở tab khác. Trả false nếu trình duyệt không cho lưu.
  const write = (change) => {
    const next = change(read())
    try {
      localStorage.setItem(KEY, JSON.stringify(next))
    } catch {
      return false
    }
    setSaved(next)
    return true
  }

  return {
    saved,
    save: (code, name) => write((list) => addSaved(list, { code, name, savedAt: new Date().toISOString() })),
    remove: (code) => write((list) => list.filter((item) => item.code !== code)),
  }
}
