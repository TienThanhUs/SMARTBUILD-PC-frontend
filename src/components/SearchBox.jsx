import { useId, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { useStudio } from '../context/StudioContext'
import { suggestParts } from '../utils/partFilter'
import { formatDong, specLine } from '../utils/pcBuild'
import { SearchIcon } from './Icons'
import { PartPicture } from './PartPicture'

// Ô tìm kiếm trên đầu trang, gõ tới đâu gợi ý tới đó.
export function SearchBox() {
  const navigate = useNavigate()
  const location = useLocation()
  const listId = useId()
  const { catalog, requestCatalog } = useStudio()
  const [searchParams] = useSearchParams()
  const onProducts = location.pathname === '/products'
  const urlKeyword = onProducts ? (searchParams.get('keyword') ?? searchParams.get('q') ?? '') : ''
  const [keyword, setKeyword] = useState(urlKeyword)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)

  // Từ khóa trên URL đổi (sang trang khác, bấm xóa ở trang linh kiện) thì cập nhật ô tìm kiếm.
  const [prevUrlKeyword, setPrevUrlKeyword] = useState(urlKeyword)
  if (prevUrlKeyword !== urlKeyword) {
    setPrevUrlKeyword(urlKeyword)
    setKeyword(urlKeyword)
  }

  const found = open ? suggestParts(catalog.parts, keyword) : []
  const close = () => {
    setOpen(false)
    setActive(-1)
  }

  const submit = (event) => {
    event.preventDefault()
    close()
    if (found[active]) {
      navigate(`/products/${found[active].id}`)
      return
    }
    const next = onProducts ? new URLSearchParams(searchParams) : new URLSearchParams()
    next.delete('q')
    if (keyword.trim()) next.set('keyword', keyword.trim())
    else next.delete('keyword')
    const query = next.toString()
    navigate(query ? `/products?${query}` : '/products')
  }

  const onKeyDown = (event) => {
    if (event.key === 'Escape' && open) {
      event.preventDefault()
      close()
    }
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key]
    if (!step || !found.length) return
    event.preventDefault()
    setActive((current) => ((current + 1 + step + found.length + 1) % (found.length + 1)) - 1)
  }

  return (
    <form
      role="search"
      onSubmit={submit}
      className="top-find"
      onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && close()}
    >
      <input
        type="search"
        role="combobox"
        aria-label="Tìm kiếm linh kiện"
        aria-expanded={found.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={found[active] ? `${listId}-${active}` : undefined}
        value={keyword}
        onFocus={requestCatalog}
        onChange={(event) => {
          setKeyword(event.target.value)
          setOpen(true)
          setActive(-1)
        }}
        onKeyDown={onKeyDown}
        placeholder="Tìm RTX 4060, i5-12400F, DDR5"
        autoComplete="off"
      />
      <button type="submit" aria-label="Tìm">
        <SearchIcon className="size-5" />
      </button>
      {found.length > 0 && (
        <div className="suggest">
          <ul id={listId} role="listbox" aria-label="Linh kiện gợi ý">
            {found.map((part, index) => (
              <li key={part.id} id={`${listId}-${index}`} role="option" aria-selected={index === active}>
                <Link to={`/products/${part.id}`} tabIndex={-1} onClick={close}>
                  <PartPicture part={part} />
                  <span>
                    <b>{part.shortName}</b>
                    <small>{specLine(part)}</small>
                  </span>
                  <b>{formatDong(part.price)}</b>
                </Link>
              </li>
            ))}
          </ul>
          <button type="submit" className="suggest-all" onClick={() => setActive(-1)}>Xem tất cả kết quả</button>
        </div>
      )}
    </form>
  )
}
