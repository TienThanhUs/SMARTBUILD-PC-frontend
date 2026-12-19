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

  const load = useCallback(async () => {
    try {
      setAddresses(await addressApi.list())
      setStatus('success')
    } catch (err) {
      setError(err.message || 'Không tải được sổ địa chỉ.')
      setStatus('error')
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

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
    return (
      <div className="card animate-pulse space-y-4 p-6">
        <div className="h-6 w-40 rounded bg-surface-muted" />
        <div className="h-16 rounded bg-surface-muted" />
      </div>
    )
  }

  if (status === 'error') {
    return (
      <div className="card space-y-4 p-6">
        <FormError message={error} />
        <button
          type="button"
          className="btn-primary"
          onClick={() => {
            setStatus('loading')
            load()
          }}
        >
          Thử lại
        </button>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Sổ địa chỉ</h1>
          <p className="mt-1 text-sm text-text-muted">Địa chỉ giao hàng dùng khi đặt đơn.</p>
        </div>
        {editing !== 'new' && (
          <button type="button" className="btn-primary" onClick={() => setEditing('new')}>
            Thêm địa chỉ
          </button>
        )}
      </div>

      {editing === 'new' && (
        <section className="card p-5">
          <h2 className="mb-4 font-bold">Địa chỉ mới</h2>
          <AddressForm
            initial={{ isDefault: addresses.length === 0 }}
            onSubmit={handleCreate}
            onCancel={() => setEditing(null)}
          />
        </section>
      )}

      <FormError message={actionError} />

      {addresses.length === 0 && editing !== 'new' ? (
        <div className="card p-8 text-center text-sm text-text-muted">Bạn chưa lưu địa chỉ nào.</div>
      ) : (
        <ul className="space-y-3">
          {addresses.map((address) => (
            <li key={address.id} className="card p-5">
              {editing === address.id ? (
                <AddressForm
                  initial={address}
                  onSubmit={handleUpdate(address)}
                  onCancel={() => setEditing(null)}
                />
              ) : (
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 text-sm">
                    <p className="flex flex-wrap items-center gap-2 font-semibold text-ink">
                      {address.receiverName}
                      <span className="font-normal text-text-muted">· {address.phone}</span>
                      {address.isDefault && <span className="badge-success">Mặc định</span>}
                    </p>
                    <p className="mt-1 text-text-secondary">{formatAddress(address)}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {!address.isDefault && (
                      <button
                        type="button"
                        className="btn-ghost"
                        disabled={busyId === address.id}
                        onClick={() => handleSetDefault(address)}
                      >
                        Đặt mặc định
                      </button>
                    )}
                    <button type="button" className="btn-secondary" onClick={() => setEditing(address.id)}>
                      Sửa
                    </button>
                    <button
                      type="button"
                      className="btn-ghost text-error-text hover:bg-error-bg"
                      disabled={busyId === address.id}
                      onClick={() => setPendingDelete(address)}
                    >
                      Xóa
                    </button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Xóa địa chỉ này?"
        message={pendingDelete ? `${pendingDelete.receiverName} · ${formatAddress(pendingDelete)}` : ''}
        confirmLabel="Xóa địa chỉ"
        busy={Boolean(pendingDelete) && busyId === pendingDelete.id}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  )
}
