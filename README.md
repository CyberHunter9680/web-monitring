# ShieldScope AI

ShieldScope AI is a full-stack website risk intelligence system that scans one or many URLs, extracts website trust signals, combines rule-based checks with a machine learning model, and generates polished PDF and Excel reports for suspicious websites.

## Stack

- `frontend`: Next.js App Router, Tailwind CSS, Framer Motion, Recharts
- `backend`: Node.js, Express, MongoDB, Puppeteer, xlsx
- `ai-service`: FastAPI, scikit-learn, joblib
- `extension`: Chrome Extension (Manifest V3)

## Folder Structure

```text
webscaner/
|-- ai-service/
|   |-- app/
|   |   |-- main.py
|   |   |-- model_service.py
|   |   |-- schemas.py
|   |   `-- training.py
|   |-- artifacts/
|   |-- data/
|   |-- scripts/
|   |   `-- train_model.py
|   `-- requirements.txt
|-- backend/
|   |-- src/
|   |   |-- config/
|   |   |-- data/
|   |   |-- db/
|   |   |-- models/
|   |   |-- routes/
|   |   |-- services/
|   |   |   `-- scanner/
|   |   |-- utils/
|   |   |-- app.js
|   |   `-- server.js
|   `-- storage/
|-- extension/
|   |-- manifest.json
|   |-- popup.css
|   |-- popup.html
|   `-- popup.js
|-- frontend/
|   |-- app/
|   |   |-- export/
|   |   |-- results/
|   |   |-- globals.css
|   |   |-- layout.tsx
|   |   `-- page.tsx
|   |-- components/
|   |   |-- dashboard/
|   |   |-- detail/
|   |   |-- layout/
|   |   |-- providers/
|   |   |-- results/
|   |   `-- ui/
|   |-- lib/
|   `-- types/
|-- .env.example
|-- docker-compose.yml
|-- package.json
`-- README.md
```

## Core Features

- Single and batch URL scanning
- Rule-based detection plus ML prediction
- Risk ranking with `Safe`, `Suspicious`, and `High Risk`
- Real-time scan progress with Server-Sent Events
- Per-website PDF report generation
- Bulk suspicious website export in PDF and Excel
- Screenshot capture for evidence
- MongoDB-backed persistence with in-memory fallback
- Batch-based AI retraining support
- Chrome extension popup for current-tab checking
- Scheduled hourly monitoring for recent risky websites

## Setup

1. Install Node.js 20+ and Python 3.11+.
2. Copy `.env.example` values into:
   - `backend/.env`
   - `frontend/.env.local`
   - `ai-service/.env`
3. Start MongoDB locally or with `docker-compose up -d mongo`.
4. Optionally start Redis with `docker-compose up -d redis` if you want to swap the in-memory queue for BullMQ later.

## Install Dependencies

```bash
npm install
cd frontend && npm install
cd ../backend && npm install
cd ../ai-service && python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
```

## Run

### 1. Train the AI model

```bash
cd ai-service
.venv\Scripts\activate
python scripts/train_model.py
```

### 2. Start the AI service

```bash
cd ai-service
.venv\Scripts\activate
uvicorn app.main:app --reload --port 8000
```

### 3. Start the backend

```bash
cd backend
npm run dev
```

### 4. Start the frontend

```bash
cd frontend
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## API Surface

- `POST /api/scan`
- `GET /api/results`
- `GET /api/results/:id`
- `GET /api/export`
- `POST /api/predict`
- `GET /api/progress/:jobId`

## Notes

- Classification uses `Safe`, `Suspicious`, and `High Risk`.
- MongoDB is used when available, but the backend also includes an in-memory fallback for local demos.
- Puppeteer generates both summary exports and per-website reports.
- The AI service supports saved models, generated training data, and batch-based auto retraining.
