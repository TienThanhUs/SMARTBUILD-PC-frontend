import { useCallback, useEffect, useState } from 'react'
import { addressApi, formatAddress } from '../../api/addresses'
import { AddressForm } from '../../components/AddressForm'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { FormError } from '../../components/FormError'

export function AddressBookPage() {
  const [addresses, setAddresses] = useState([])
  const [status, setStatus] = useState('loading') // 'loading' | 'success' | 'error'
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [editing, setEditing] = useState(null) // null | 'new' | address id
  const [busyId, setBusyId] = useState(null)
  const [pendingDelete, setPendingDelete] = useState(null)

  const applyList = useCallback((list) => {
    setAddresses(list)
    setStatus('success')
  }, [])

  const applyError = useCallback((err) => {
    setError(err.message || 'Không tải được sổ địa chỉ.')
    setStatus('error')
  }, [])

  const load = useCallback(
    () => addressApi.list().then(applyList, applyError),
    [applyList, applyError],
  )

  // Lần tải đầu: bỏ qua kết quả nếu trang đã đóng trước khi API trả về.
  useEffect(() => {
    let ignore = false
    addressApi.list().then(
      (list) => !ignore && applyList(list),
      (err) => !ignore && applyError(err),
    )
    return () => {
      ignore = true
    }
  }, [applyList, applyError])

  const handleCreate = async (values) => {
    await addressApi.create(values)
    setEditing(null)
    await load()
  }

  const handleUpdate = (address) => async (values) => {
    await addressApi.update(address.id, values, address.isDefault)
    setEditing(null)
    await load()
  }

  const runAction = async (address, action, fallbackMessage) => {
    setBusyId(address.id)
    setActionError('')
    try {
      await action()
      await load()
    } catch (err) {
      setActionError(err.message || fallbackMessage)
    } finally {
      setBusyId(null)
    }
  }

  const confirmDelete = async () => {
    const address = pendingDelete
    await runAction(address, () => addressApi.remove(address.id), 'Không xóa được địa chỉ.')
    setPendingDelete(null)
  }

  const handleSetDefault = (address) =>
    runAction(address, () => addressApi.setDefault(address.id), 'Không đặt được địa chỉ mặc định.')

  if (status === 'loading') {
    return <p role="status" className="lead">Đang tải sổ địa chỉ...</p>
  }

  if (status === 'error') {
    return (
      <>
        <h1>Chưa mở được sổ địa chỉ</h1>
        <FormError message={error} className="my-5 max-w-xl" />
        <button
          type="button"
          className="btn"
          onClick={() => {
            setStatus('loading')
            load()
          }}
        >
          Thử lại
        </button>
      </>
    )
  }

  return (
    <div className="max-w-3xl">
      <div className="bar">
        <h1>Sổ địa chỉ</h1>
        {editing !== 'new' && (
          <button type="button" className="btn btn-small" onClick={() => setEditing('new')}>Thêm địa chỉ</button>
        )}
      </div>

      {editing === 'new' && (
        <section className="till mb-8">
          <h2>Địa chỉ mới</h2>
          <AddressForm
            initial={{ isDefault: addresses.length === 0 }}
            onSubmit={handleCreate}
            onCancel={() => setEditing(null)}
          />
        </section>
      )}

      <FormError message={actionError} />

      {addresses.length === 0 && editing !== 'new' ? (
        <p className="lead">Lưu địa chỉ một lần, lần sau chỉ cần chọn khi thanh toán.</p>
      ) : (
        <ul className="addresses">
          {addresses.map((address) => (
            <li key={address.id}>
              {editing === address.id ? (
                <div className="w-full py-3">
                  <AddressForm initial={address} onSubmit={handleUpdate(address)} onCancel={() => setEditing(null)} />
                </div>
              ) : (
                <>
                  <div>
                    <h2>{address.receiverName}</h2>
                    <p>{address.phone}</p>
                    <p>{formatAddress(address)}</p>
                    {address.isDefault ? (
                      <p className="good">Địa chỉ mặc định</p>
                    ) : (
                      <button
                        type="button"
                        className="link"
                        disabled={busyId === address.id}
                        onClick={() => handleSetDefault(address)}
                      >
                        Đặt làm mặc định
                      </button>
                    )}
                  </div>
                  <div className="address-side">
                    <button type="button" className="link" aria-label={`Sửa địa chỉ của ${address.receiverName}`} onClick={() => setEditing(address.id)}>Sửa</button>
                    <button
                      type="button"
                      className="link"
                      aria-label={`Xóa địa chỉ của ${address.receiverName}`}
                      disabled={busyId === address.id}
                      onClick={() => setPendingDelete(address)}
                    >
                      Xóa
                    </button>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Xóa địa chỉ này?"
        message={pendingDelete ? `${pendingDelete.receiverName}, ${formatAddress(pendingDelete)}` : ''}
        confirmLabel="Xóa địa chỉ"
        busy={Boolean(pendingDelete) && busyId === pendingDelete.id}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  )
}
