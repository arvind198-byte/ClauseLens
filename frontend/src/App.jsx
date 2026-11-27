import { Routes, Route, Navigate, useNavigate } from 'react-router-dom'
import { ChatProvider, useChatContext } from './context/ChatContext.jsx'
import Sidebar from './components/Sidebar.jsx'
import SearchModal from './components/SearchModal.jsx'
import SplitterPage from './pages/SplitterPage.jsx'
import ChatPage from './pages/ChatPage.jsx'
import ComparePage from './pages/ComparePage.jsx'
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts.js'
import styles from './App.module.css'

export default function App() {
  return (
    <ChatProvider>
      <Shell />
    </ChatProvider>
  )
}

function Shell() {
  const navigate = useNavigate()
  const {
    sidebarOpen, setSidebarOpen,
    searchModalOpen, setSearchModalOpen,
    createChat,
  } = useChatContext()

  useKeyboardShortcuts({
    onNewChat: async () => {
      const created = await createChat()
      if (created) navigate(`/chat/${created.id}`)
    },
    onOpenSearch: () => setSearchModalOpen(true),
    onCloseModal: () => {
      setSearchModalOpen(false)
      setSidebarOpen(false)
    },
  })

  return (
    <div className={styles.layout}>
      <Sidebar />

      <main className={styles.main}>
        {/* Mobile hamburger */}
        <button
          type="button"
          className={styles.mobileMenuBtn}
          onClick={() => setSidebarOpen(!sidebarOpen)}
          aria-label="Toggle sidebar"
        >
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <line x1="3" y1="5" x2="17" y2="5" />
            <line x1="3" y1="10" x2="17" y2="10" />
            <line x1="3" y1="15" x2="17" y2="15" />
          </svg>
        </button>

        <Routes>
          <Route path="/" element={<SplitterPage />} />
          <Route path="/analyze" element={<SplitterPage />} />
          <Route path="/chat/:chatId" element={<ChatPage />} />
          <Route path="/compare" element={<ComparePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      {searchModalOpen && (
        <SearchModal onClose={() => setSearchModalOpen(false)} />
      )}
    </div>
  )
}
