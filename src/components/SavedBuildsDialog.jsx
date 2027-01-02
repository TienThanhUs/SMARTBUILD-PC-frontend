import { useEffect, useRef, useState } from 'react'
import { buildCode } from '../utils/savedBuilds'
import { FormError } from './FormError'
import { SavedBuildList } from './SavedBuildList'

// Lưu máy đang ráp và mở lại các máy đã lưu.
export function SavedBuildsDialog({ build, defaultName, saved, onSave, onOpen, onRemove, onClose }) {
  const ref = useRef(null)
  const [name, setName] = useState(defaultName)
  const [error, setError] = useState('')
  const code = buildCode(build)
  const already = saved.some((item) => item.code === code)

  useEffect(() => {
    ref.current?.showModal()
  }, [])

  const submit = (event) => {
    event.preventDefault()
    setError(onSave(code, name.trim()) ? '' : 'Trình duyệt đang chặn lưu dữ liệu nên chưa lưu được.')
  }

  return (
    <dialog
      ref={ref}
      className="swap swap-small"
      aria-labelledby="saved-title"
      onClose={onClose}
      onClick={(event) => event.target === event.currentTarget && onClose()}
    >
      <div className="swap-head">
        <h2 id="saved-title">Máy đã lưu</h2>
        <button type="button" className="link" onClick={onClose}>Đóng</button>
      </div>
      <div className="swap-body">
        {code && !already && (
          <form className="save-form" onSubmit={submit}>
            <div className="field">
              <label htmlFor="build-name">Tên máy đang ráp</label>
              <input id="build-name" required maxLength={60} value={name} onChange={(event) => setName(event.target.value)} />
            </div>
            <button type="submit" className="btn" disabled={!name.trim()}>Lưu</button>
          </form>
        )}
        <FormError message={error} />
        {saved.length > 0 && <SavedBuildList saved={saved} currentCode={code} onOpen={onOpen} onRemove={onRemove} />}
        <p className="muted">Máy được lưu trên trình duyệt này.</p>
      </div>
    </dialog>
  )
}
