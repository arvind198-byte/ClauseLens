# ClauseLens — Frontend

The web client for **ClauseLens**, built with React 19, Vite, and React Router.

---

## 🏗️ Architecture

- **Routing:** Handled with `react-router-dom`:
  - `/` or `/analyze`: Document input page (supports raw text paste or direct website URL fetching).
  - `/chat/:chatId`: Policy conversation view with streaming follow-up Q&A and export capabilities.
  - `/compare`: Side-by-side comparison between two analyzed policies.
- **State Management:** `ChatContext.jsx` manages active conversations, message histories, streaming chunks, dark/light theme persistence, and modal states.
- **Styling:** CSS Modules per component, linked to CSS custom property tokens defined in `src/index.css`.

---

## 📦 Key Components

- **`src/context/ChatContext.jsx`**: Centralized state management for session CRUD, active chats, streaming SSE dispatch, and dark mode.
- **`src/pages/SplitterPage.jsx`**: Dual-tab policy ingestion:
  - Text input (up to 80,000 characters)
  - URL input for automatic text fetching and sanitization
- **`src/pages/ChatPage.jsx`**: Chat experience with streaming assistant responses, suggested follow-ups, and export menu.
- **`src/pages/ComparePage.jsx`**: Side-by-side comparison of two saved policy analyses.
- **`src/components/MessageBubble.jsx`**: Markdown parser (`react-markdown` + `remark-gfm`) with one-click markdown copy and feedback rating buttons.
- **`src/components/ExportMenu.jsx`**: Export current conversation to Markdown (`.md`), Plain Text (`.txt`), or Print/PDF.
- **`src/components/SearchModal.jsx`**: Fuzzy title and document search accessible via `Ctrl+K`.
- **`src/components/FeedbackModal.jsx`**: Star rating and qualitative feedback submission connected to `/api/feedback`.
- **`src/components/Sidebar.jsx`**: Conversation list with inline renaming (double click / ✎), risk assessment status dots, theme toggle, and search trigger.

---

## ⌨️ Keyboard Shortcuts

- `Ctrl + K` / `Cmd + K`: Open search modal
- `Ctrl + N` / `Cmd + N`: Create new chat
- `Escape`: Close modals / mobile drawer
- `Enter` / `Shift + Enter`: Send message / new line

---

## 💻 Development Commands

```bash
# Install dependencies
npm install

# Start Vite development server with proxy to backend (port 8000)
npm run dev

# Run Oxlint
npm run lint

# Build production bundle
npm run build

# Preview production build locally
npm run preview
```

---

## ⚙️ Proxy Configuration

Vite proxies `/api` calls directly to the local FastAPI backend at `http://127.0.0.1:8000`:

```javascript
// vite.config.js
export default defineConfig({
  plugins: [react()],
  server: {
    host: "127.0.0.1",
    port: 5173,
    proxy: {
      "/api": {
        target: "http://127.0.0.1:8000",
        changeOrigin: true,
      },
    },
  },
});
```
