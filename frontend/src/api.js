let rawBase = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '')
if (rawBase && !rawBase.endsWith('/api')) {
  rawBase += '/api'
}
const BASE = rawBase || '/api'

export function getUserId() {
  const STORAGE_KEY = 'clauselens_user_id'
  let id = null
  try {
    id = localStorage.getItem(STORAGE_KEY)
  } catch {
    // In case localStorage is blocked or restricted
  }
  if (!id) {
    id =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `usr_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`
    try {
      localStorage.setItem(STORAGE_KEY, id)
    } catch {
      // Ignore storage write errors
    }
  }
  return id
}

async function request(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    'X-User-ID': getUserId(),
    ...(options.headers || {}),
  }

  const response = await fetch(`${BASE}${path}`, {
    ...options,
    headers,
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: response.statusText }))
    throw new Error(error.detail || `Request failed (${response.status})`)
  }

  if (response.status === 204) return null
  return response.json()
}

function toChat(session) {
  return {
    id: session.session_id,
    title: session.title || session.source_name || 'New Chat',
    created_at: session.created_at,
    updated_at: session.updated_at,
    has_policy: Boolean(session.has_policy),
    source_name: session.source_name || null,
    risk_level: session.risk_level || null,
  }
}

export const api = {
  status: () => request('/health'),

  getChats: async () => {
    const sessions = await request('/sessions')
    return sessions.map(toChat)
  },

  createChat: async (title = 'New Chat') => {
    const session = await request('/sessions', {
      method: 'POST',
      body: JSON.stringify({ title }),
    })
    return toChat(session)
  },

  renameChat: async (sessionId, title) => {
    return request(`/sessions/${encodeURIComponent(sessionId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ title }),
    })
  },

  deleteChat: (sessionId) => request(`/sessions/${encodeURIComponent(sessionId)}`, {
    method: 'DELETE',
  }),

  getMessages: async (sessionId) => {
    const history = await request(`/history/${encodeURIComponent(sessionId)}`)
    return (history.messages || []).map((message) => ({
      ...message,
      id: message.message_id,
    }))
  },

  analyzePolicy: (policyText, sessionId = null, sourceName = 'Pasted policy text') => request('/analyze', {
    method: 'POST',
    body: JSON.stringify({
      policy_text: policyText,
      ...(sessionId ? { session_id: sessionId } : {}),
      source_name: sourceName,
    }),
  }),

  analyzeUrl: (url, sessionId = null, sourceName = null) => request('/analyze/url', {
    method: 'POST',
    body: JSON.stringify({
      url,
      ...(sessionId ? { session_id: sessionId } : {}),
      source_name: sourceName || url,
    }),
  }),

  sendMessage: async (sessionId, content) => {
    const reply = await request('/chat', {
      method: 'POST',
      body: JSON.stringify({ session_id: sessionId, message: content }),
    })
    return {
      id: reply.message_id,
      role: 'assistant',
      content: reply.answer,
      latency_ms: reply.latency_ms,
      session_id: reply.session_id,
      model: reply.model,
    }
  },

  sendMessageStream: async (sessionId, content, onChunk, onComplete, onError) => {
    const response = await fetch(`${BASE}/chat/stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-User-ID': getUserId(),
      },
      body: JSON.stringify({ session_id: sessionId, message: content }),
    })

    if (!response.ok) {
      const error = await response.json().catch(() => ({ detail: response.statusText }))
      throw new Error(error.detail || `Request failed (${response.status})`)
    }

    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''

    try {
      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''

        for (const line of lines) {
          const trimmed = line.trim()
          if (!trimmed.startsWith('data:')) continue
          const dataStr = trimmed.slice(5).trim()
          if (!dataStr) continue

          try {
            const data = JSON.parse(dataStr)
            if (data.error) {
              onError(new Error(data.error))
              return
            }
            if (data.chunk) {
              onChunk(data.chunk)
            }
            if (data.done) {
              onComplete(data)
            }
          } catch (e) {
            console.error('Failed to parse SSE line', e)
          }
        }
      }
    } catch (err) {
      onError(err)
    }
  },

  submitFeedback: (sessionId, rating, comment = null) => request('/feedback', {
    method: 'POST',
    body: JSON.stringify({ session_id: sessionId, rating, comment }),
  }),
}
