export default function Toast({ toast, onAction }) {
  return (
    <div role="status" aria-live="polite">
      {toast && (
        <div className="toast">
          {toast.message}
          {toast.undo && (
            <button type="button" onClick={onAction}>
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  )
}
