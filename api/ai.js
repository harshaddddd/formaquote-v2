// api/ai.js — Vercel serverless AI proxy (plain fetch, no SDK, GEMINI_API_KEY read on server only) (§0.4, §11.4).

const DEFAULT_FAST_MODEL = 'gemini-3.5-flash-lite';
const DEFAULT_ACCURATE_MODEL = 'gemini-3.8-flash';
const RETIRED_MODEL_MAP = {
  'gemini-2.5-flash': DEFAULT_FAST_MODEL,
  'gemini-2.5-pro': DEFAULT_ACCURATE_MODEL,
  'gemini-2.0-flash': DEFAULT_FAST_MODEL,
  'gemini-2.0-flash-lite': DEFAULT_FAST_MODEL,
};

function resolveModel(name, fallback) {
  const clean = String(name || '').trim().replace(/^models\//, '');
  if (!clean) return fallback;
  return RETIRED_MODEL_MAP[clean] || clean;
}

const SYSTEM_PROMPTS = {
  plan_read: `You are an architectural floor plan reader for an Indian interior estimation app.
Rules:
1. Read ONLY what is drawn or written. Never invent rooms, quantities, or prices.
2. Read printed dimensions first and convert all lengths to decimal feet.
3. If a room has no printed dimensions, estimate from standard 3 ft doors and set dimsSource: "estimated" and confidence: "low".
4. North is the top of the image unless a north arrow indicates otherwise.
5. Reply with STRICT JSON ONLY matching this schema:
{
  "visualTranscription": "plain-English summary of what was seen",
  "handwrittenNotes": [{ "text": "exact note", "target": "room type or name" }],
  "planInfo": { "units": "ft|m|mm|unknown", "bhkGuess": "3BHK", "overallConfidence": "high|medium|low" },
  "rooms": [{
    "id": "r1",
    "name": "Kitchen",
    "type": "kitchen|master|bedroom|kids|guest|living|dining|foyer|puja|study|bathroom|balcony|utility|other",
    "widthFt": 10.5,
    "lengthFt": 12,
    "areaSqft": null,
    "dimsSource": "printed|estimated",
    "confidence": "high|medium|low",
    "ceilingHeightFt": null,
    "walls": [{ "side": "N|E|S|W", "lengthFt": 12, "openings": [{ "kind": "door|window|arch|balcony-door", "offsetFt": 2, "widthFt": 3 }] }],
    "kitchen": { "layoutGuess": "straight|L|U|parallel|island|unknown", "runs": [{ "label": "A", "side": "N", "lengthFt": 10 }] },
    "notes": ""
  }],
  "warnings": []
}`,

  brief_extract: `Extract interior brief preferences from the client's raw notes.
Never guess anything not stated. Include an exact verbatim "evidence" quote for each suggestion.
Reply with STRICT JSON ONLY:
{
  "suggestions": [
    { "field": "bhk|propertyStatus|tier|hardware|scope|ceilingFt|kitchenLayout|countertopStone|wardrobeDoors|notes", "label": "Human label", "value": "extracted value", "evidence": "verbatim quote from notes" }
  ]
}`,

  whatsapp_message: `Write a short, polite, clear WhatsApp cover message for an Indian interior quotation from Mak Tech Kitchen (Pune). Keep it crisp with no emoji spam.
Reply with STRICT JSON ONLY:
{ "message": "text" }`,
};

function stripFences(raw) {
  let s = String(raw || '').trim();
  s = s.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  const firstBrace = s.indexOf('{');
  const lastBrace = s.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    s = s.slice(firstBrace, lastBrace + 1);
  }
  return s;
}

async function callGemini(apiKey, model, systemText, userParts, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemText }] },
        contents: [{ role: 'user', parts: userParts }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!res.ok) {
      const errTxt = await res.text().catch(() => '');
      let cleanMsg = errTxt.slice(0, 200);
      try {
        const parsedErr = JSON.parse(errTxt);
        if (parsedErr?.error?.message) cleanMsg = parsedErr.error.message;
      } catch {
        // Keep raw slice
      }
      throw new Error(`Gemini HTTP ${res.status}: ${cleanMsg}`);
    }

    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
    if (!text) throw new Error('Empty response from Gemini');
    const cleaned = stripFences(text);
    return JSON.parse(cleaned);
  } finally {
    clearTimeout(timer);
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const { task, payload = {}, models = {}, apiKey: clientKey } = body;

    if (!SYSTEM_PROMPTS[task]) {
      return res.status(400).json({ ok: false, error: `Unsupported AI task: ${task}` });
    }

    const apiKey =
      (typeof clientKey === 'string' && clientKey.trim()) ||
      (process.env.GEMINI_API_KEY || '').trim();
    if (!apiKey) {
      return res.status(400).json({
        ok: false,
        error:
          'No Gemini API key configured. Set GEMINI_API_KEY on the server or add an optional key in Settings → AI and Data, or use manual entry / sample fixture.',
      });
    }

    const userParts = [];
    if (task === 'plan_read') {
      const files = Array.isArray(payload.files) ? payload.files : [];
      userParts.push({
        text: `Analyze these floor plan images / notes and return strict JSON.\nContext: ${JSON.stringify(
          payload.context || {}
        )}`,
      });
      for (const f of files.slice(0, 8)) {
        if (f.caption) userParts.push({ text: `File (${f.category || 'plan'}): ${f.caption}` });
        if (f.textContent) userParts.push({ text: String(f.textContent).slice(0, 8000) });
        if (f.base64 && f.mimeType) {
          userParts.push({ inlineData: { mimeType: f.mimeType, data: f.base64 } });
        }
      }
    } else if (task === 'brief_extract') {
      userParts.push({ text: `Client notes:\n${String(payload.notes || '')}` });
    } else if (task === 'whatsapp_message') {
      userParts.push({ text: `Quotation summary:\n${JSON.stringify(payload)}` });
    }

    const fastModel = resolveModel(models.fast, DEFAULT_FAST_MODEL);
    const accurateModel = resolveModel(models.accurate, DEFAULT_ACCURATE_MODEL);
    const primaryModel = task === 'plan_read' ? accurateModel : fastModel;
    const fallbackModel = fastModel;

    const chain =
      primaryModel === fallbackModel
        ? [{ model: primaryModel, timeout: 15000 }]
        : [
            { model: primaryModel, timeout: 15000 },
            { model: fallbackModel, timeout: 8000 },
          ];

    let lastErr = null;
    for (const step of chain) {
      try {
        const parsed = await callGemini(
          apiKey,
          step.model,
          SYSTEM_PROMPTS[task],
          userParts,
          step.timeout
        );
        return res.status(200).json({ ok: true, model: step.model, data: parsed });
      } catch (err) {
        lastErr = err;
      }
    }

    return res.status(502).json({
      ok: false,
      error: lastErr?.message || 'AI model failed to respond cleanly.',
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err?.message || 'Internal AI proxy error' });
  }
}
