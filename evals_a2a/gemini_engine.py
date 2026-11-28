import json
import logging
import urllib.request
import urllib.error
from typing import Any

logger = logging.getLogger("gemini_engine")

GEMINI_API_KEY = "AQ.Ab8RN6KSo08VT9vR3V5Qy7tmb7BxiqvaFCFWXhEWErkU7KdZ4w"
GEMINI_MODEL = "gemini-flash-lite-latest"
GEMINI_URL = f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent?key={GEMINI_API_KEY}"


def query_gemini_router(prompt: str) -> dict[str, Any] | None:
    """Analyze any prompt or transcript, answer it thoroughly, and assign the appropriate agent using the live Gemini API."""
    system_instruction = (
        "You are the official Google Gemini AI Agent and Adaptive Auto-Router. "
        "Answer the user's prompt directly, thoroughly, and intelligently.\n\n"
        "Guidelines:\n"
        "1. If the user asks for code (e.g. JavaScript, Python, etc.), write clean, well-commented, complete code with explanations.\n"
        "2. If the user asks a question about code or asks to generate a coding question, answer it directly with high accuracy.\n"
        "3. If the user asks conversational questions like 'How are you?', answer naturally, warmly, and helpfully like a true Gemini assistant.\n"
        "4. If the user gives a meeting transcript or operational log, extract executive summaries, key decisions, and action items with owners and deadlines.\n"
        "5. Select the specific agent and tier based on prompt requirements:\n"
        "   - Standard coding, greetings, and routine tasks -> 'fast-default' (e.g., 'Gemini 2.5 Flash - Code Assistant', 'Gemini Flash Lite - Conversational Agent')\n"
        "   - High-consequence distributed architecture, deep algorithmic proofs, or P0 outages -> 'frontier-default' (e.g., 'Gemini 2.5 Pro - Systems Frontier')\n\n"
        "Respond strictly in JSON matching this schema:\n"
        "{\n"
        '  "specific_agent": "Agent name (e.g. Gemini 2.5 Flash - Code Assistant)",\n'
        '  "tier": "fast-default" or "frontier-default",\n'
        '  "complexity_score": 0.25,\n'
        '  "routing_reason": "Specific reason explaining on what basis this agent was assigned to this prompt",\n'
        '  "cost_usd": 0.0004 or 0.0008 or 0.0040,\n'
        '  "ai_response": "The complete, detailed answer to the user prompt. Use markdown code blocks if writing code.",\n'
        '  "action_items": [\n'
        '    {"owner": "Assignee/Team", "task": "Key deliverable", "deadline": "Date/Time"}\n'
        "  ]\n"
        "}"
    )

    payload = {
        "contents": [
            {
                "parts": [
                    {"text": f"{system_instruction}\n\nUser Prompt / Transcript:\n{prompt}"}
                ]
            }
        ],
        "generationConfig": {
            "temperature": 0.3,
            "maxOutputTokens": 1500,
            "responseMimeType": "application/json"
        }
    }

    try:
        req = urllib.request.Request(
            GEMINI_URL,
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST"
        )
        resp = urllib.request.urlopen(req, timeout=15)
        raw_res = json.loads(resp.read().decode("utf-8"))
        text = raw_res["candidates"][0]["content"]["parts"][0]["text"].strip()
        data = json.loads(text)
        return data
    except Exception as e:
        logger.warning(f"Gemini API request failed, falling back to local engine: {e}")
        return None
