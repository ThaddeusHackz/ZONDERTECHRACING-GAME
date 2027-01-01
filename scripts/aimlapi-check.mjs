// One-off connectivity check for AI/ML API (OpenAI-compatible).
// Run: node --env-file=.env scripts/aimlapi-check.mjs [model-id]
const base = 'https://api.aimlapi.com/v1';
const key = process.env.AIMLAPI_API_KEY;
if (!key) throw new Error('Set AIMLAPI_API_KEY in .env');
const model = process.argv[2] || 'alibaba/qwen3.7-max';

const list = await fetch(`${base}/models`).then(r => r.json());
const ids = (list.data || []).map(m => m.id);
console.log(`models listed: ${ids.length}; ${model} ${ids.includes(model) ? 'is listed' : 'is NOT listed'}`);

const res = await fetch(`${base}/chat/completions`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ model, max_tokens: 200, messages: [{ role: 'user', content: 'Reply with one short sentence confirming you are reachable.' }] }),
});
console.log('HTTP', res.status);
console.log((await res.text()).slice(0, 2000));
