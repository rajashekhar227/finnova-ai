<div align="center">

  # 💎 FinNova AI

  ### AI-Powered Personal Finance & Wealth Intelligence Platform

  [![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
  [![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
  [![TailwindCSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
  [![Node.js](https://img.shields.io/badge/Node.js-20+-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
  [![Express.js](https://img.shields.io/badge/Express.js-5-000000?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/)
  [![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?style=for-the-badge&logo=mongodb&logoColor=white)](https://www.mongodb.com/)
  [![Python](https://img.shields.io/badge/Python-3.12-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
  [![FastAPI](https://img.shields.io/badge/FastAPI-0.110+-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
  [![Scikit-Learn](https://img.shields.io/badge/scikit--learn-ML-F7931E?style=for-the-badge&logo=scikit-learn&logoColor=white)](https://scikit-learn.org/)
  [![Google Gemini](https://img.shields.io/badge/Google_Gemini-AI_Copilot-8E44AD?style=for-the-badge&logo=googlegemini&logoColor=white)](https://deepmind.google/technologies/gemini/)

  <p align="center">
    🌐 <b>Live Web Application</b>: <a href="https://finnova-ai-murex.vercel.app/"><b>https://finnova-ai-murex.vercel.app/</b></a>
  </p>

  <p align="center">
    <b>FinNova AI</b> is a full-stack personal finance app. It auto-categorizes transactions, flags unusual spending, forecasts next month's expenses, scores financial health with an explainable breakdown, and offers a Gemini-powered assistant grounded in a financial knowledge base.
  </p>

  <p align="center">
    <a href="#-key-features">Key Features</a> •
    <a href="#-system-architecture">Architecture</a> •
    <a href="#-tech-stack">Tech Stack</a> •
    <a href="#-getting-started">Getting Started</a> •
    <a href="#-environment-variables">Environment Variables</a> •
    <a href="#-api-documentation">API Routes</a> •
    <a href="#-deployment">Deployment</a>
  </p>

</div>

---

## 🌟 Key Features

### 🤖 1. Gemini Financial Assistant
* **Conversational advisor** for budgeting, saving, and debt questions, served by `POST /api/ai/chat`.
* **Context-aware insights** from the user's transactions via `GET /api/ai/insights`.
* Works without a key: if `GEMINI_API_KEY` is missing, the backend starts and AI chat features fall back gracefully.

### 🧠 2. Transaction Auto-Categorization
* **TF-IDF (unigrams + bigrams) + Multinomial Naive Bayes** trained on merchant descriptions, including Indian and global payment patterns (Zomato, Swiggy, Uber, Amazon, Netflix, rent, bills, and more).
* Assigns a category when a transaction is created, served by `POST /api/ai/classify`.

### 🚨 3. Anomaly Detection
* **Isolation Forest** (`scikit-learn`, contamination 0.05) flags unusually high or irregular expenses, served by `GET /api/ai/anomalies`.

### 📈 4. Expense Forecasting
* **Linear Regression** on historical monthly totals predicts next month's spending, served by `GET /api/ai/forecast`.

### 🩺 5. Explainable Financial Health Score
* A health score built from savings rate, budget adherence, and spending patterns.
* `HealthScoreXAI` shows the factors behind the score so users can see what drives it, via `GET /api/health/health-score`.

### 💡 6. Smart Recommendations
* Rule-based suggestions derived from the user's budgets, goals, and spending, via `GET /api/recommendations`.

### 📚 7. Financial Knowledge Base (RAG)
* Retrieval over financial literacy documents using TF-IDF and cosine similarity, used to ground assistant answers.
* *Note: the knowledge base markdown files were removed from the repository in the latest commit. Restore them before relying on RAG answers.*

### 📊 8. Dashboards, Budgets, Goals & Reports
* **Dashboard** with monthly trends and category breakdowns (Recharts).
* **Budgets** per category, **savings goals** with progress tracking, and **monthly reports**.
* **Calculators** page for common financial calculations (EMI and similar).

---

## 🏗️ System Architecture

```mermaid
flowchart TB
    subgraph Client ["Client Layer"]
        UI["React 19 + Vite SPA (Tailwind CSS v4)"]
    end

    subgraph Backend ["Node.js Express API Gateway (Port 5000)"]
        Auth["JWT Auth + Middleware"]
        Routes["REST Routes & Controllers"]
        Services["Services: anomaly, classifier, health, recommendations, reports"]
        DB[("MongoDB Atlas")]
    end

    subgraph AIService ["Python FastAPI ML Service (Port 8000)"]
        ML_Cat["TF-IDF + Naive Bayes classifier"]
        ML_Anom["Isolation Forest anomaly detector"]
        ML_Fore["Linear Regression forecaster"]
        ML_Analyze["Spending analysis (pandas)"]
        ML_Sub["Subscription detection"]
    end

    subgraph External ["External Services"]
        Gemini["Google Gemini API"]
    end

    UI <-->|HTTP REST| Routes
    Routes <--> Services
    Routes <--> DB
    Services <-->|Proxy analytics & ML| AIService
    Routes <-->|Chat & insights| Gemini
```

---

## 🛠️ Tech Stack

| Domain | Technology | Description |
| :--- | :--- | :--- |
| **Frontend** | `React 19`, `Vite`, `Tailwind CSS v4` | Single-page app with fast HMR |
| **Routing & Icons** | `React Router`, `Lucide React` | Client-side routing and icons |
| **Charts** | `Recharts` | Trend, pie, and category charts |
| **Backend API** | `Node.js`, `Express 5` | Auth, CRUD, and service orchestration |
| **Database** | `MongoDB Atlas`, `Mongoose` | Users, transactions, budgets, goals |
| **ML Service** | `Python`, `FastAPI`, `Uvicorn` | Classification, anomalies, forecasting |
| **Data / ML** | `pandas`, `NumPy`, `scikit-learn` | TF-IDF, Naive Bayes, Isolation Forest, Linear Regression |
| **Generative AI** | `Google Gemini API` (`@google/generative-ai`) | Assistant chat and insights |
| **Auth** | `JSON Web Tokens`, `bcryptjs` | Password hashing and token-based auth |
| **Deployment** | `Vercel` (frontend), `Render` / `Railway` (backend + ML) | Cloud hosting |

---

## 📁 Repository Structure

```text
finnova-ai/
├── frontend/                       # React + Vite app
│   ├── src/
│   │   ├── api/                    # Axios config
│   │   ├── components/             # Navbar, Footer, HealthScoreXAI, SmartRecommendations
│   │   ├── context/                # AppDataContext (shared app state)
│   │   ├── pages/                  # Home, Login, Register, Dashboard, Transactions,
│   │   │                           # Budget, Goals, Reports, Assistant, Calculators
│   │   ├── App.jsx                 # Router
│   │   └── main.jsx                # Entrypoint
│   ├── vercel.json                 # SPA rewrite rules
│   └── package.json
│
├── backend/                        # Node.js + Express API gateway
│   ├── benchmarks/                 # Paper evaluation scripts and results
│   ├── src/
│   │   ├── config/db.js            # MongoDB connection
│   │   ├── controllers/            # Route handlers
│   │   ├── middleware/             # JWT auth, validation
│   │   ├── models/                 # User, Transaction, Goal, Budget
│   │   ├── routes/                 # Express routers
│   │   ├── services/               # aiService, anomalyService, classifierService,
│   │   │                           # geminiService, healthService, reportService, ...
│   │   └── server.js               # App entrypoint
│   ├── .env.example
│   └── package.json
│
├── ai-service/                     # Python FastAPI ML service
│   ├── app.py                      # Main FastAPI app (ML endpoints)
│   ├── app/                        # Alternate package layout
│   ├── test_integration.py         # Endpoint integration tests
│   └── requirements.txt
│
├── start.bat                       # Windows launcher (backend + frontend)
└── RESEARCH_PAPER.docx             # Research paper draft
```

---

## 🚀 Getting Started

### Prerequisites
* **Node.js** 20+ and `npm`
* **Python** 3.12 (3.11+ should work) and `pip`
* **MongoDB Atlas** URI (or a local MongoDB)
* **Google Gemini API key** (optional, from [Google AI Studio](https://aistudio.google.com/))

---

### 1. Clone the Repository

```bash
git clone https://github.com/rajashekhar227/finnova-ai.git
cd finnova-ai
```

---

### 2. Configure Environment Variables

Create `backend/.env` (copy from `backend/.env.example`):

```env
PORT=5000
MONGODB_URI=mongodb+srv://<username>:<password>@cluster.mongodb.net/finnova?retryWrites=true&w=majority
JWT_SECRET=your_super_secret_jwt_key
AI_SERVICE_URL=http://localhost:8000
GEMINI_API_KEY=your_google_gemini_api_key
```

---

### 3. Install Dependencies & Run Services

Run each service in its own terminal.

#### Step 3A: Python ML Service

```bash
cd ai-service

# Create and activate a virtual environment
python -m venv venv

# Windows:
.\venv\Scripts\activate
# macOS/Linux:
# source venv/bin/activate

pip install -r requirements.txt
uvicorn app:app --host 0.0.0.0 --port 8000 --reload
```
*Runs on `http://localhost:8000` (interactive docs at `/docs`).*

#### Step 3B: Node.js Backend

```bash
cd backend
npm install
npm run dev     # or: npm start
```
*Runs on `http://localhost:5000`.*

#### Step 3C: React Frontend

```bash
cd frontend
npm install
npm run dev
```
*Runs on `http://localhost:5173`.*

#### Windows shortcut

`start.bat` opens the backend and frontend in separate windows and launches the browser. Start the ML service separately.

---

## 🌐 API Documentation

### Backend Gateway (`http://localhost:5000/api`)

Most routes require a JWT in the `Authorization: Bearer <token>` header.

| Method | Endpoint | Description | Access |
| :--- | :--- | :--- | :--- |
| `POST` | `/auth/register` | Register a new user | Public |
| `POST` | `/auth/login` | Log in and return a JWT | Public |
| `GET` | `/auth/me` | Current user profile | Private |
| `GET` | `/transactions` | List transactions | Private |
| `GET` | `/transactions/:id` | Get one transaction | Private |
| `POST` | `/transactions` | Create transaction (auto-categorized) | Private |
| `PUT` | `/transactions/:id` | Update transaction | Private |
| `DELETE` | `/transactions/:id` | Delete transaction | Private |
| `GET` | `/budgets` | List budgets and usage | Private |
| `POST` | `/budgets` | Set a category budget | Private |
| `DELETE` | `/budgets/:id` | Delete a budget | Private |
| `GET` | `/goals` | List savings goals | Private |
| `POST` | `/goals` | Create a goal | Private |
| `PUT` | `/goals/:id` | Update a goal | Private |
| `DELETE` | `/goals/:id` | Delete a goal | Private |
| `GET` | `/dashboard` | Dashboard analytics | Private |
| `GET` | `/health/health-score` | Explainable financial health score | Private |
| `GET` | `/recommendations` | Smart recommendations | Private |
| `GET` | `/reports/monthly` | Monthly report | Private |
| `POST` | `/ai/chat` | Ask the Gemini assistant | Private |
| `GET` | `/ai/insights` | AI-generated insights | Private |
| `GET` | `/ai/anomalies` | Anomaly detection results | Private |
| `GET` | `/ai/forecast` | Next-month expense forecast | Private |
| `POST` | `/ai/classify` | Classify a transaction description | Private |
| `GET` | `/ai/test` | Check connection to the ML service | Private |

---

### Python ML Service (`http://localhost:8000`)

| Method | Endpoint | Model / Algorithm | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | Root | Service status |
| `GET` | `/health` | Health check | Liveness |
| `POST` | `/classify` | TF-IDF + Multinomial Naive Bayes | Category from description |
| `POST` | `/analyze` | pandas aggregation | MoM trend, daily average, essential ratio |
| `POST` | `/anomalies` | Isolation Forest | Unusual transaction detection |
| `POST` | `/forecast` | Linear Regression | Next-month expense forecast |
| `POST` | `/subscriptions` | Pattern matching | Recurring payment detection |

---

## 🧪 Benchmarks & Testing

* `backend/benchmarks/evaluate_paper_metrics.js` runs the evaluation for the accompanying paper. Results are in `backend/benchmarks/PAPER_RESULTS.md`.
* `ai-service/test_integration.py` tests the ML endpoints. Run it with the ML service running.

---

## 📦 Deployment

### Frontend (Vercel)
1. Connect the repository to Vercel.
2. Set the root directory to `frontend`.
3. Build command: `npm run build`; output directory: `dist`.
4. `frontend/vercel.json` handles single-page-app routing.

### Backend & ML Service (Render / Railway)
1. **ML service:** build with `pip install -r requirements.txt`; start with `uvicorn app:app --host 0.0.0.0 --port $PORT`.
2. **Backend:** set `MONGODB_URI`, `JWT_SECRET`, `GEMINI_API_KEY`, and `AI_SERVICE_URL` (the deployed ML service URL); start with `npm start`.

---

## 🤝 Contributing

1. Fork the project.
2. Create a feature branch (`git checkout -b feature/your-feature`).
3. Commit your changes.
4. Push the branch and open a pull request.

---

## 👤 Author

**Raja Shekhar Reddy Guda** — repository: [rajashekhar227/finnova-ai](https://github.com/rajashekhar227/finnova-ai)

Original project by **Koru Karthik Ram** — [KoruKarthikRam/finnova-ai](https://github.com/KoruKarthikRam/finnova-ai)

---

<div align="center">
  <sub>Built with ❤️ by <b>FinNova Team</b></sub>
</div>
