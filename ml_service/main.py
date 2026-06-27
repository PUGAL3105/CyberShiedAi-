from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional, Dict
import numpy as np
import os
import json
from datetime import datetime

app = FastAPI(
    title="CyberShield AI - ML Inference Service",
    description="Machine learning threat prediction microservice",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3001", "*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

CLASSES = ["BENIGN", "BRUTE_FORCE", "DDOS", "MALWARE", "SUSPICIOUS_IP", "UNAUTHORIZED_ACCESS"]

RECOMMENDATIONS = {
    "BRUTE_FORCE": [
        "Implement account lockout after 5 failed attempts",
        "Enable Multi-Factor Authentication (MFA) immediately",
        "Block source IP at firewall",
        "Review and strengthen password policies",
        "Enable CAPTCHA on login endpoints"
    ],
    "DDOS": [
        "Activate rate limiting: max 100 requests/minute per IP",
        "Enable CDN with DDoS protection (Cloudflare, AWS Shield)",
        "Contact ISP to activate upstream filtering",
        "Scale up server resources or enable auto-scaling",
        "Implement SYN cookies to mitigate SYN flood attacks"
    ],
    "UNAUTHORIZED_ACCESS": [
        "Revoke compromised credentials immediately",
        "Review and tighten IAM policies and role assignments",
        "Enable privileged access monitoring and alerts",
        "Conduct forensic audit of accessed resources",
        "Implement Just-In-Time (JIT) access provisioning"
    ],
    "SUSPICIOUS_IP": [
        "Block IP at network perimeter firewall",
        "Update threat intelligence blocklists",
        "Monitor all traffic from this IP subnet",
        "Report IP to AbuseIPDB"
    ],
    "MALWARE": [
        "Isolate affected host from network immediately",
        "Run full antivirus/EDR scan on affected system",
        "Collect memory dump for forensic analysis",
        "Reset all credentials on affected system",
        "Patch OS and applications to latest versions"
    ],
    "BENIGN": ["No action required - traffic appears normal"]
}

MITRE_MAPPING = {
    "BRUTE_FORCE": {"tactic": "Credential Access", "technique": "T1110.001"},
    "DDOS": {"tactic": "Impact", "technique": "T1498"},
    "UNAUTHORIZED_ACCESS": {"tactic": "Initial Access", "technique": "T1078"},
    "SUSPICIOUS_IP": {"tactic": "Command and Control", "technique": "T1071"},
    "MALWARE": {"tactic": "Execution", "technique": "T1059"},
    "BENIGN": {"tactic": None, "technique": None}
}

# Global model
model = None

def train_model():
    from sklearn.ensemble import RandomForestClassifier
    import numpy as np

    np.random.seed(42)
    n = 5000
    X_list = []
    y_list = []

    # BENIGN - normal traffic
    n_benign = 2000
    X_list.append(np.column_stack([
        np.random.uniform(1000, 100000, n_benign),   # flow_duration
        np.random.uniform(10, 200, n_benign),         # total_fwd_packets
        np.random.uniform(10, 200, n_benign),         # total_bwd_packets
        np.random.uniform(1000, 50000, n_benign),     # fwd_length
        np.random.uniform(1000, 50000, n_benign),     # bwd_length
        np.random.uniform(100, 1500, n_benign),       # fwd_max
        np.random.uniform(40, 100, n_benign),         # fwd_min
        np.random.uniform(100, 800, n_benign),        # fwd_mean
        np.random.uniform(100, 1500, n_benign),       # bwd_max
        np.random.uniform(40, 100, n_benign),         # bwd_min
        np.random.uniform(1000, 50000, n_benign),     # flow_bytes_s
        np.random.uniform(10, 500, n_benign),         # flow_pkts_s
        np.random.uniform(1000, 100000, n_benign),    # iat_mean
        np.random.uniform(100, 10000, n_benign),      # iat_std
        np.random.uniform(5000, 500000, n_benign),    # iat_max
        np.random.uniform(100, 5000, n_benign),       # iat_min
        np.random.uniform(10000, 1000000, n_benign),  # fwd_iat_total
        np.random.uniform(10000, 1000000, n_benign),  # bwd_iat_total
        np.random.uniform(20, 60, n_benign),          # fwd_header
        np.random.uniform(20, 60, n_benign),          # bwd_header
    ]))
    y_list.extend([0] * n_benign)  # BENIGN

    # BRUTE_FORCE - many small packets, high rate
    n_bf = 600
    X_list.append(np.column_stack([
        np.random.uniform(100, 5000, n_bf),           # short flows
        np.random.uniform(100, 500, n_bf),            # many fwd packets
        np.random.uniform(1, 5, n_bf),                # few bwd packets
        np.random.uniform(5000, 20000, n_bf),         # fwd_length
        np.random.uniform(100, 500, n_bf),            # bwd_length
        np.random.uniform(40, 100, n_bf),
        np.random.uniform(40, 80, n_bf),
        np.random.uniform(40, 90, n_bf),              # small packets
        np.random.uniform(40, 100, n_bf),
        np.random.uniform(20, 60, n_bf),
        np.random.uniform(100000, 500000, n_bf),      # high flow rate
        np.random.uniform(1000, 5000, n_bf),          # high pkt rate
        np.random.uniform(10, 500, n_bf),             # low iat
        np.random.uniform(5, 50, n_bf),
        np.random.uniform(100, 2000, n_bf),
        np.random.uniform(5, 100, n_bf),
        np.random.uniform(500, 5000, n_bf),
        np.random.uniform(100, 1000, n_bf),
        np.random.uniform(20, 40, n_bf),
        np.random.uniform(20, 40, n_bf),
    ]))
    y_list.extend([1] * n_bf)  # BRUTE_FORCE

    # DDOS - huge bytes, very high rates
    n_ddos = 600
    X_list.append(np.column_stack([
        np.random.uniform(500000, 5000000, n_ddos),   # very long flows
        np.random.uniform(1000, 10000, n_ddos),       # huge fwd packets
        np.random.uniform(1, 10, n_ddos),             # few bwd
        np.random.uniform(500000, 5000000, n_ddos),   # huge lengths
        np.random.uniform(100, 1000, n_ddos),
        np.random.uniform(1400, 1500, n_ddos),        # max size packets
        np.random.uniform(1400, 1500, n_ddos),
        np.random.uniform(1400, 1500, n_ddos),
        np.random.uniform(100, 200, n_ddos),
        np.random.uniform(50, 100, n_ddos),
        np.random.uniform(1000000, 10000000, n_ddos), # massive flow rate
        np.random.uniform(5000, 50000, n_ddos),       # massive pkt rate
        np.random.uniform(1, 100, n_ddos),            # very low iat
        np.random.uniform(1, 20, n_ddos),
        np.random.uniform(10, 500, n_ddos),
        np.random.uniform(1, 20, n_ddos),
        np.random.uniform(100, 1000, n_ddos),
        np.random.uniform(50, 500, n_ddos),
        np.random.uniform(20, 40, n_ddos),
        np.random.uniform(20, 40, n_ddos),
    ]))
    y_list.extend([2] * n_ddos)  # DDOS

    # MALWARE - unusual patterns
    n_malware = 600
    X_list.append(np.column_stack([
        np.random.uniform(10000, 300000, n_malware),
        np.random.uniform(5, 50, n_malware),
        np.random.uniform(5, 50, n_malware),
        np.random.uniform(500, 10000, n_malware),
        np.random.uniform(100000, 1000000, n_malware), # large bwd (exfil)
        np.random.uniform(100, 1500, n_malware),
        np.random.uniform(40, 100, n_malware),
        np.random.uniform(200, 800, n_malware),
        np.random.uniform(1000, 1500, n_malware),     # large bwd packets
        np.random.uniform(800, 1400, n_malware),
        np.random.uniform(5000, 100000, n_malware),
        np.random.uniform(5, 100, n_malware),
        np.random.uniform(50000, 500000, n_malware),  # high iat
        np.random.uniform(10000, 100000, n_malware),
        np.random.uniform(100000, 1000000, n_malware),
        np.random.uniform(1000, 10000, n_malware),
        np.random.uniform(100000, 5000000, n_malware),
        np.random.uniform(500000, 10000000, n_malware),
        np.random.uniform(20, 80, n_malware),
        np.random.uniform(20, 80, n_malware),
    ]))
    y_list.extend([3] * n_malware)  # MALWARE

    # SUSPICIOUS_IP - varied
    n_susp = 600
    X_list.append(np.column_stack([
        np.random.uniform(500, 50000, n_susp),
        np.random.uniform(1, 30, n_susp),
        np.random.uniform(1, 30, n_susp),
        np.random.uniform(100, 5000, n_susp),
        np.random.uniform(100, 5000, n_susp),
        np.random.uniform(40, 200, n_susp),
        np.random.uniform(20, 100, n_susp),
        np.random.uniform(40, 150, n_susp),
        np.random.uniform(40, 200, n_susp),
        np.random.uniform(20, 80, n_susp),
        np.random.uniform(500, 20000, n_susp),
        np.random.uniform(2, 60, n_susp),
        np.random.uniform(500, 50000, n_susp),
        np.random.uniform(100, 10000, n_susp),
        np.random.uniform(1000, 100000, n_susp),
        np.random.uniform(50, 5000, n_susp),
        np.random.uniform(1000, 100000, n_susp),
        np.random.uniform(1000, 100000, n_susp),
        np.random.uniform(20, 60, n_susp),
        np.random.uniform(20, 60, n_susp),
    ]))
    y_list.extend([4] * n_susp)  # SUSPICIOUS_IP

    # UNAUTHORIZED_ACCESS - short, failed flows
    n_unauth = 600
    X_list.append(np.column_stack([
        np.random.uniform(100, 3000, n_unauth),
        np.random.uniform(2, 20, n_unauth),
        np.random.uniform(2, 15, n_unauth),
        np.random.uniform(100, 2000, n_unauth),
        np.random.uniform(100, 1000, n_unauth),
        np.random.uniform(40, 200, n_unauth),
        np.random.uniform(20, 80, n_unauth),
        np.random.uniform(40, 150, n_unauth),
        np.random.uniform(40, 200, n_unauth),
        np.random.uniform(20, 80, n_unauth),
        np.random.uniform(200, 10000, n_unauth),
        np.random.uniform(1, 50, n_unauth),
        np.random.uniform(100, 10000, n_unauth),
        np.random.uniform(50, 5000, n_unauth),
        np.random.uniform(500, 30000, n_unauth),
        np.random.uniform(20, 2000, n_unauth),
        np.random.uniform(500, 30000, n_unauth),
        np.random.uniform(200, 10000, n_unauth),
        np.random.uniform(20, 40, n_unauth),
        np.random.uniform(20, 40, n_unauth),
    ]))
    y_list.extend([5] * n_unauth)  # UNAUTHORIZED_ACCESS

    X = np.vstack(X_list)
    y = np.array(y_list)

    # Shuffle
    idx = np.random.permutation(len(X))
    X, y = X[idx], y[idx]

    from sklearn.model_selection import train_test_split
    from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score

    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

    clf = RandomForestClassifier(n_estimators=100, max_depth=15, random_state=42, n_jobs=-1)
    clf.fit(X_train, y_train)

    y_pred = clf.predict(X_test)

    # Compute metrics on evaluation partition
    metrics = {
        "accuracy": round(float(accuracy_score(y_test, y_pred)), 4),
        "precision": round(float(precision_score(y_test, y_pred, average="weighted")), 4),
        "recall": round(float(recall_score(y_test, y_pred, average="weighted")), 4),
        "f1Score": round(float(f1_score(y_test, y_pred, average="weighted")), 4)
    }

    return clf, metrics

# Global model & metrics variables
model = None
model_metrics = {}

@app.on_event("startup")
async def startup_event():
    global model, model_metrics
    print("[CyberShield ML] Training Random Forest model with train-test partitions...")
    model, model_metrics = train_model()
    print(f"[CyberShield ML] Model trained successfully. Evaluation metrics: {model_metrics}")

class PredictionRequest(BaseModel):
    flow_duration: float = 50000.0
    total_fwd_packets: float = 50.0
    total_backward_packets: float = 50.0
    total_length_of_fwd_packets: float = 10000.0
    total_length_of_bwd_packets: float = 10000.0
    fwd_packet_length_max: float = 500.0
    fwd_packet_length_min: float = 60.0
    fwd_packet_length_mean: float = 200.0
    bwd_packet_length_max: float = 500.0
    bwd_packet_length_min: float = 60.0
    flow_bytes_s: float = 10000.0
    flow_packets_s: float = 100.0
    flow_iat_mean: float = 5000.0
    flow_iat_std: float = 1000.0
    flow_iat_max: float = 20000.0
    flow_iat_min: float = 500.0
    fwd_iat_total: float = 100000.0
    bwd_iat_total: float = 100000.0
    fwd_header_length: float = 40.0
    bwd_header_length: float = 40.0
    source_ip: Optional[str] = None

class PredictionResponse(BaseModel):
    predicted_class: str
    confidence: float
    confidence_percent: float
    all_probabilities: Dict[str, float]
    severity: str
    recommendations: list
    mitre_tactic: Optional[str]
    mitre_technique: Optional[str]
    timestamp: str

def get_severity(threat_class: str, confidence: float) -> str:
    if threat_class == "BENIGN":
        return "INFORMATIONAL"
    if confidence >= 0.92:
        return "CRITICAL"
    if confidence >= 0.80:
        return "HIGH"
    if confidence >= 0.65:
        return "MEDIUM"
    return "LOW"

@app.post("/predict", response_model=PredictionResponse)
async def predict_threat(request: PredictionRequest):
    features = np.array([[
        request.flow_duration, request.total_fwd_packets,
        request.total_backward_packets, request.total_length_of_fwd_packets,
        request.total_length_of_bwd_packets, request.fwd_packet_length_max,
        request.fwd_packet_length_min, request.fwd_packet_length_mean,
        request.bwd_packet_length_max, request.bwd_packet_length_min,
        request.flow_bytes_s, request.flow_packets_s,
        request.flow_iat_mean, request.flow_iat_std, request.flow_iat_max,
        request.flow_iat_min, request.fwd_iat_total, request.bwd_iat_total,
        request.fwd_header_length, request.bwd_header_length
    ]])
    proba = model.predict_proba(features)[0]
    predicted_idx = int(np.argmax(proba))
    predicted_class = CLASSES[predicted_idx]
    confidence = float(proba[predicted_idx])
    all_probs = {CLASSES[i]: round(float(p), 4) for i, p in enumerate(proba)}
    mitre = MITRE_MAPPING.get(predicted_class, {})
    return PredictionResponse(
        predicted_class=predicted_class,
        confidence=confidence,
        confidence_percent=round(confidence * 100, 2),
        all_probabilities=all_probs,
        severity=get_severity(predicted_class, confidence),
        recommendations=RECOMMENDATIONS.get(predicted_class, []),
        mitre_tactic=mitre.get("tactic"),
        mitre_technique=mitre.get("technique"),
        timestamp=datetime.utcnow().isoformat() + "Z"
    )

@app.get("/health")
async def health():
    return {
        "status": "healthy",
        "model_loaded": model is not None,
        "version": "1.0.0",
        "classes": CLASSES
    }

@app.get("/model-info")
async def model_info():
    return {
        "model_type": "Random Forest Classifier",
        "n_estimators": 100,
        "features": 20,
        "classes": CLASSES,
        "dataset": "Synthetic CICIDS2017-style data",
        "training_samples": 5000
    }

@app.get("/metrics")
async def get_model_metrics():
    return model_metrics

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
