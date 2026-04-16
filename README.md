# ElderCare AI — Intelligent Companion Platform
### Course Project: Human-Centered AI | v3.0

A full-stack Python + Flask application demonstrating advanced AI concepts for elderly care.

---

## 🚀 Quick Start

```bash
# 1. Install dependencies
pip install flask

# 2. Run the app
python app.py

# 3. Open browser
http://localhost:5000
```

---

## 🧠 AI Modules (Pure Python — No External AI Required)

| Module | File | Description |
|--------|------|-------------|
| `VitalSignsAnalyzer` | `app.py` | Rule-based vital sign risk assessment |
| `RiskScoreEngine` | `app.py` | Composite weighted risk scoring (mimics ML) |
| `QLearningAgent` | `app.py` | Q-Learning for medication reminder optimization |
| `EmotionAnalyzer` | `app.py` | Keyword-based NLP emotion detection |
| `AnomalyDetector` | `app.py` | Z-score statistical anomaly detection |

---

## 📋 Features

- **Dashboard** — Live vitals, risk gauge, 7-day trend chart, medication tracker
- **Health Monitor** — Full biometric panel with anomaly detection
- **ARIA Chat** — Empathetic AI chatbot (Python fallback + optional Claude API)
- **Multi-Agent AI Council** — 3 specialized Python agents (Health, Safety, Social)
- **RL Agent** — Q-Learning medication adherence optimizer with live Q-table
- **Explainability (XAI)** — SHAP-style feature attribution and decision pipeline
- **NLP Report Generator** — AI-synthesized health reports (3 modes)
- **Safety & SOS** — Emergency system with fall risk assessment
- **Ethics & EDI** — Transparency, bias, privacy, and sustainability scorecard

---

## 🔑 Optional: Claude API Integration

In the ARIA Chat tab, paste your Anthropic API key (`sk-ant-…`) to enable full LLM-powered conversations. Without a key, the Python AI fallback handles all responses automatically.

---

## 📁 Project Structure

```
eldercare-ai/
├── app.py              # Flask backend + all Python AI modules
├── requirements.txt
├── templates/
│   └── index.html      # Main HTML template
└── static/
    ├── css/main.css    # Full stylesheet
    └── js/main.js      # Frontend logic + Chart.js
```

---

## 🎓 Course Project Alignment

| Requirement | Implementation |
|-------------|----------------|
| AI Algorithm | Q-Learning, Risk Scoring, Emotion NLP, Anomaly Detection |
| Literature-Informed | Elder care AI, HCI, emotion recognition |
| Explainability (XAI) | SHAP attribution, decision pipeline |
| Human-Centered AI | Ethics dashboard, EDI scorecard |
| Sustainability | Edge AI, energy metrics |
| Novel Contribution | Multi-agent council + RL medication adherence |
