import { useEffect } from 'react'

export function useKeyboardShortcuts({ onNewChat, onOpenSearch, onCloseModal }) {
  useEffect(() => {
    function handleKeyDown(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        onOpenSearch?.()
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'n') {
        e.preventDefault()
        onNewChat?.()
      } else if (e.key === 'Escape') {
        onCloseModal?.()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onNewChat, onOpenSearch, onCloseModal])
}
