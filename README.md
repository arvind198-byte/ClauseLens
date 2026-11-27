# ClauseLens 🔍⚖️

> **Policy clarity, without the legalese.**
> An AI-powered legal document assistant that analyzes Terms of Service, Privacy Policies, and EULAs using Google Gemini.

ClauseLens translates dense, complex legal agreements into structured, plain-language summaries with risk assessment ratings, clause breakdowns, and follow-up conversational Q&A.

---

## ✨ Features

- **Automated Policy Analysis:** Paste raw policy text (up to 80,000 characters) or enter a live public web URL.
- **Risk Assessment & Scoring:** Classifies policies into **Low**, **Moderate**, or **High** risk levels with visual indicators.
- **Streaming AI Follow-ups:** Interactive chat with real-time token streaming powered by Google Gemini.
- **Side-by-Side Policy Comparison:** Compare two analyzed policies side-by-side to inspect changes or differences across providers.
- **Export & Sharing:** Export policy analyses to Markdown (`.md`), plain text (`.txt`), or print to clean PDF.
- **Conversation Search:** Quick modal search (`Ctrl+K` / `Cmd+K`) across previous conversations and documents.
- **Customizable Organization:** Inline double-click renaming of conversation sessions.
- **Feedback System:** Built-in 5-star rating and qualitative feedback submission for analyses.
- **Full Theme Support:** Light and Dark modes with persistent user preferences.
- **Mobile Responsive & PWA Ready:** Slide-out drawer navigation on mobile and standard PWA installation support.

---

## 🛠️ Tech Stack

### Backend
- **Framework:** [FastAPI](https://fastapi.tiangolo.com/) (Python 3.10+)
- **LLM Engine:** [Google Gemini API](https://ai.google.dev/) (`gemini-2.5-flash` via `google-genai` SDK)
- **Database:** SQLite (`clauselens.db`) with foreign keys & cascading deletions
- **Streaming:** Server-Sent Events (SSE) via `StreamingResponse`

### Frontend
- **Framework:** [React 19](https://react.dev/) + [Vite](https://vitejs.dev/)
- **Routing:** [React Router v7](https://reactrouter.com/)
- **Markdown & Syntax:** `react-markdown` + `remark-gfm`
- **Styling:** CSS Modules with CSS custom properties for theming

---

## 🚀 Quick Start

### Prerequisites
- Python 3.10 or later
- Node.js 18 or later
- Google Gemini API key ([Get one here](https://aistudio.google.com/))

### 1. Clone & Configure Environment

Create a `.env` file in the project root:
```env
GEMINI_API_KEY=your_actual_gemini_api_key_here
GEMINI_MODEL=gemini-2.5-flash
```

### 2. Backend Setup

```bash
# Create and activate a virtual environment
python -m venv .venv

# Windows:
.venv\Scripts\activate

# macOS / Linux:
source .venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Start the FastAPI server
uvicorn backend.app.main:app --reload --host 127.0.0.1 --port 8000
```
API docs available at: `http://127.0.0.1:8000/docs`

### 3. Frontend Setup

In a separate terminal:
```bash
cd frontend

# Install packages
npm install

# Start Vite dev server
npm run dev
```
Open your browser at: **`http://127.0.0.1:5173`**

---

## 📁 Project Structure

```
ClauseLens/
├── .env                         # API keys & configuration
├── requirements.txt             # Python backend dependencies
├── clauselens.db                # SQLite database (auto-generated)
│
├── backend/
│   └── app/
│       ├── main.py              # FastAPI application, streaming & endpoints
│       ├── database.py          # SQLite connection and session management
│       ├── prompts.py           # Gemini system prompts and analysis builders
│       └── knowledge_base.md    # Domain legal knowledge base for Gemini
│
└── frontend/
    ├── public/
    │   ├── manifest.json        # PWA manifest
    │   └── favicon.svg          # Application icon
    ├── src/
    │   ├── api.js               # API service layer & SSE stream reader
    │   ├── context/
    │   │   └── ChatContext.jsx  # Global state provider
    │   ├── hooks/
    │   │   └── useKeyboardShortcuts.js  # Global shortcut bindings
    │   ├── components/
    │   │   ├── Sidebar.jsx      # Navigation, search trigger, theme toggle
    │   │   ├── MessageBubble.jsx# Markdown renderer, copy & feedback trigger
    │   │   ├── ExportMenu.jsx   # Markdown, Text, and PDF exporter
    │   │   ├── SearchModal.jsx  # Search overlay
    │   │   └── FeedbackModal.jsx# 5-star rating dialog
    │   ├── pages/
    │   │   ├── SplitterPage.jsx # Text & URL policy analysis
    │   │   ├── ChatPage.jsx     # Streaming conversation & Q&A
    │   │   └── ComparePage.jsx  # Side-by-side policy comparator
    │   ├── App.jsx              # Main shell and route definitions
    │   ├── index.css            # Design tokens & print stylesheet
    │   └── main.jsx             # React root with BrowserRouter
    ├── package.json
    └── vite.config.js           # Vite dev proxy configuration
```

---

## ⌨️ Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl + K` / `Cmd + K` | Open conversation search modal |
| `Ctrl + N` / `Cmd + N` | Start a new conversation |
| `Escape` | Close search modal / mobile drawer |
| `Enter` | Send chat message |
| `Shift + Enter` | Insert newline in message input |

---

## ⚖️ Disclaimer

ClauseLens provides informational summaries and risk highlights, not legal advice. Always verify terms and critical details against the original agreement.
