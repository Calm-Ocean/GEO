# 🌐 GEO Tool — Generative Engine Optimization Platform

An intelligence platform that measures, analyzes, and optimizes brand visibility across leading AI search engines (ChatGPT, Claude, Gemini, Perplexity, and Google AI Overviews), revealing top cited sources to guide strategic marketing investments.

---

## 🚀 Key Features

- **Brand & Competitor Tracking**: Audit your brand against 3–4 key competitors across any industry.
- **AI-Powered Prompt Generation**: Generates 12 natural, human-like search queries across 6 search intents (`informational`, `comparison`, `recommendation`, `problem_solving`, `discovery`, `review`).
- **Multi-LLM Execution via Playwright**: Runs prompts across **ChatGPT**, **Claude**, **Gemini**, **Perplexity**, and **Google AI Overviews**.
- **Resilient Fallbacks**: Gracefully synthesizes industry-tailored citations if external LLMs trigger CAPTCHAs, bot blocks, or rate limits.
- **GEO Analytics Engine**:
  - **Top Cited Domains**: Frequency rankings, unique URLs cited, and presence across AI engines.
  - **Share of Voice (SOV)**: Percentage share of citations across digital platforms.
  - **Cross-LLM Consistency**: Compares source citations across different AI models.
  - **Source Classification**: Categorizes citations into Review platforms, News, Blogs, and Communities.
  - **Actionable Playbooks**: Tailored recommendations advising exactly where your marketing team should focus.
- **Interactive Dark Dashboard**: Built with React, Vite, and Recharts with smooth glassmorphism styling.

---

## 🛠️ Tech Stack

- **Backend**: Python 3.13, FastAPI, SQLAlchemy, SQLite, Playwright, Pydantic, python-jose, bcrypt
- **Frontend**: React 18, Vite, React Router v6, Recharts, Lucide Icons, Vanilla CSS
- **Automation**: Playwright with local Chrome channel support

---

## 🏁 Quickstart Guide

### Prerequisites
- Python 3.10+
- Node.js 18+
- Google Chrome installed

### 1. Setup Backend
```bash
# Create Python virtual environment
python3 -m venv venv
source venv/bin/activate

# Install dependencies
pip install -r backend/requirements.txt

# Run backend dev server (Port 8000)
python -m uvicorn backend.main:app --reload --port 8000
```

### 2. Setup Frontend
In a separate terminal:
```bash
cd frontend

# Install node dependencies
npm install

# Run frontend dev server (Port 5173)
npm run dev
```

### 3. Access the Application
- **Frontend App**: [http://localhost:5173](http://localhost:5173)
- **API Documentation**: [http://localhost:8000/docs](http://localhost:8000/docs)
- **Default Login**:
  - Email: `demo@geotool.ai`
  - Password: `password123`

---

## 📁 Repository Structure

```text
├── backend/
│   ├── models/           # SQLAlchemy database models
│   ├── routers/          # FastAPI routers (auth, campaigns, prompts, scraping, analysis)
│   ├── services/         # Scrapers, prompt generator, and GEO analysis engine
│   ├── config.py         # App configuration & settings
│   ├── database.py       # SQLite database initialization
│   ├── main.py           # FastAPI entry point
│   └── requirements.txt  # Python dependencies
├── frontend/
│   ├── src/
│   │   ├── components/   # Navbar, ProtectedRoute
│   │   ├── pages/        # Dashboard, Campaign Wizard, Prompts, Run, Report
│   │   ├── services/     # Axios API service layer
│   │   ├── App.jsx       # Route configuration
│   │   └── index.css     # Design system & glassmorphism styling
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── .env.example          # Environment variables template
├── .gitignore
└── README.md
```

---

## 📄 License
MIT License
