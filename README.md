# 🚲 CampusCycle: Smart Bicycle Demand Intelligence

A bicycle-sharing analytics app that shows how time, weather, holidays and season affect rental demand, and estimates hourly rentals.

## Live Links
- Dashboard: https://campuscycle-frontend.onrender.com
- Backend: https://campuscycle-backend-o5p5.onrender.com
- GitHub Repository: https://github.com/chhadi3121-dev/CampusCycle-Smart-Bicycle-Demand-Intelligence.git
- LinkedIn post: https://lnkd.in/p/dtV-HznV

## Features
- KPIs: total rentals, average per hour and day, peak hour, date coverage
- Filters: date, season, weather, working day
- Hourly and monthly trends, working/non-working day and weather-impact charts
- Hour-by-day demand heatmap and records table
- Rental prediction for a chosen date, time and weather
- Scenario simulator (model estimates, not a live forecast)
- Mobility assistant that returns relevant passages with their sources

## Tech Stack
| Layer | Tools |
|---|---|
| Data and EDA | Python, Pandas, NumPy, Matplotlib, Seaborn |
| Machine learning | Scikit-learn (Linear Regression) |
| RAG | LangChain, FAISS, FastEmbed |
| Backend | FastAPI |
| Frontend | React, Recharts |
| Deployment | Docker, Render |

## Architecture
```mermaid
flowchart LR
    A[React dashboard] --> B[FastAPI]
    B --> C[Bike sharing data]
    B --> D[Linear Regression model]
    B --> E[FAISS document index]
```

## Dataset
[Bike Sharing Demand (Kaggle)](https://www.kaggle.com/competitions/bike-sharing-demand/data): hourly records with date and time, season, holiday, working day, weather, temperature, humidity, wind speed and rental counts.

## Data Cleaning and EDA
10,886 hourly records. The analysis is in `notebook/analysis.ipynb`.

**Cleaning:** removed duplicate timestamps, filled zero humidity readings from neighbouring hours, and, in the notebook, merged weather category 4 into 3.

**Key findings:**
- Working days peak at 8:00 and 17:00; other days peak around midday.
- Average rentals fall from 205 in clear weather to 119 in rain or snow.
- Demand rises with temperature and falls with humidity; wind speed has little effect.
- Jan–Mar averages 116 rentals per hour, compared with 234 in Jul–Sep.
- Every month in 2012 is higher than the same month in 2011.

## Machine Learning
- **Features:** hour combined with working day, month, year, weather, temperature, humidity, wind speed and holiday
- **Split:** chronological, first 80% for training and last 20% for testing

| Model | MAE | RMSE | R² |
|---|---|---|---|
| Simple | 141.2 | 183.3 | 0.29 |
| Improved | 73.5 | 97.9 | 0.80 |

**Limitations:** the model predicts too low at 8:00 and 16:00–18:00 and too high from midnight to 6:00. Its predictions stop near 600, while actual rentals reach almost 1,000.

## RAG Assistant
- **Documents:** `dataset.md`, `Report1.pdf`
- **Pipeline:** load → chunk → embed → FAISS → return matching passages with sources

## Setup
### Prerequisites
- Python 3.12
- Node.js 20.19+ or 22.12+
- Docker (optional)
- `train.csv` from Kaggle, saved as `data/train.csv`

### Backend
```bash
cd Backend
python -m venv .venv
.venv\Scripts\activate        # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload
```

### Frontend
```bash
cd Frontend
npm install
npm run dev
```

### Docker (backend)
From the project root:
```bash
docker build -t campuscycle-backend ./Backend
docker run -p 8000:8000 -v "${PWD}/data:/app/data" -e DATA_PATH=/app/data/train.csv campuscycle-backend
```

### Environment Variables
| Variable | Used by | Default |
|---|---|---|
| `DATA_PATH` | Backend | `data/train.csv` |
| `FRONTEND_URL` | Backend (CORS) | `http://localhost:5173` |
| `VITE_API_URL` | Frontend | `http://localhost:8000` |

## API Endpoints
| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Health check |
| GET | `/api/dashboard` | KPIs, charts and records |
| GET | `/api/predict` | Rental estimate |
| GET | `/api/ask` | Passages with sources |

## Screenshots
![Dashboard](docs/Dashboard.png)

![Heatmap](docs/Heatmap.png)

![Simulator](docs/Simulator.png)

![Assistant](docs/Assistant.png)

## Team
| Name | GitHub | Contributions |
|---|---|---|
| Malika Tariq | https://github.com/Malika-Tariq | RAG assistant and data cleaning |
| Abdul Hadi | https://github.com/chhadi3121-dev | Backend and frontend |
