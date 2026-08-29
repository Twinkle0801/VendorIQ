import { useEffect } from 'react'
import { AnimatePresence, motion } from 'motion/react'

/**
 * Generic right-side slide-over used for progressive disclosure across the
 * Analyze page (vendor detail, requirement evidence, full risk/missing
 * lists) -- one implementation of open/close/backdrop/escape behavior
 * shared by every drawer instead of four bespoke ones.
 */
export function Drawer({ open, onClose, eyebrow, title, children }) {
  useEffect(() => {
    if (!open) return
    function handleKey(e) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [open, onClose])

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50">
          <motion.div
            className="absolute inset-0 bg-ink/80 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            aria-hidden="true"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="absolute right-0 top-0 flex h-full w-full max-w-md flex-col border-l border-line bg-surface"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
              <div>
                {eyebrow && (
                  <p className="font-mono text-[11px] tracking-widest text-mist">{eyebrow}</p>
                )}
                <h2 className="mt-1 text-lg font-semibold text-paper">{title}</h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="shrink-0 font-mono text-sm text-mist transition-colors hover:text-paper"
              >
                ✕
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-6 py-6">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
