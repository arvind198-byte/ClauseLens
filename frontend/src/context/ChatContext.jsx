import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api } from '../api.js'

const ChatContext = createContext(null)

export function useChatContext() {
  const ctx = useContext(ChatContext)
  if (!ctx) throw new Error('useChatContext must be used inside ChatProvider')
  return ctx
}

export function ChatProvider({ children }) {
  const [chats, setChats] = useState([])
  const [activeChatId, setActiveChatId] = useState(null)
  const [messages, setMessages] = useState([])
  const [loadingChats, setLoadingChats] = useState(true)
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [sending, setSending] = useState(false)
  const [creatingChat, setCreatingChat] = useState(false)
  const [chatError, setChatError] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [searchModalOpen, setSearchModalOpen] = useState(false)
  const [theme, setTheme] = useState(() => localStorage.getItem('clauselens_theme') || 'light')

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    localStorage.setItem('clauselens_theme', theme)
  }, [theme])

  const toggleTheme = useCallback(() => {
    setTheme((t) => (t === 'light' ? 'dark' : 'light'))
  }, [])

  const activeChat = useMemo(
    () => chats.find((c) => String(c.id) === String(activeChatId)),
    [chats, activeChatId],
  )

  /* ---- Load sidebar list ---- */
  const loadChats = useCallback(async (preferredId = null) => {
    setLoadingChats(true)
    try {
      const list = await api.getChats()
      setChats(list)
      if (preferredId) {
        const found = list.find((c) => String(c.id) === String(preferredId))
        if (found) setActiveChatId(found.id)
      }
      return list
    } catch (err) {
      setChatError(err.message || 'Could not load chats.')
      return []
    } finally {
      setLoadingChats(false)
    }
  }, [])

  /* ---- Open a conversation ---- */
  const openChat = useCallback(async (chatId) => {
    if (chatId == null) return
    setActiveChatId(chatId)
    setChatError('')
    setLoadingMessages(true)
    try {
      const result = await api.getMessages(chatId)
      setMessages(Array.isArray(result) ? result : result.messages || [])
    } catch (err) {
      setMessages([])
      setChatError(err.message || 'Could not load this conversation.')
    } finally {
      setLoadingMessages(false)
    }
  }, [])

  /* ---- New chat ---- */
  const createChat = useCallback(async (title = 'New Chat') => {
    if (creatingChat) return null
    setCreatingChat(true)
    setChatError('')
    try {
      const created = await api.createChat(title)
      setChats((prev) => [created, ...prev.filter((c) => String(c.id) !== String(created.id))])
      setActiveChatId(created.id)
      setMessages([])
      return created
    } catch (err) {
      setChatError(err.message || 'Could not create a new chat.')
      return null
    } finally {
      setCreatingChat(false)
    }
  }, [creatingChat])

  /* ---- Rename chat ---- */
  const renameChat = useCallback(async (chatId, newTitle) => {
    const trimmed = newTitle.trim()
    if (!trimmed) return
    try {
      await api.renameChat(chatId, trimmed)
      setChats((prev) =>
        prev.map((c) => (String(c.id) === String(chatId) ? { ...c, title: trimmed } : c))
      )
    } catch (err) {
      setChatError(err.message || 'Could not rename conversation.')
    }
  }, [])

  /* ---- Delete chat ---- */
  const deleteChat = useCallback(async (chatId) => {
    const confirmed = window.confirm('Delete this conversation? This cannot be undone.')
    if (!confirmed) return
    setChatError('')
    try {
      await api.deleteChat(chatId)
      const remaining = chats.filter((c) => String(c.id) !== String(chatId))
      setChats(remaining)
      if (String(activeChatId) === String(chatId)) {
        setActiveChatId(null)
        setMessages([])
      }
    } catch (err) {
      setChatError(err.message || 'Could not delete conversation.')
    }
  }, [chats, activeChatId])

  /* ---- Send message (Streaming support) ---- */
  const sendMessage = useCallback(async (content, useStream = true) => {
    if (!content.trim() || sending) return
    if (!activeChatId || !activeChat?.has_policy) {
      setChatError('Analyze a policy before asking follow-up questions.')
      return
    }
    setChatError('')
    setSending(true)
    const chatId = activeChatId
    const userMsgId = `user-${Date.now()}`
    const assistantMsgId = `assistant-${Date.now()}`

    setMessages((prev) => [
      ...prev,
      { id: userMsgId, role: 'user', content, created_at: new Date().toISOString() },
    ])

    if (!useStream) {
      try {
        const reply = await api.sendMessage(chatId, content)
        setMessages((prev) => [...prev, { ...reply, role: 'assistant' }])
        await loadChats(chatId)
      } catch (err) {
        setChatError(err.message || 'Message could not be sent.')
      } finally {
        setSending(false)
      }
      return
    }

    // Streaming mode
    let accumulated = ''
    setMessages((prev) => [
      ...prev,
      { id: assistantMsgId, role: 'assistant', content: '', created_at: new Date().toISOString() },
    ])

    try {
      await api.sendMessageStream(
        chatId,
        content,
        (chunk) => {
          accumulated += chunk
          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === assistantMsgId ? { ...msg, content: accumulated } : msg
            )
          )
        },
        async (meta) => {
          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === assistantMsgId
                ? {
                    ...msg,
                    id: meta.message_id || assistantMsgId,
                    latency_ms: meta.latency_ms,
                    model: meta.model,
                  }
                : msg
            )
          )
          setSending(false)
          await loadChats(chatId)
        },
        (error) => {
          setChatError(error.message || 'Stream connection error.')
          setSending(false)
        }
      )
    } catch (err) {
      setChatError(err.message || 'Failed to send streaming request.')
      setSending(false)
    }
  }, [sending, activeChatId, activeChat, loadChats])

  /* ---- Analyze policy (Text) ---- */
  const analyzePolicy = useCallback(async (text, sessionId = null, sourceName = 'Pasted policy text') => {
    setChatError('')
    try {
      const result = await api.analyzePolicy(text.trim(), sessionId, sourceName)
      const sid = result.session_id
      const [updatedChats, history] = await Promise.all([
        api.getChats(),
        api.getMessages(sid),
      ])
      setChats(updatedChats)
      setActiveChatId(sid)
      setMessages(history)
      return sid
    } catch (err) {
      throw err
    }
  }, [])

  /* ---- Analyze URL ---- */
  const analyzeUrl = useCallback(async (url, sessionId = null) => {
    setChatError('')
    try {
      const result = await api.analyzeUrl(url.trim(), sessionId)
      const sid = result.session_id
      const [updatedChats, history] = await Promise.all([
        api.getChats(),
        api.getMessages(sid),
      ])
      setChats(updatedChats)
      setActiveChatId(sid)
      setMessages(history)
      return sid
    } catch (err) {
      throw err
    }
  }, [])

  /* ---- Init ---- */
  useEffect(() => {
    let cancelled = false
    async function init() {
      setLoadingChats(true)
      try {
        const result = await api.getChats()
        if (!cancelled) setChats(Array.isArray(result) ? result : [])
      } catch (err) {
        if (!cancelled) setChatError(err.message || 'Could not load chats.')
      } finally {
        if (!cancelled) setLoadingChats(false)
      }
    }
    init()
    return () => { cancelled = true }
  }, [])

  const value = {
    chats, activeChatId, activeChat, messages, loadingChats,
    loadingMessages, sending, creatingChat, chatError,
    sidebarOpen, setSidebarOpen,
    searchModalOpen, setSearchModalOpen,
    theme, toggleTheme,
    setActiveChatId, setChatError,
    loadChats, openChat, createChat, renameChat, deleteChat, sendMessage,
    analyzePolicy, analyzeUrl,
  }

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>
}
