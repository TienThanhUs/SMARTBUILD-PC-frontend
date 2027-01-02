import { createPortal } from 'react-dom'
import { formatDong } from '../utils/pcBuild'

// Tờ giấy A4 chỉ hiện khi in (xem .print-sheet trong src/styles/print.css).
// rows: [{ name, note, quantity, price, total }], sums: [[nhãn, số tiền]], dòng cuối là tổng.
export function PrintSheet({ title, code, date, info = [], rows, sums, foot }) {
  return createPortal(
    <div className="print-sheet" aria-hidden="true">
      <header>
        <b>SmartBuild PC</b>
        <div>
          <h1>{title}</h1>
          <p>{[code, date].filter(Boolean).join(', ')}</p>
        </div>
      </header>
      {info.length > 0 && (
        <dl>
          {info.filter(([, value]) => value).map(([label, value]) => (
            <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
          ))}
        </dl>
      )}
      <table>
        <thead>
          <tr><th>STT</th><th>Sản phẩm</th><th>SL</th><th>Đơn giá</th><th>Thành tiền</th></tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index}>
              <td>{index + 1}</td>
              <td>{row.name}{row.note && <small>{row.note}</small>}</td>
              <td>{row.quantity}</td>
              <td>{formatDong(row.price)}</td>
              <td>{formatDong(row.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="print-sums">
        {sums.map(([label, amount]) => <p key={label}><span>{label}</span><span>{amount < 0 ? `−${formatDong(-amount)}` : formatDong(amount)}</span></p>)}
      </div>
      {foot && <footer>{foot}</footer>}
    </div>,
    document.body,
  )
}
