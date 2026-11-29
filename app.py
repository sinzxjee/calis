from __future__ import annotations

import json
import os
from datetime import datetime
from pathlib import Path
from flask import Flask, jsonify, render_template, request, send_from_directory

ROOT = Path(__file__).resolve().parent
DATA_FILE = ROOT / "workouts.json"
app = Flask(__name__, static_folder="static", template_folder="templates")


def load_workouts():
    if not DATA_FILE.exists():
        return []
    try:
        return json.loads(DATA_FILE.read_text(encoding="utf-8"))
    except (json.JSONDecodeError, OSError):
        return []


def save_workouts(items):
    DATA_FILE.write_text(json.dumps(items, ensure_ascii=False, indent=2), encoding="utf-8")


@app.get("/")
def home():
    return render_template("index.html")


@app.get("/manifest.webmanifest")
def manifest():
    return send_from_directory(ROOT / "static", "manifest.webmanifest", mimetype="application/manifest+json")


@app.get("/sw.js")
def service_worker():
    return send_from_directory(ROOT, "sw.js", mimetype="application/javascript")


@app.get("/api/workouts")
def get_workouts():
    return jsonify(load_workouts())


@app.post("/api/workouts")
def add_workout():
    data = request.get_json(silent=True) or {}
    if not data.get("date") or not data.get("session"):
        return jsonify({"error": "Vui lòng chọn ngày và buổi tập."}), 400
    try:
        duration = max(0, min(int(data.get("duration", 0)), 180))
        pain_level = max(0, min(int(data.get("pain_level", 0)), 10))
    except (TypeError, ValueError):
        return jsonify({"error": "Thời lượng và mức đau phải là số."}), 400
    item = {
        "id": datetime.now().strftime("%Y%m%d%H%M%S%f"),
        "date": str(data["date"])[:10],
        "session": str(data["session"])[:20],
        "duration": duration,
        "exercises": str(data.get("exercises", ""))[:2000],
        "pain": str(data.get("pain", "none"))[:50],
        "pain_level": pain_level,
        "notes": str(data.get("notes", ""))[:1000],
    }
    workouts = load_workouts()
    workouts.insert(0, item)
    save_workouts(workouts[:200])
    return jsonify(item), 201


@app.delete("/api/workouts/<workout_id>")
def delete_workout(workout_id):
    workouts = load_workouts()
    updated = [item for item in workouts if item.get("id") != workout_id]
    if len(updated) == len(workouts):
        return jsonify({"error": "Không tìm thấy buổi tập."}), 404
    save_workouts(updated)
    return "", 204


@app.post("/api/chat-update")
def chat_update():
    """Create a ready-to-paste update; direct ChatGPT conversation posting is unavailable."""
    data = request.get_json(silent=True) or {}
    try:
        duration = max(0, min(int(data.get("duration", 0)), 180))
        pain_level = max(0, min(int(data.get("pain_level", 0)), 10))
    except (TypeError, ValueError):
        return jsonify({"error": "Thời lượng và mức đau phải là số."}), 400
    pain = str(data.get("pain", "none"))[:50]
    pain_summary = "Không đau/khó chịu" if pain == "none" else f"{pain} (mức {pain_level}/10)"
    lines = [
        f"Báo cáo tập calisthenics — {str(data.get('date', ''))[:10]}",
        f"Buổi: {str(data.get('session', ''))[:20]} | Thời lượng: {duration} phút",
        f"Bài tập: {str(data.get('exercises', 'Chưa ghi'))[:2000] or 'Chưa ghi'}",
        f"Đau/khó chịu: {pain_summary}",
        f"Ghi chú: {str(data.get('notes', 'Không có'))[:1000] or 'Không có'}",
        "Hãy dùng báo cáo này để cập nhật tiến trình của tôi trong chính cuộc trò chuyện này. Phản hồi ngắn về buổi tập và gợi ý buổi kế tiếp dựa trên nhật ký, kỹ thuật và cảm giác cơ thể. Chỉ tăng độ khó từ từ khi tập ổn và không đau tăng; nếu có đau, ưu tiên nghỉ hoặc điều chỉnh, không chẩn đoán.",
    ]
    return jsonify({"message": "\n".join(lines)})


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=int(os.environ.get("PORT", "5000")), debug=False)

