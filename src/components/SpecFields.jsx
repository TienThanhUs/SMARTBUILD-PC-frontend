import { useId } from 'react'
import { extraSpecs, isNeededSpec, specFieldsOf, specInputName, toInput } from '../utils/specForm'
import { specLabel, specRows } from '../utils/specLabels'

// Ô nhập thông số theo loại linh kiện. Đặt trong <form>, đọc giá trị bằng FormData.
export function SpecFields({ category, oldCategory, specs, inputClass }) {
  const id = useId()
  const fields = specFieldsOf(category)
  const extras = specRows(extraSpecs(specs, category, oldCategory))

  return (
    <fieldset className="rounded-xl border border-border p-4">
      <legend className="px-1 text-sm font-semibold text-ink">Thông số kỹ thuật</legend>
      {fields.length === 0 ? (
        <p className="text-sm text-text-muted">
          {category ? 'Danh mục này chưa có mẫu thông số.' : 'Chọn danh mục để hiện các ô thông số.'}
        </p>
      ) : (
        <>
          <p className="mb-3 text-xs text-text-muted">
            Ô có dấu • dùng để kiểm tra tương thích khi khách ráp máy, nên điền đủ.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {fields.map((field) => (
              <SpecInput
                key={field.key}
                field={field}
                id={`${id}-${field.key}`}
                needed={isNeededSpec(category, field.key)}
                value={toInput(field, specs?.[field.key])}
                inputClass={inputClass}
              />
            ))}
          </div>
        </>
      )}
      {extras.length > 0 && (
        <p className="mt-3 text-xs text-text-muted">
          Giữ nguyên khi lưu: {extras.map(([label, value]) => `${label}: ${value}`).join('; ')}
        </p>
      )}
    </fieldset>
  )
}

function SpecInput({ field, id, needed, value, inputClass }) {
  const name = specInputName(field.key)
  const label = (
    <>
      {specLabel(field.key)}
      {needed && <span className="text-brand-700"> •</span>}
    </>
  )
  const labelClass = 'mb-1 block font-medium text-text-secondary'

  if (field.type === 'list') {
    const options = [...new Set([...field.options, ...value])]
    return (
      <div role="group" aria-labelledby={id} className="text-sm sm:col-span-2">
        <span id={id} className={labelClass}>{label}</span>
        <div className="flex flex-wrap gap-x-5">
          {options.map((option) => (
            <label key={option} className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-ink">
              <input
                type="checkbox"
                name={name}
                value={option}
                defaultChecked={value.includes(option)}
                className="size-4 accent-brand-600"
              />
              {option}
            </label>
          ))}
        </div>
      </div>
    )
  }

  // Giá trị cũ không phải số (ví dụ "3 khe") thì dùng ô chữ, ô số sẽ hiện trống và làm mất giá trị.
  const asNumber = field.type === 'number' && (value === '' || Number.isFinite(Number(value)))
  return (
    <div className="text-sm">
      <label htmlFor={id} className={labelClass}>{label}</label>
      {field.type === 'boolean' ? (
        <select id={id} name={name} defaultValue={value} className={inputClass}>
          <option value="">Chưa rõ</option>
          <option value="true">Có</option>
          <option value="false">Không</option>
        </select>
      ) : (
        <input
          id={id}
          name={name}
          defaultValue={value}
          className={inputClass}
          list={field.options ? `${id}-list` : undefined}
          {...(asNumber ? { type: 'number', min: 0, step: 'any' } : { type: 'text' })}
        />
      )}
      {field.options && (
        <datalist id={`${id}-list`}>
          {field.options.map((option) => <option key={option} value={option} />)}
        </datalist>
      )}
    </div>
  )
}
