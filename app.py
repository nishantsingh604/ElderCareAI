"""
ElderCare AI — Flask Backend
Course Project: Human-Centered AI for Elder Care
"""

from flask import Flask, render_template, jsonify, request, session
import json
import random
import math
import datetime
import os

app = Flask(__name__)
app.secret_key = os.urandom(24)

PATIENT = {
    "id": "P-001",
    "name": "Margaret Chen",
    "age": 74,
    "dob": "1950-03-12",
    "conditions": ["Hypertension", "Type 2 Diabetes", "Mild Osteoarthritis"],
    "allergies": ["Penicillin", "Sulfa drugs"],
    "physician": "Dr. Anika Patel",
    "caregiver": "James Chen (Son)",
    "location": "Vancouver, BC",
    "emergency_contacts": [
        {"name": "James Chen", "relation": "Son", "phone": "604-555-0182"},
        {"name": "Sarah Chen", "relation": "Daughter-in-law", "phone": "604-555-0193"},
        {"name": "Dr. Patel", "relation": "Physician", "phone": "604-555-0210"},
    ]
}

MEDICATIONS = [
    {"id": "m1", "name": "Atorvastatin", "dose": "20mg", "schedule": "Evening (8 PM)", "taken": False, "color": "#2D6A4F", "purpose": "Cholesterol"},
    {"id": "m2", "name": "Metformin", "dose": "500mg", "schedule": "Morning (8 AM)", "taken": True, "color": "#1D4ED8", "purpose": "Diabetes"},
    {"id": "m3", "name": "Lisinopril", "dose": "10mg", "schedule": "Morning (8 AM)", "taken": True, "color": "#6D28D9", "purpose": "Blood Pressure"},
    {"id": "m4", "name": "Aspirin", "dose": "81mg", "schedule": "Evening (8 PM)", "taken": False, "color": "#D97706", "purpose": "Heart Health"},
]


class VitalSignsAnalyzer:
    """Rule-based + heuristic vital signs analyzer."""

    THRESHOLDS = {
        "heart_rate":    {"low": 55, "high": 95, "critical_low": 45, "critical_high": 110},
        "spo2":          {"low": 94, "high": 100, "critical_low": 90, "critical_high": 100},
        "systolic_bp":   {"low": 90, "high": 135, "critical_low": 80, "critical_high": 180},
        "diastolic_bp":  {"low": 60, "high": 85, "critical_low": 50, "critical_high": 110},
        "glucose":       {"low": 70, "high": 140, "critical_low": 55, "critical_high": 250},
        "temperature":   {"low": 36.0, "high": 37.5, "critical_low": 35.0, "critical_high": 39.0},
    }

    def assess(self, vitals: dict) -> dict:
        results = {}
        overall_risk = "normal"
        alerts = []

        for key, val in vitals.items():
            if key not in self.THRESHOLDS:
                continue
            t = self.THRESHOLDS[key]
            if val <= t["critical_low"] or val >= t["critical_high"]:
                status = "critical"
                overall_risk = "critical"
                alerts.append(f"{key.replace('_',' ').title()} is CRITICAL ({val})")
            elif val < t["low"] or val > t["high"]:
                status = "warning"
                if overall_risk not in ["critical"]:
                    overall_risk = "warning"
                alerts.append(f"{key.replace('_',' ').title()} is out of range ({val})")
            else:
                status = "normal"
            results[key] = {"value": val, "status": status}

        return {
            "vitals": results,
            "overall_risk": overall_risk,
            "alerts": alerts,
            "timestamp": datetime.datetime.now().isoformat()
        }


class RiskScoreEngine:
    """Composite risk scoring using weighted heuristics (mimics ML model)."""

    def compute(self, vitals: dict, patient: dict, history: list) -> dict:
        score = 0.0
        factors = []

        age = patient.get("age", 70)
        age_factor = max(0, (age - 65) * 0.8)
        score += age_factor
        factors.append({"name": "Age", "contribution": round(age_factor, 2), "direction": "positive"})

        hr = vitals.get("heart_rate", 72)
        hr_factor = max(0, (hr - 85) * 0.5) if hr > 85 else max(0, (65 - hr) * 0.4)
        score += hr_factor
        factors.append({"name": "Heart Rate", "contribution": round(hr_factor, 2),
                        "direction": "positive" if hr_factor > 0 else "neutral"})

        sbp = vitals.get("systolic_bp", 120)
        bp_factor = max(0, (sbp - 130) * 0.6)
        score += bp_factor
        factors.append({"name": "Systolic BP", "contribution": round(bp_factor, 2),
                        "direction": "positive" if bp_factor > 0 else "neutral"})

        glucose = vitals.get("glucose", 100)
        glu_factor = max(0, (glucose - 120) * 0.4)
        score += glu_factor
        factors.append({"name": "Blood Glucose", "contribution": round(glu_factor, 2),
                        "direction": "positive" if glu_factor > 0 else "neutral"})

        spo2 = vitals.get("spo2", 98)
        o2_factor = max(0, (96 - spo2) * 1.5)
        score += o2_factor
        factors.append({"name": "SpO2", "contribution": round(o2_factor, 2),
                        "direction": "positive" if o2_factor > 0 else "negative"})

        conditions = len(patient.get("conditions", []))
        cond_factor = conditions * 1.2
        score += cond_factor
        factors.append({"name": "Comorbidities", "contribution": round(cond_factor, 2), "direction": "positive"})

        # Normalize to 0–100
        normalized = min(100, (score / 30) * 100)

        if normalized < 25:
            risk_level = "Low"
            risk_color = "#2D6A4F"
        elif normalized < 55:
            risk_level = "Moderate"
            risk_color = "#D97706"
        elif normalized < 75:
            risk_level = "High"
            risk_color = "#C0392B"
        else:
            risk_level = "Critical"
            risk_color = "#7F1D1D"

        return {
            "score": round(normalized, 1),
            "risk_level": risk_level,
            "risk_color": risk_color,
            "factors": sorted(factors, key=lambda x: x["contribution"], reverse=True),
            "confidence": round(78 + random.uniform(-5, 10), 1)
        }


class QLearningAgent:
    """Q-Learning agent for medication reminder optimization."""

    def __init__(self):
        self.actions = ["Remind Early", "Remind On-Time", "Gentle Nudge", "Skip"]
        self.states = ["Morning", "Noon", "Afternoon", "Evening"]
        self.q_table = {
            s: {a: round(random.uniform(-0.5, 0.5), 2) for a in self.actions}
            for s in self.states
        }
        self.alpha = 0.15   # learning rate
        self.gamma = 0.9    # discount factor
        self.epsilon = 0.3  # exploration rate
        self.episode = 1
        self.total_reward = 0.0
        self.rewards_history = []

    def choose_action(self, state: str) -> str:
        if random.random() < self.epsilon:
            return random.choice(self.actions)
        return max(self.q_table[state], key=self.q_table[state].get)

    def simulate_reward(self, action: str, state: str) -> float:
        """Simulate environment reward for the chosen action."""
        ideal = {
            "Morning": "Remind On-Time",
            "Noon": "Gentle Nudge",
            "Afternoon": "Remind Early",
            "Evening": "Remind On-Time"
        }
        base = 1.5 if action == ideal.get(state) else (0.5 if action != "Skip" else -1.0)
        return round(base + random.uniform(-0.3, 0.3), 2)

    def step(self, state: str) -> dict:
        action = self.choose_action(state)
        reward = self.simulate_reward(action, state)
        next_state = self.states[(self.states.index(state) + 1) % len(self.states)]

        # Q-update
        old_q = self.q_table[state][action]
        best_next = max(self.q_table[next_state].values())
        new_q = old_q + self.alpha * (reward + self.gamma * best_next - old_q)
        self.q_table[state][action] = round(new_q, 3)

        self.total_reward += reward
        self.rewards_history.append(round(self.total_reward, 2))

        # Decay exploration
        self.epsilon = max(0.05, self.epsilon * 0.995)

        adherence = min(99, 60 + len(self.rewards_history) * 0.3 + random.uniform(-2, 2))

        return {
            "state": state,
            "action": action,
            "reward": reward,
            "total_reward": round(self.total_reward, 2),
            "q_table": self.q_table,
            "epsilon": round(self.epsilon, 3),
            "adherence_estimate": round(adherence, 1),
            "rewards_history": self.rewards_history[-20:],
            "episode": self.episode
        }

    def reset(self):
        self.episode += 1
        self.total_reward = 0.0
        self.rewards_history = []
        self.epsilon = min(0.3, self.epsilon + 0.1)


class EmotionAnalyzer:
    """Keyword + heuristic emotion analyzer."""

    KEYWORDS = {
        "happy":      ["happy", "good", "great", "wonderful", "joy", "love", "smile", "glad", "excited", "lovely"],
        "sad":        ["sad", "miss", "lonely", "cry", "tired", "unhappy", "down", "grief", "lost", "alone"],
        "anxious":    ["worried", "anxious", "scared", "fear", "nervous", "panic", "stress", "afraid", "uneasy"],
        "frustrated": ["frustrated", "angry", "annoyed", "upset", "mad", "difficult", "hard", "can't", "cannot"],
        "confused":   ["confused", "unsure", "don't know", "lost", "unclear", "understand", "what", "help"],
        "neutral":    []
    }

    def analyze(self, text: str) -> dict:
        text_lower = text.lower()
        scores = {e: 0 for e in self.KEYWORDS}
        scores["neutral"] = 30

        for emotion, keywords in self.KEYWORDS.items():
            for kw in keywords:
                if kw in text_lower:
                    scores[emotion] += 20

        total = sum(scores.values()) or 1
        normalized = {e: round((v / total) * 100) for e, v in scores.items()}

        # Ensure sums to 100
        diff = 100 - sum(normalized.values())
        normalized["neutral"] += diff

        dominant = max(normalized, key=normalized.get)
        return {
            "scores": normalized,
            "dominant": dominant,
            "confidence": round(60 + random.uniform(0, 25), 1)
        }


class AnomalyDetector:
    """Simple statistical anomaly detection using z-scores."""

    def detect(self, current: dict, baseline: dict) -> list:
        anomalies = []
        for key, val in current.items():
            if key not in baseline:
                continue
            mean, std = baseline[key]["mean"], baseline[key]["std"]
            if std == 0:
                continue
            z = abs((val - mean) / std)
            if z > 2.0:
                anomalies.append({
                    "metric": key.replace("_", " ").title(),
                    "value": val,
                    "expected": f"{mean} ± {std}",
                    "z_score": round(z, 2),
                    "severity": "high" if z > 3.0 else "moderate"
                })
        return anomalies


# ─── Instantiate AI modules ───────────────────
vital_analyzer = VitalSignsAnalyzer()
risk_engine = RiskScoreEngine()
rl_agent = QLearningAgent()
emotion_analyzer = EmotionAnalyzer()
anomaly_detector = AnomalyDetector()

# Baseline for anomaly detection
BASELINE = {
    "heart_rate":  {"mean": 70, "std": 8},
    "spo2":        {"mean": 97, "std": 1.5},
    "systolic_bp": {"mean": 125, "std": 10},
    "glucose":     {"mean": 108, "std": 15},
    "temperature": {"mean": 36.8, "std": 0.4},
}

# In-memory conversation history
chat_histories = {}

# Simulated 7-day vitals trend
def generate_trend(days=7):
    base_hr = 72
    base_bp = 128
    trend = []
    for i in range(days):
        trend.append({
            "day": (datetime.date.today() - datetime.timedelta(days=days - i - 1)).strftime("%a"),
            "heart_rate": base_hr + random.randint(-6, 8),
            "systolic_bp": base_bp + random.randint(-8, 10),
            "spo2": round(97 + random.uniform(-1.5, 1.0), 1),
            "steps": random.randint(2800, 5200),
            "sleep": round(6.5 + random.uniform(-1, 1.5), 1),
            "hydration": random.randint(55, 85),
        })
    return trend


# ─────────────────────────────────────────────
#  ROUTES
# ─────────────────────────────────────────────

@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/patient")
def get_patient():
    return jsonify(PATIENT)


@app.route("/api/vitals")
def get_vitals():
    vitals = {
        "heart_rate": 72 + random.randint(-3, 5),
        "spo2": round(97 + random.uniform(-0.5, 0.8), 1),
        "systolic_bp": 128 + random.randint(-5, 8),
        "diastolic_bp": 82 + random.randint(-3, 5),
        "glucose": 118 + random.randint(-8, 12),
        "temperature": round(36.8 + random.uniform(-0.2, 0.3), 1),
        "steps": random.randint(3100, 3500),
        "sleep": round(6.8 + random.uniform(-0.5, 0.5), 1),
        "hydration": random.randint(58, 68),
        "weight": 62.3 + round(random.uniform(-0.2, 0.2), 1),
    }

    assessment = vital_analyzer.assess(vitals)
    risk = risk_engine.compute(vitals, PATIENT, [])
    anomalies = anomaly_detector.detect(vitals, BASELINE)
    trend = generate_trend(7)

    return jsonify({
        "vitals": vitals,
        "assessment": assessment,
        "risk": risk,
        "anomalies": anomalies,
        "trend": trend,
        "medications": MEDICATIONS,
        "timestamp": datetime.datetime.now().strftime("%H:%M, %B %d")
    })


@app.route("/api/vitals/simulate-abnormal", methods=["POST"])
def simulate_abnormal():
    vitals = {
        "heart_rate": 108,
        "spo2": 91,
        "systolic_bp": 168,
        "diastolic_bp": 102,
        "glucose": 240,
        "temperature": 38.8,
    }
    assessment = vital_analyzer.assess(vitals)
    risk = risk_engine.compute(vitals, PATIENT, [])
    anomalies = anomaly_detector.detect(vitals, BASELINE)
    return jsonify({
        "vitals": vitals,
        "assessment": assessment,
        "risk": risk,
        "anomalies": anomalies,
        "alert": True,
        "message": "⚠️ Multiple critical vitals detected. Caregiver notified automatically."
    })


@app.route("/api/medication/toggle", methods=["POST"])
def toggle_medication():
    data = request.get_json()
    med_id = data.get("id")
    for med in MEDICATIONS:
        if med["id"] == med_id:
            med["taken"] = not med["taken"]
            return jsonify({"success": True, "taken": med["taken"], "med": med})
    return jsonify({"success": False}), 404


@app.route("/api/emotion/analyze", methods=["POST"])
def analyze_emotion():
    data = request.get_json()
    text = data.get("text", "")
    result = emotion_analyzer.analyze(text)
    return jsonify(result)


@app.route("/api/rl/step", methods=["POST"])
def rl_step():
    data = request.get_json()
    state = data.get("state", random.choice(rl_agent.states))
    result = rl_agent.step(state)
    return jsonify(result)


@app.route("/api/rl/reset", methods=["POST"])
def rl_reset():
    rl_agent.reset()
    return jsonify({"episode": rl_agent.episode, "message": "New episode started"})


@app.route("/api/rl/state")
def rl_state():
    return jsonify({
        "q_table": rl_agent.q_table,
        "episode": rl_agent.episode,
        "epsilon": round(rl_agent.epsilon, 3),
        "states": rl_agent.states,
        "actions": rl_agent.actions,
        "rewards_history": rl_agent.rewards_history[-30:]
    })


@app.route("/api/risk/score", methods=["POST"])
def compute_risk():
    data = request.get_json()
    vitals = data.get("vitals", {})
    score = risk_engine.compute(vitals, PATIENT, [])
    return jsonify(score)


@app.route("/api/agents/run", methods=["POST"])
def run_agents():
    """Multi-agent analysis — pure Python simulation."""
    vitals = {
        "heart_rate": 72, "spo2": 97, "systolic_bp": 128,
        "glucose": 118, "steps": 3241, "sleep": 6.8, "hydration": 62
    }

    # Health Agent
    assessment = vital_analyzer.assess(vitals)
    risk = risk_engine.compute(vitals, PATIENT, [])
    health_agent = {
        "agent": "Health Agent",
        "icon": "🫀",
        "finding": (
            f"BP {vitals['systolic_bp']}/82 slightly elevated. "
            f"SpO2 {vitals['spo2']}% normal. Hydration at {vitals['hydration']}% — below 70% target."
        ),
        "risk_level": "moderate" if vitals["systolic_bp"] > 125 else "low",
        "recommendation": "Increase water intake to 8 glasses/day. Monitor BP trend. Atorvastatin + Aspirin due at 8 PM.",
        "confidence": risk["confidence"]
    }

    # Safety Agent
    fall_risk = max(5, min(40, 12 + (75 - vitals.get("steps", 4000)) / 100))
    safety_agent = {
        "agent": "Safety Agent",
        "icon": "🛡️",
        "finding": (
            f"Steps today: {vitals['steps']} (goal: 5000). Sleep {vitals['sleep']}h adequate. "
            f"Fall risk estimated at {round(fall_risk)}% based on activity and age profile."
        ),
        "risk_level": "low" if fall_risk < 20 else "moderate",
        "recommendation": "Evening walk recommended if weather permits. Verify bathroom grip bars.",
        "confidence": round(74 + random.uniform(-5, 5), 1)
    }

    # Social/Emotional Agent
    social_score = random.randint(40, 65)
    social_agent = {
        "agent": "Social & Emotional Agent",
        "icon": "💙",
        "finding": (
            f"3 AI sessions this week. Expressed loneliness twice. "
            f"No family video call logged in 5 days. Social engagement score: {social_score}/100."
        ),
        "risk_level": "moderate",
        "recommendation": "Schedule family video call with James. Increase ARIA check-ins to 2×/day.",
        "confidence": round(68 + random.uniform(-4, 8), 1)
    }

    agents = [health_agent, safety_agent, social_agent]
    overall = "high" if any(a["risk_level"] == "high" for a in agents) else (
        "moderate" if sum(1 for a in agents if a["risk_level"] == "moderate") >= 2 else "low"
    )

    return jsonify({
        "agents": agents,
        "overall_risk": overall,
        "consensus": (
            f"Council consensus: Overall risk is {overall.upper()}. "
            "Routine caregiver follow-up recommended by 5 PM. "
            "Key actions: hydration improvement, family contact, evening medication."
        ),
        "timestamp": datetime.datetime.now().strftime("%H:%M")
    })


@app.route("/api/report/generate", methods=["POST"])
def generate_report():
    data = request.get_json()
    mode = data.get("mode", "patient")

    vitals = {
        "heart_rate": 72, "spo2": 97, "systolic_bp": 128,
        "diastolic_bp": 82, "glucose": 118, "steps": 3241,
        "sleep": 6.8, "hydration": 62
    }
    risk = risk_engine.compute(vitals, PATIENT, [])
    assessment = vital_analyzer.assess(vitals)
    today = datetime.date.today().strftime("%B %d, %Y")

    if mode == "caregiver":
        summary = (
            f"Clinical Summary for {PATIENT['name']} — {today}\n\n"
            f"Patient presents with moderate cardiovascular risk (score {risk['score']}/100). "
            f"Blood pressure elevated at {vitals['systolic_bp']}/{vitals['diastolic_bp']} mmHg; "
            f"requires monitoring and hydration improvement. SpO2 at {vitals['spo2']}% — acceptable. "
            f"2 of 4 scheduled medications taken. Evening doses (Atorvastatin, Aspirin) pending. "
            f"Social isolation indicators noted; family engagement recommended."
        )
        concerns = [
            "BP above target range — consider reviewing Lisinopril dosage at next appointment",
            "Hydration below threshold (62%) — risk of electrolyte imbalance",
            "Evening medications not yet taken — automated reminder scheduled 8 PM",
            "No family contact in 5 days — social isolation risk elevated"
        ]
    elif mode == "brief":
        summary = (
            f"Quick Update — {today}: Margaret's vitals are mostly stable. "
            f"HR {vitals['heart_rate']} bpm ✓, SpO2 {vitals['spo2']}% ✓, BP slightly high at "
            f"{vitals['systolic_bp']}/{vitals['diastolic_bp']}. Needs more water and evening meds tonight."
        )
        concerns = ["Drink more water", "Take evening medications at 8 PM", "Call James"]
    else:
        summary = (
            f"Good evening, Margaret! Here's how your day looked — {today}.\n\n"
            f"Overall, you had a moderate day. Your heart is beating steadily at "
            f"{vitals['heart_rate']} beats per minute, and your blood oxygen is excellent at "
            f"{vitals['spo2']}%. Your blood pressure is a little high today at "
            f"{vitals['systolic_bp']}/{vitals['diastolic_bp']} — let's make sure to drink more water "
            f"and take your evening medications. You walked {vitals['steps']:,} steps today — "
            "a good effort! Try to add a short 10-minute evening walk."
        )
        concerns = [
            "Drink 2 more glasses of water before bed",
            "Take Atorvastatin 20mg and Aspirin 81mg at 8 PM",
            "Call James or Sarah — it's been 5 days!",
            "Schedule a check-in with Dr. Patel about blood pressure"
        ]

    timeline = [
        {"time": "7:32 AM", "event": "Woke up. Heart rate 69 bpm, SpO2 98%"},
        {"time": "8:05 AM", "event": "Morning medications taken (Metformin, Lisinopril)"},
        {"time": "9:15 AM", "event": "Chat session with ARIA — discussed weekend plans"},
        {"time": "11:42 AM", "event": "Blood pressure reading: 128/82 mmHg"},
        {"time": "2:30 PM", "event": "Afternoon walk — 1,240 steps logged"},
        {"time": "4:00 PM", "event": "Blood glucose check: 118 mg/dL (normal range)"},
        {"time": "6:15 PM", "event": "Report generated by AI Health Engine"},
    ]

    predictions = [
        f"Blood pressure likely to remain elevated unless hydration improves (+15% probability of >135 mmHg)",
        f"Medication adherence: 75% predicted based on today's pattern — evening reminder critical",
        f"Sleep quality: 6.5–7.2 hours estimated based on 7-day pattern",
        f"Activity level: moderate — {vitals['steps'] + random.randint(200, 600):,} steps expected tomorrow"
    ]

    return jsonify({
        "mode": mode,
        "summary": summary,
        "concerns": concerns,
        "timeline": timeline,
        "predictions": predictions,
        "risk": risk,
        "vitals": vitals,
        "generated_at": datetime.datetime.now().strftime("%B %d, %Y at %H:%M"),
        "patient": PATIENT["name"]
    })


@app.route("/api/chat/send", methods=["POST"])
def chat_send():
    """Chat endpoint — proxies to Anthropic if key provided, else uses Python fallback."""
    data = request.get_json()
    message = data.get("message", "")
    api_key = data.get("api_key", "")
    session_id = data.get("session_id", "default")

    emotion = emotion_analyzer.analyze(message)

    if not api_key:
        reply = python_fallback_response(message)
        return jsonify({
            "reply": reply,
            "emotion": emotion,
            "source": "python_fallback"
        })

    # Pass to Anthropic API via frontend (return the prompt config)
    return jsonify({
        "source": "anthropic",
        "system_prompt": build_system_prompt(),
        "emotion_pre": emotion
    })


def build_system_prompt() -> str:
    vitals_summary = (
        "Current vitals: HR 72 bpm, SpO2 97%, BP 128/82 (slightly elevated), "
        "Glucose 118 mg/dL, Steps 3,241 (below 5K goal), Sleep 6.8h, Hydration 62% (low). "
        "Medications: 2/4 taken. Evening meds (Atorvastatin, Aspirin) due at 8 PM."
    )
    return (
        f"You are ARIA, a warm, empathetic AI companion for {PATIENT['name']}, "
        f"age {PATIENT['age']}, residing in {PATIENT['location']}. "
        f"Conditions: {', '.join(PATIENT['conditions'])}. "
        f"{vitals_summary} "
        "Speak warmly and concisely (2-4 sentences). If medical concerns arise, "
        f"always recommend consulting {PATIENT['physician']}. "
        "After your response, on a new line add ONLY: "
        '{"emotion":{"happy":X,"sad":X,"anxious":X,"frustrated":X,"neutral":X}} '
        "summing to 100, reflecting the USER's emotional state."
    )


def python_fallback_response(text: str) -> str:
    """Heuristic chatbot fallback when no API key is set."""
    t = text.lower()
    if any(w in t for w in ["breath", "breathing", "calm", "relax"]):
        return ("Let's breathe together. Breathe in for 4 counts... hold for 7... "
                "out for 8. 🌬️ How do you feel now, Margaret?")
    if any(w in t for w in ["lonely", "alone", "miss", "sad"]):
        return ("I hear you, Margaret. It's completely natural to feel that way. "
                "Would you like me to help schedule a video call with James or Sarah? 💙")
    if any(w in t for w in ["med", "pill", "medication", "tablet"]):
        return ("Tonight you have Atorvastatin 20mg and Aspirin 81mg at 8:00 PM. "
                "I'll remind you! 💊 You've already taken your morning medications — great job!")
    if any(w in t for w in ["anxious", "worried", "scared", "nervous"]):
        return ("You're safe, and I'm right here. 🌸 Take a gentle breath with me. "
                "Would you like to talk about what's worrying you, or shall I tell you a calming story?")
    if any(w in t for w in ["story", "tell me"]):
        return ("A lighthouse keeper named Elara guided ships safely for 40 years. "
                "One stormy night, her light saved a small fishing boat. "
                "The grateful sailor left her a jar of fireflies — and her tower glowed even on the darkest nights. ✨")
    if any(w in t for w in ["blood pressure", "bp", "heart", "pulse"]):
        return ("Your blood pressure today is 128/82 — slightly above target. "
                "Drinking more water and gentle movement can help. I'll keep monitoring! ❤️")
    if any(w in t for w in ["weather", "outside", "walk"]):
        return ("It's a lovely evening in Vancouver! A short 10-minute walk would do wonders "
                "for your step count and mood. Want me to add a reminder? 🌿")
    return ("I'm right here with you, Margaret. 🌸 Is there something I can help you with — "
            "a chat, a reminder, breathing exercise, or just some company?")


@app.route("/api/xai/explain", methods=["POST"])
def xai_explain():
    """Return SHAP-style feature attributions for risk score."""
    data = request.get_json()
    vitals = data.get("vitals", {
        "heart_rate": 72, "systolic_bp": 128, "spo2": 97, "glucose": 118
    })

    features = [
        {"feature": "Systolic BP", "value": vitals.get("systolic_bp", 128),
         "shap": round((vitals.get("systolic_bp", 128) - 120) * 0.08, 3), "unit": "mmHg"},
        {"feature": "Blood Glucose", "value": vitals.get("glucose", 118),
         "shap": round((vitals.get("glucose", 118) - 100) * 0.04, 3), "unit": "mg/dL"},
        {"feature": "SpO2", "value": vitals.get("spo2", 97),
         "shap": round((96 - vitals.get("spo2", 97)) * 0.12, 3), "unit": "%"},
        {"feature": "Heart Rate", "value": vitals.get("heart_rate", 72),
         "shap": round((vitals.get("heart_rate", 72) - 75) * 0.05, 3), "unit": "bpm"},
        {"feature": "Age Factor", "value": PATIENT["age"],
         "shap": round((PATIENT["age"] - 65) * 0.03, 3), "unit": "years"},
        {"feature": "Hydration", "value": 62,
         "shap": round((62 - 70) * 0.06, 3), "unit": "%"},
    ]

    steps = [
        {"title": "Data Collection", "desc": "Wearable sensors & manual inputs aggregated", "conf": 99},
        {"title": "Feature Extraction", "desc": "6 biomarkers normalized to patient baseline", "conf": 95},
        {"title": "Risk Scoring", "desc": "Weighted composite model computes risk score", "conf": 87},
        {"title": "SHAP Attribution", "desc": "Feature importance explained via Shapley values", "conf": 82},
        {"title": "Clinical Decision", "desc": "Output mapped to actionable recommendations", "conf": 78},
    ]

    return jsonify({"features": features, "steps": steps})



# ─────────────────────────────────────────────
#  DEVICES & SCANS
# ─────────────────────────────────────────────

# In-memory device registry (simulated)
CONNECTED_DEVICES = [
    {
        "id": "dev-001",
        "name": "Apple Watch Series 9",
        "type": "smartwatch",
        "icon": "⌚",
        "brand": "Apple",
        "model": "Series 9 (45mm)",
        "status": "connected",
        "battery": 72,
        "last_sync": "2 minutes ago",
        "metrics": ["heart_rate", "spo2", "steps", "sleep", "hrv", "ecg", "fall_detection"],
        "firmware": "10.3.1",
        "paired_at": "2025-11-04"
    }
]

DEVICE_CATALOG = {
    "smartwatch": {
        "label": "Smartwatch",
        "icon": "⌚",
        "models": [
            {"id": "aw9", "name": "Apple Watch Series 9", "brand": "Apple", "metrics": ["HR", "SpO₂", "ECG", "Steps", "Sleep", "HRV", "Fall Detection"]},
            {"id": "aw-ultra", "name": "Apple Watch Ultra 2", "brand": "Apple", "metrics": ["HR", "SpO₂", "ECG", "Steps", "Sleep", "HRV", "Depth/Temp"]},
            {"id": "sgw6", "name": "Samsung Galaxy Watch 6", "brand": "Samsung", "metrics": ["HR", "SpO₂", "ECG", "Steps", "Sleep", "Skin Temp"]},
            {"id": "garmin-viv", "name": "Garmin Vívosmart 5", "brand": "Garmin", "metrics": ["HR", "SpO₂", "Steps", "Sleep", "Stress", "HRV"]},
            {"id": "fitbit-sense", "name": "Fitbit Sense 2", "brand": "Fitbit", "metrics": ["HR", "SpO₂", "ECG", "Steps", "Sleep", "EDA Stress"]},
        ]
    },
    "band": {
        "label": "Fitness Band",
        "icon": "📿",
        "models": [
            {"id": "mi8", "name": "Xiaomi Smart Band 8", "brand": "Xiaomi", "metrics": ["HR", "SpO₂", "Steps", "Sleep", "Stress"]},
            {"id": "whoop4", "name": "WHOOP 4.0", "brand": "WHOOP", "metrics": ["HR", "HRV", "Sleep", "Recovery", "Strain"]},
            {"id": "fitbit-charge6", "name": "Fitbit Charge 6", "brand": "Fitbit", "metrics": ["HR", "SpO₂", "ECG", "Steps", "Sleep"]},
            {"id": "huawei-band8", "name": "Huawei Band 8", "brand": "Huawei", "metrics": ["HR", "SpO₂", "Steps", "Sleep", "Stress"]},
        ]
    },
    "patch": {
        "label": "Medical Patch",
        "icon": "🩹",
        "models": [
            {"id": "freestyle-libre", "name": "FreeStyle Libre 3", "brand": "Abbott", "metrics": ["Continuous Glucose (CGM)", "Glucose Trends", "Alerts"]},
            {"id": "zio-patch", "name": "Zio XT Patch", "brand": "iRhythm", "metrics": ["Continuous ECG", "Arrhythmia Detection", "14-day monitoring"]},
            {"id": "temp-patch", "name": "TempTraq Patch", "brand": "Blue Spark", "metrics": ["Continuous Temperature", "Fever Alerts"]},
        ]
    },
    "oximeter": {
        "label": "Pulse Oximeter",
        "icon": "🫁",
        "models": [
            {"id": "masimo-mightysat", "name": "Masimo MightySat", "brand": "Masimo", "metrics": ["SpO₂", "PR", "PVI", "RRp", "HRV"]},
            {"id": "withings-scanwatch", "name": "Withings ScanWatch 2", "brand": "Withings", "metrics": ["SpO₂", "HR", "ECG", "Sleep Apnea"]},
            {"id": "fingertip-basic", "name": "Innovo Deluxe Fingertip", "brand": "Innovo", "metrics": ["SpO₂", "PR", "Perfusion Index"]},
        ]
    },
    "bp_monitor": {
        "label": "BP Monitor",
        "icon": "🩺",
        "models": [
            {"id": "omron-evolv", "name": "Omron EVOLV", "brand": "Omron", "metrics": ["Systolic BP", "Diastolic BP", "HR", "Irregular Heartbeat"]},
            {"id": "withings-bpm", "name": "Withings BPM Connect", "brand": "Withings", "metrics": ["Systolic BP", "Diastolic BP", "HR", "Afib Detection"]},
            {"id": "ihealth-feel", "name": "iHealth Feel", "brand": "iHealth", "metrics": ["Systolic BP", "Diastolic BP", "HR"]},
        ]
    },
    "scale": {
        "label": "Smart Scale",
        "icon": "⚖️",
        "models": [
            {"id": "withings-body-plus", "name": "Withings Body+", "brand": "Withings", "metrics": ["Weight", "BMI", "Body Fat%", "Muscle Mass", "Bone Mass"]},
            {"id": "fitbit-aria2", "name": "Fitbit Aria 2", "brand": "Fitbit", "metrics": ["Weight", "BMI", "Body Fat%", "Lean Mass"]},
            {"id": "garmin-index2", "name": "Garmin Index S2", "brand": "Garmin", "metrics": ["Weight", "BMI", "Body Fat%", "Muscle Mass", "Hydration%"]},
        ]
    }
}


@app.route("/api/devices/list")
def list_devices():
    return jsonify({"devices": CONNECTED_DEVICES})


@app.route("/api/devices/catalog")
def device_catalog():
    return jsonify(DEVICE_CATALOG)


@app.route("/api/devices/add", methods=["POST"])
def add_device():
    data = request.get_json()
    model_id = data.get("model_id")
    device_type = data.get("device_type")
    catalog = DEVICE_CATALOG.get(device_type, {})
    model = next((m for m in catalog.get("models", []) if m["id"] == model_id), None)
    if not model:
        return jsonify({"success": False, "error": "Model not found"}), 404

    new_device = {
        "id": f"dev-{random.randint(100,999)}",
        "name": model["name"],
        "type": device_type,
        "icon": catalog.get("icon", "📡"),
        "brand": model["brand"],
        "model": model["name"],
        "status": "connected",
        "battery": random.randint(55, 98),
        "last_sync": "just now",
        "metrics": model["metrics"],
        "firmware": f"{random.randint(1,3)}.{random.randint(0,9)}.{random.randint(0,9)}",
        "paired_at": datetime.date.today().isoformat()
    }
    CONNECTED_DEVICES.append(new_device)
    return jsonify({"success": True, "device": new_device})


@app.route("/api/devices/remove", methods=["POST"])
def remove_device():
    data = request.get_json()
    dev_id = data.get("id")
    global CONNECTED_DEVICES
    CONNECTED_DEVICES = [d for d in CONNECTED_DEVICES if d["id"] != dev_id]
    return jsonify({"success": True})


@app.route("/api/devices/<dev_id>/feed")
def device_feed(dev_id):
    """Return simulated live reading from a specific device."""
    device = next((d for d in CONNECTED_DEVICES if d["id"] == dev_id), None)
    if not device:
        return jsonify({"error": "Device not found"}), 404

    now = datetime.datetime.now().strftime("%H:%M:%S")
    readings = {
        "timestamp": now,
        "heart_rate": {"value": random.randint(68, 82), "unit": "bpm", "status": "normal"},
        "spo2": {"value": round(96.5 + random.uniform(-1, 1.5), 1), "unit": "%", "status": "normal"},
        "steps": {"value": random.randint(3100, 3600), "unit": "steps", "status": "below_goal"},
        "calories": {"value": random.randint(1100, 1400), "unit": "kcal", "status": "normal"},
        "hrv": {"value": random.randint(28, 48), "unit": "ms", "status": "normal"},
        "skin_temp": {"value": round(33.5 + random.uniform(-0.5, 0.5), 1), "unit": "°C", "status": "normal"},
        "stress_score": {"value": random.randint(18, 45), "unit": "/100", "status": "normal"},
        "battery": {"value": max(5, device["battery"] - random.randint(0, 1)), "unit": "%", "status": "ok"},
    }

    # Add device-specific metrics
    if device["type"] in ["smartwatch", "band"]:
        readings["sleep_score"] = {"value": random.randint(68, 88), "unit": "/100", "status": "normal"}
    if device["type"] == "patch":
        readings["glucose"] = {"value": random.randint(95, 140), "unit": "mg/dL", "status": "normal"}
    if device["type"] == "bp_monitor":
        readings["systolic_bp"] = {"value": random.randint(120, 138), "unit": "mmHg", "status": "warning"}
        readings["diastolic_bp"] = {"value": random.randint(78, 88), "unit": "mmHg", "status": "normal"}
    if device["type"] == "scale":
        readings["weight"] = {"value": 62.3 + round(random.uniform(-0.3, 0.3), 1), "unit": "kg", "status": "normal"}
        readings["bmi"] = {"value": round(22.1 + random.uniform(-0.2, 0.2), 1), "unit": "kg/m²", "status": "normal"}
        readings["body_fat"] = {"value": round(28.4 + random.uniform(-0.5, 0.5), 1), "unit": "%", "status": "normal"}

    return jsonify({"device": device, "readings": readings})


# ─── AI Health Scans ──────────────────────────

@app.route("/api/scan/face", methods=["POST"])
def face_scan():
    """
    Simulated AI face health analysis.
    In a real system this would pass the image through a CNN model.
    Here we return structured heuristic results with realistic variance.
    """
    # Simulated multi-indicator analysis
    indicators = [
        {
            "name": "Skin Tone & Pallor",
            "icon": "🎨",
            "result": random.choice(["Normal pigmentation", "Slight pallor detected", "Normal warm undertone"]),
            "risk": random.choice(["low", "low", "low", "moderate"]),
            "detail": "Analysed RGB channel distribution for indicators of anaemia or jaundice.",
            "confidence": round(random.uniform(78, 92), 1)
        },
        {
            "name": "Eye Health (Sclera)",
            "icon": "👁️",
            "result": random.choice(["Clear sclera", "Mild redness — possible fatigue", "Clear — no jaundice indicators"]),
            "risk": random.choice(["low", "low", "moderate"]),
            "detail": "Sclera yellowing (jaundice) and redness (hypertension/fatigue) analysed.",
            "confidence": round(random.uniform(72, 88), 1)
        },
        {
            "name": "Facial Asymmetry",
            "icon": "🔲",
            "result": random.choice(["Symmetric — no stroke indicators", "Within normal asymmetry range"]),
            "risk": "low",
            "detail": "Facial landmark detection checks for asymmetry associated with stroke or Bell's palsy.",
            "confidence": round(random.uniform(80, 94), 1)
        },
        {
            "name": "Fatigue & Stress Markers",
            "icon": "😴",
            "result": random.choice(["Mild fatigue signs", "Moderate fatigue — rest recommended", "Low fatigue score"]),
            "risk": random.choice(["low", "moderate", "moderate"]),
            "detail": "Periorbital darkness, eyelid droop, and micro-expression patterns evaluated.",
            "confidence": round(random.uniform(65, 82), 1)
        },
        {
            "name": "Skin Hydration Estimate",
            "icon": "💧",
            "result": random.choice(["Dehydration indicators present", "Adequate hydration", "Borderline low hydration"]),
            "risk": random.choice(["moderate", "low", "moderate"]),
            "detail": "Skin texture and reflectance analysis provides hydration estimate.",
            "confidence": round(random.uniform(60, 78), 1)
        },
        {
            "name": "Respiratory Pattern",
            "icon": "🌬️",
            "result": random.choice(["Normal visible respiratory rate", "Slightly elevated respiratory rate"]),
            "risk": random.choice(["low", "low", "moderate"]),
            "detail": "Subtle chest/shoulder movement detected via optical flow analysis.",
            "confidence": round(random.uniform(55, 72), 1)
        },
    ]

    overall_risk = "moderate" if sum(1 for i in indicators if i["risk"] == "moderate") >= 2 else "low"
    avg_confidence = round(sum(i["confidence"] for i in indicators) / len(indicators), 1)

    recommendations = []
    if any("pallor" in i["result"].lower() for i in indicators):
        recommendations.append("Consider iron and B12 blood panel — pallor detected.")
    if any("fatigue" in i["result"].lower() for i in indicators):
        recommendations.append("Ensure 7–8 hours of sleep. ARIA has flagged fatigue markers.")
    if any("dehydration" in i["result"].lower() for i in indicators):
        recommendations.append("Drink 2 more glasses of water. Hydration score already low today.")
    if not recommendations:
        recommendations.append("No significant concerns detected. Continue current health routine.")

    return jsonify({
        "indicators": indicators,
        "overall_risk": overall_risk,
        "avg_confidence": avg_confidence,
        "recommendations": recommendations,
        "disclaimer": "This is a simulated AI analysis for demonstration purposes. Not a medical diagnosis.",
        "scanned_at": datetime.datetime.now().strftime("%H:%M, %B %d")
    })


@app.route("/api/scan/gait", methods=["POST"])
def gait_scan():
    steps_variance = round(random.uniform(0.8, 2.1), 2)
    cadence = random.randint(88, 108)
    stride = round(random.uniform(0.48, 0.68), 2)
    symmetry = round(random.uniform(91, 99), 1)
    fall_risk = round(random.uniform(8, 22), 1)

    return jsonify({
        "metrics": {
            "cadence": {"value": cadence, "unit": "steps/min", "normal_range": "90–110", "status": "normal" if 90 <= cadence <= 110 else "warning"},
            "stride_length": {"value": stride, "unit": "m", "normal_range": "0.55–0.70m", "status": "normal" if stride >= 0.55 else "warning"},
            "step_symmetry": {"value": symmetry, "unit": "%", "normal_range": ">92%", "status": "normal" if symmetry >= 92 else "warning"},
            "step_variance": {"value": steps_variance, "unit": "SD", "normal_range": "<1.5 SD", "status": "normal" if steps_variance < 1.5 else "warning"},
            "fall_risk_score": {"value": fall_risk, "unit": "%", "normal_range": "<20%", "status": "normal" if fall_risk < 20 else "warning"},
        },
        "assessment": "Gait pattern within acceptable range. Slight reduction in stride length noted — common with osteoarthritis." if stride < 0.58 else "Normal gait pattern detected.",
        "recommendation": "Daily 15-minute walks to maintain stride length. Consider physiotherapy assessment." if fall_risk > 15 else "Continue current activity levels. No intervention needed.",
        "confidence": round(random.uniform(79, 91), 1)
    })


@app.route("/api/scan/voice", methods=["POST"])
def voice_scan():
    tremor = round(random.uniform(0.8, 3.2), 2)
    speech_rate = random.randint(105, 145)
    breathiness = round(random.uniform(0.05, 0.22), 3)
    pitch_var = round(random.uniform(18, 42), 1)

    parkinson_risk = min(35, max(2, (tremor - 1) * 12 + random.uniform(-3, 3)))
    depression_risk = min(40, max(2, (0.18 - breathiness) * -80 + random.uniform(-5, 5)))
    cognitive_risk = "low" if speech_rate > 115 else "moderate"

    return jsonify({
        "biomarkers": {
            "vocal_tremor": {"value": tremor, "unit": "Hz variance", "threshold": "<2.0", "status": "normal" if tremor < 2.0 else "elevated"},
            "speech_rate": {"value": speech_rate, "unit": "words/min", "normal_range": "110–150", "status": "normal" if 110 <= speech_rate <= 150 else "warning"},
            "breathiness_index": {"value": breathiness, "unit": "H/N ratio", "threshold": "<0.18", "status": "normal" if breathiness < 0.18 else "warning"},
            "pitch_variability": {"value": pitch_var, "unit": "Hz SD", "normal_range": "20–45 Hz", "status": "normal" if 20 <= pitch_var <= 45 else "warning"},
        },
        "risk_indicators": {
            "parkinson_vocal_risk": round(parkinson_risk, 1),
            "depression_speech_risk": round(max(2, depression_risk), 1),
            "cognitive_decline_risk": cognitive_risk,
        },
        "note": "Voice biomarker screening is supplementary — clinical confirmation required.",
        "confidence": round(random.uniform(68, 83), 1)
    })


@app.route("/api/scan/sleep", methods=["POST"])
def sleep_scan():
    total = round(random.uniform(6.2, 7.8), 1)
    rem = round(total * random.uniform(0.18, 0.25), 1)
    deep = round(total * random.uniform(0.12, 0.20), 1)
    light = round(total - rem - deep, 1)
    awakenings = random.randint(2, 6)
    apnea_events = random.randint(0, 4)
    score = int(min(100, max(40, 65 + (total - 6.5) * 8 - awakenings * 3 - apnea_events * 4)))

    return jsonify({
        "stages": {
            "total_sleep": total,
            "rem": rem,
            "deep": deep,
            "light": light,
            "awakenings": awakenings,
        },
        "sleep_score": score,
        "apnea_events": apnea_events,
        "apnea_risk": "moderate" if apnea_events >= 3 else "low",
        "quality": "Good" if score >= 75 else "Fair" if score >= 55 else "Poor",
        "insights": [
            f"REM sleep at {round(rem/total*100)}% — {'adequate' if rem/total >= 0.18 else 'below target (need >18%)'}.",
            f"Deep sleep at {round(deep/total*100)}% — {'good restorative quality' if deep/total >= 0.15 else 'below optimal — consider earlier bedtime'}.",
            f"{awakenings} awakenings detected — {'normal' if awakenings <= 3 else 'slightly elevated, consider reducing evening fluids'}.",
            f"{'⚠ ' + str(apnea_events) + ' possible apnea events — consult Dr. Patel.' if apnea_events >= 3 else 'No significant apnea indicators.'}",
        ],
        "confidence": round(random.uniform(82, 93), 1)
    })


@app.route("/api/scan/spo2", methods=["POST"])
def spo2_scan():
    baseline = round(random.uniform(96.5, 98.0), 1)
    nocturnal_low = round(random.uniform(92.0, 96.0), 1)
    desaturation_events = random.randint(0, 5)
    avg_24h = round(random.uniform(95.5, 97.5), 1)

    return jsonify({
        "summary": {
            "average_24h": avg_24h,
            "daytime_avg": baseline,
            "nocturnal_low": nocturnal_low,
            "desaturation_events": desaturation_events,
            "time_below_94pct": round(random.uniform(0, 8), 1),
        },
        "risk": "high" if nocturnal_low < 93 else "moderate" if nocturnal_low < 94.5 else "low",
        "insights": [
            f"24-hour average SpO₂: {avg_24h}% — {'within acceptable range' if avg_24h >= 95 else 'borderline — monitor closely'}.",
            f"Nocturnal minimum: {nocturnal_low}% — {'normal dip during sleep' if nocturnal_low >= 94 else '⚠ below threshold — discuss with physician'}.",
            f"{desaturation_events} brief desaturation event(s) detected overnight.",
        ],
        "confidence": round(random.uniform(87, 95), 1)
    })


@app.route("/api/scan/hrv", methods=["POST"])
def hrv_scan():
    rmssd = random.randint(18, 52)
    sdnn = random.randint(28, 68)
    lf_hf = round(random.uniform(0.8, 3.2), 2)
    recovery = random.randint(38, 78)
    stress = random.randint(22, 62)

    return jsonify({
        "metrics": {
            "rmssd": {"value": rmssd, "unit": "ms", "normal_range": "20–50ms", "interpretation": "Root mean square of successive RR differences — parasympathetic tone indicator"},
            "sdnn": {"value": sdnn, "unit": "ms", "normal_range": "30–70ms", "interpretation": "Standard deviation of NN intervals — overall autonomic balance"},
            "lf_hf_ratio": {"value": lf_hf, "unit": "ratio", "normal_range": "1.0–3.0", "interpretation": "Sympathovagal balance — higher = more stressed"},
        },
        "scores": {
            "recovery_score": recovery,
            "stress_score": stress,
            "autonomic_balance": "parasympathetic" if lf_hf < 1.5 else "balanced" if lf_hf < 2.5 else "sympathetic-dominant",
        },
        "recommendation": "HRV is in a healthy range. Continue regular light exercise and stress management." if rmssd >= 30 else "Lower HRV detected. Prioritise rest, hydration, and stress reduction today.",
        "confidence": round(random.uniform(81, 93), 1)
    })


@app.route("/api/health")
def health_check():
    return jsonify({"status": "ok", "version": "3.0", "python": True})



if __name__ == '__main__':
    app.run(debug=True, host="0.0.0.0", port=8000)

