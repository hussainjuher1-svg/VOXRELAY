// Bidirectional AI provider adapter with automatic Gemini <-> Groq circuit-breaker failover.
// Never uses legacy ANTHROPIC_API_KEY (see tests/assistant-no-provider.test.js).

const TRANSIENT_COOLDOWN_MS = 90_000;
const QUOTA_COOLDOWN_MS = 10 * 60_000;
const PROVIDER_TIMEOUT_MS = 12_000;

const circuit = {
  activePrimary: 'gemini',
  gemini: { openUntil: 0, failures: 0, lastReason: null, lastChangedAt: 0 },
  groq: { openUntil: 0, failures: 0, lastReason: null, lastChangedAt: 0 },
};

function readGeminiConfig() {
  const apiKey = String(process.env.GEMINI_API_KEY || '').trim();
  const model = String(process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim() || 'gemini-3.5-flash-lite';
  return { name: 'gemini', apiKey, model };
}

function readGroqConfig() {
  const apiKey = String(process.env.GROQ_API_KEY || '').trim();
  const model = String(process.env.GROQ_MODEL || 'qwen/qwen3.8-27b').trim() || 'qwen/qwen3.8-27b';
  return { name: 'groq', apiKey, model };
}

function isQuotaOrCreditError(status, message) {
  const msg = String(message || '').toLowerCase();
  if (status === 402) return true;
  if (status === 401 || status === 403) {
    return /quota|credit|billing|exhaust|exceeded|key|permission/.test(msg);
  }
  if (status === 429) {
    return /quota|credit|limit|exhaust|daily|monthly|insufficient|exceeded/.test(msg);
  }
  return /insufficient.*quota|credit.*exhaust|exceeded.*quota|resource_exhausted/.test(msg);
}

function tripCircuit(providerName, reason, isQuota) {
  const now = Date.now();
  const entry = circuit[providerName];
  if (!entry) return;
  const cooldown = isQuota ? QUOTA_COOLDOWN_MS : TRANSIENT_COOLDOWN_MS;
  entry.failures += 1;
  entry.lastReason = reason;
  entry.lastChangedAt = now;
  entry.openUntil = now + cooldown;
  const peer = providerName === 'gemini' ? 'groq' : 'gemini';
  circuit.activePrimary = peer;
}

function recordSuccess(providerName) {
  const entry = circuit[providerName];
  if (!entry) return;
  entry.failures = 0;
  entry.lastReason = null;
  entry.openUntil = 0;
  entry.lastChangedAt = Date.now();
  circuit.activePrimary = providerName;
}

function isProviderHealthy(providerName, now = Date.now()) {
  const entry = circuit[providerName];
  if (!entry) return false;
  return entry.openUntil <= now;
}

export function resetAiCircuitForTests() {
  circuit.activePrimary = 'gemini';
  circuit.gemini = { openUntil: 0, failures: 0, lastReason: null, lastChangedAt: 0 };
  circuit.groq = { openUntil: 0, failures: 0, lastReason: null, lastChangedAt: 0 };
}

export function getAiCircuitStatus() {
  const now = Date.now();
  const gem = readGeminiConfig();
  const grq = readGroqConfig();
  return {
    activePrimary: circuit.activePrimary,
    providers: {
      gemini: {
        configured: Boolean(gem.apiKey),
        model: gem.model,
        healthy: Boolean(gem.apiKey) && isProviderHealthy('gemini', now),
        openUntil: circuit.gemini.openUntil > now ? new Date(circuit.gemini.openUntil).toISOString() : null,
        lastReason: circuit.gemini.lastReason,
      },
      groq: {
        configured: Boolean(grq.apiKey),
        model: grq.model,
        healthy: Boolean(grq.apiKey) && isProviderHealthy('groq', now),
        openUntil: circuit.groq.openUntil > now ? new Date(circuit.groq.openUntil).toISOString() : null,
        lastReason: circuit.groq.lastReason,
      },
    },
  };
}

function normalizeHistoryForGemini(history = [], currentPrompt) {
  const turns = [];
  for (const item of Array.isArray(history) ? history : []) {
    const role = item?.role === 'assistant' ? 'model' : item?.role === 'user' ? 'user' : null;
    const text = typeof item?.text === 'string' ? item.text.trim() : '';
    if (!role || !text) continue;
    // Gemini expects conversation contents to begin with a user turn.
    if (turns.length === 0 && role === 'model') continue;
    const prev = turns[turns.length - 1];
    if (prev && prev.role === role) {
      prev.parts[0].text = `${prev.parts[0].text}\n\n${text}`;
    } else {
      turns.push({ role, parts: [{ text }] });
    }
  }
  const prev = turns[turns.length - 1];
  if (prev && prev.role === 'user') {
    prev.parts[0].text = `${prev.parts[0].text}\n\n${currentPrompt}`;
  } else {
    turns.push({ role: 'user', parts: [{ text: currentPrompt }] });
  }
  return turns;
}

async function callGemini({ apiKey, model, systemPrompt, userPrompt, history = [], temperature, maxTokens }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PROVIDER_TIMEOUT_MS);
  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: normalizeHistoryForGemini(history, userPrompt),
        generationConfig: {
          temperature,
          maxOutputTokens: maxTokens,
        },
      }),
      signal: controller.signal,
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = payload?.error?.message || `HTTP ${res.status}`;
      const err = new Error(msg);
      err.status = res.status;
      err.isQuota = isQuotaOrCreditError(res.status, msg);
      throw err;
    }
    const text = (payload?.candidates?.[0]?.content?.parts || [])
      .map((p) => (typeof p?.text === 'string' ? p.text : ''))
      .join('')
      .trim();
    if (!text) {
      const err = new Error('Empty response from Gemini');
      err.status = 502;
      throw err;
    }
    return text;
  } finally {
    clearTimeout(timer);
  }
}

function normalizeHistoryForGroq(history = [], currentPrompt) {
  const msgs = [];
  for (const item of Array.isArray(history) ? history : []) {
    const role = item?.role === 'assistant' ? 'assistant' : item?.role === 'user' ? 'user' : null;
    const content = typeof item?.text === 'string' ? item.text.trim() : '';
    if (!role || !content) continue;
    msgs.push({ role, content });
  }
  msgs.push({ role: 'user', content: currentPrompt });
  return msgs;
}

async function callGroq({ apiKey, model, systemPrompt, userPrompt, history = [], temperature, maxTokens }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PROVIDER_TIMEOUT_MS);
  try {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          ...normalizeHistoryForGroq(history, userPrompt),
        ],
        temperature,
        max_tokens: maxTokens,
      }),
      signal: controller.signal,
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = payload?.error?.message || `HTTP ${res.status}`;
      const err = new Error(msg);
      err.status = res.status;
      err.isQuota = isQuotaOrCreditError(res.status, msg);
      throw err;
    }
    const rawText = String(payload?.choices?.[0]?.message?.content || '');
    const text = rawText.replace(/<think>[\s\S]*?<\/think>\s*/gi, '').trim();
    if (!text) {
      const err = new Error('Empty response from Groq');
      err.status = 502;
      throw err;
    }
    return text;
  } finally {
    clearTimeout(timer);
  }
}

function getOrderedCandidates() {
  const now = Date.now();
  const configs = {
    gemini: readGeminiConfig(),
    groq: readGroqConfig(),
  };
  const order = circuit.activePrimary === 'groq' ? ['groq', 'gemini'] : ['gemini', 'groq'];
  const configured = order.filter((name) => Boolean(configs[name].apiKey));
  if (configured.length === 0) return [];

  // Healthy providers first, then cooldown-expired / half-open probe, then open fallback if peer also failed
  const healthy = configured.filter((name) => isProviderHealthy(name, now));
  const cooling = configured.filter((name) => !isProviderHealthy(name, now));
  return [...healthy, ...cooling].map((name) => configs[name]);
}

const WHISPER_SILENCE_GHOST_RE = /^(?:\[silence\]|thank\s*you[.!]*|thanks\s+for\s+watching[.!]*|you[.!]*|bye[.!]*|subtitle[sd]?\s+by.*|\.+|,+|\s*)$/i;

function isValidSpeechText(raw) {
  const txt = String(raw || '').trim();
  if (!txt || txt.length < 2) return false;
  if (WHISPER_SILENCE_GHOST_RE.test(txt)) return false;
  return true;
}

async function callGroqWhisper({ apiKey, audioBase64, mimeType = 'audio/webm', promptHint = '' }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PROVIDER_TIMEOUT_MS);
  try {
    const cleanMime = String(mimeType || 'audio/webm').split(';')[0].trim() || 'audio/webm';
    const ext = cleanMime.includes('ogg') ? 'ogg' : cleanMime.includes('mp4') ? 'mp4' : cleanMime.includes('wav') ? 'wav' : 'webm';
    const form = new FormData();
    const bytes = Buffer.from(audioBase64, 'base64');
    form.append('file', new Blob([bytes], { type: cleanMime }), `clip.${ext}`);
    form.append('model', 'whisper-large-v3-turbo');
    form.append('response_format', 'verbose_json');
    form.append('temperature', '0');
    if (promptHint) {
      form.append('prompt', String(promptHint).slice(0, 400));
    }
    const res = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}` },
      body: form,
      signal: controller.signal,
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = payload?.error?.message || `HTTP ${res.status}`;
      const err = new Error(msg);
      err.status = res.status;
      err.isQuota = isQuotaOrCreditError(res.status, msg);
      throw err;
    }
    const segments = Array.isArray(payload?.segments) ? payload.segments : [];
    const avgNoSpeech = segments.length
      ? segments.reduce((acc, s) => acc + Number(s?.no_speech_prob || 0), 0) / segments.length
      : 0;
    const text = String(payload?.text || '').trim();
    if (avgNoSpeech > 0.78 || !isValidSpeechText(text)) {
      return '';
    }
    return text;
  } finally {
    clearTimeout(timer);
  }
}

async function callGeminiAudio({ apiKey, model, audioBase64, mimeType = 'audio/webm', promptHint = '' }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PROVIDER_TIMEOUT_MS);
  try {
    const cleanMime = String(mimeType || 'audio/webm').split(';')[0].trim() || 'audio/webm';
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const instruction = [
      'Transcribe ONLY clear human speech from this short audio clip verbatim in its original spoken language(s).',
      'If the clip is silence, static, breathing, or unintelligible background noise with no speech, reply with EXACTLY `[SILENCE]` and nothing else.',
      'Never translate, never summarize, and never invent words.',
      promptHint ? `Domain vocabulary hints (preserve exact spelling if heard): ${String(promptHint).slice(0, 300)}` : '',
    ].filter(Boolean).join('\n');
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [
              { text: instruction },
              { inlineData: { mimeType: cleanMime, data: audioBase64 } },
            ],
          },
        ],
        generationConfig: { temperature: 0, maxOutputTokens: 320 },
      }),
      signal: controller.signal,
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = payload?.error?.message || `HTTP ${res.status}`;
      const err = new Error(msg);
      err.status = res.status;
      err.isQuota = isQuotaOrCreditError(res.status, msg);
      throw err;
    }
    const text = (payload?.candidates?.[0]?.content?.parts || [])
      .map((p) => (typeof p?.text === 'string' ? p.text : ''))
      .join('')
      .trim();
    return isValidSpeechText(text) ? text : '';
  } finally {
    clearTimeout(timer);
  }
}

export function getAiAdapter() {
  const candidates = getOrderedCandidates();
  if (candidates.length === 0) {
    return Object.freeze({
      enabled: false,
      provider: 'none',
      async complete() {
        throw new Error('No AI provider is configured.');
      },
      async transcribeAudio() {
        throw new Error('No AI audio provider is configured.');
      },
    });
  }

  return Object.freeze({
    enabled: true,
    provider: candidates[0].name,
    async complete({ systemPrompt, userPrompt, history = [], temperature = 0.25, maxTokens = 650 }) {
      const ordered = getOrderedCandidates();
      if (ordered.length === 0) {
        throw new Error('No AI provider is configured.');
      }
      const errors = [];
      for (const cfg of ordered) {
        try {
          const text =
            cfg.name === 'gemini'
              ? await callGemini({ ...cfg, systemPrompt, userPrompt, history, temperature, maxTokens })
              : await callGroq({ ...cfg, systemPrompt, userPrompt, history, temperature, maxTokens });
          recordSuccess(cfg.name);
          return { text, provider: cfg.name, model: cfg.model };
        } catch (err) {
          const status = Number(err?.status || 0);
          const msg = err instanceof Error ? err.message : String(err);
          const quota = Boolean(err?.isQuota) || isQuotaOrCreditError(status, msg);
          tripCircuit(cfg.name, quota ? 'quota_exhausted' : status === 429 ? 'rate_limited' : 'upstream_error', quota);
          errors.push(`${cfg.name}:${status || 'err'}`);
        }
      }
      const agg = new Error(`All configured AI providers failed (${errors.join(', ')})`);
      agg.code = 'ai_unavailable';
      throw agg;
    },
    async transcribeAudio({ audioBase64, mimeType = 'audio/webm', promptHint = '' }) {
      const grq = readGroqConfig();
      const gem = readGeminiConfig();
      const sttOrder = [];
      if (grq.apiKey) sttOrder.push({ ...grq, sttModel: 'whisper-large-v3-turbo' });
      if (gem.apiKey) sttOrder.push({ ...gem, sttModel: gem.model });
      if (sttOrder.length === 0) {
        throw new Error('No AI audio provider is configured.');
      }
      const errors = [];
      for (const cfg of sttOrder) {
        try {
          const text =
            cfg.name === 'groq'
              ? await callGroqWhisper({ apiKey: cfg.apiKey, audioBase64, mimeType, promptHint })
              : await callGeminiAudio({ apiKey: cfg.apiKey, model: cfg.model, audioBase64, mimeType, promptHint });
          return { text, provider: cfg.name, model: cfg.sttModel };
        } catch (err) {
          const status = Number(err?.status || 0);
          errors.push(`${cfg.name}:${status || 'err'}`);
        }
      }
      const agg = new Error(`Audio transcription failed (${errors.join(', ')})`);
      agg.code = 'stt_unavailable';
      throw agg;
    },
  });
}
