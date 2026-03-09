import { useEffect, useRef } from 'react';
import styles from './ConfirmModal.module.css';

interface ConfirmModalProps {
  /** Whether the modal is open */
  open: boolean;
  /** Title shown at the top of the modal */
  title: string;
  /** Body message — describe what will be deleted / confirmed */
  message: string;
  /** Label for the confirm (destructive) button */
  confirmLabel?: string;
  /** Called when the user confirms the action */
  onConfirm: () => void;
  /** Called when the user cancels or closes the modal */
  onCancel: () => void;
  /** Whether the confirm button should appear as a danger (red) button */
  isDanger?: boolean;
}

/**
 * An accessible modal confirmation dialog built on the native `<dialog>` element.
 * Traps focus and can be dismissed with the Escape key.
 */
export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  onConfirm,
  onCancel,
  isDanger = true,
}: ConfirmModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Close on backdrop click (click outside the dialog card)
  function handleBackdropClick(e: React.MouseEvent<HTMLDialogElement>) {
    if (e.target === dialogRef.current) {
      onCancel();
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      onCancel={onCancel}
      onClick={handleBackdropClick}
      aria-labelledby="confirm-modal-title"
      aria-describedby="confirm-modal-message"
    >
      <div className={styles.card}>
        <h2 id="confirm-modal-title" className={styles.title}>{title}</h2>
        <p id="confirm-modal-message" className={styles.message}>{message}</p>
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.cancelBtn}
            onClick={onCancel}
            autoFocus
          >
            Cancel
          </button>
          <button
            type="button"
            className={isDanger ? styles.confirmDangerBtn : styles.confirmBtn}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
