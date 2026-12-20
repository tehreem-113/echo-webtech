const { GoogleGenAI } = require('@google/genai');

const MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const ai = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
  : null;

async function generateText({ systemInstruction, prompt, jsonMode = false }) {
  if (!ai) return { ok: false, text: null, model: 'fallback' };
  try {
    const response = await ai.models.generateContent({
      model: MODEL,
      contents: prompt,
      config: {
        systemInstruction,
        ...(jsonMode ? { responseMimeType: 'application/json' } : {})
      }
    });
    return { ok: true, text: response.text, model: MODEL };
  } catch (err) {
    console.error('[AI Service Error]:', err.message);
    return { ok: false, text: null, model: 'fallback' };
  }
}

async function classifyReview(comment, rating) {
  const res = await generateText({
    systemInstruction: 'Classify a K-pop concert review. Return strict JSON: {"sentiment":"Positive|Mixed|Negative","tags":["tag1","tag2"],"moderationFlag":false}. Max 3 short tags.',
    prompt: `Rating: ${rating}/5\nReview: ${comment}`,
    jsonMode: true
  });
  if (!res.ok) {
    const fallback = rating >= 4 ? 'Positive' : rating === 3 ? 'Mixed' : 'Negative';
    return { sentiment: fallback, tags: [], moderationFlag: false };
  }
  try { return JSON.parse(res.text); }
  catch { return { sentiment: rating >= 4 ? 'Positive' : 'Mixed', tags: [], moderationFlag: false }; }
}

module.exports = { generateText, classifyReview, MODEL };