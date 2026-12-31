// Nút chọn một giá trị, bấm lại để bỏ. `counts`: { giá trị: số món }.
export function ChoiceButtons({ name, counts, value, onChange, dots }) {
  const options = Object.entries(counts)
  if (options.length < 2 && !value) return null
  return (
    <div className="choices" role="group" aria-label={name}>
      <p className="field-name">{name}</p>
      <div>
        {options.map(([option, count]) => (
          <button
            key={option}
            type="button"
            aria-pressed={value === option}
            onClick={() => onChange(value === option ? '' : option)}
          >
            {dots?.[option] && <i style={{ background: dots[option] }} />}
            {option}
            <small aria-label={`${count} món`}>{count}</small>
          </button>
        ))}
      </div>
    </div>
  )
}
