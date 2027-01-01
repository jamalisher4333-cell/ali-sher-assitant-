const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.static(__dirname));
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'index.html')));

// ---------- MongoDB ----------
let Chat = null;
if (process.env.MONGODB_URI) {
  mongoose.connect(process.env.MONGODB_URI)
    .then(() => console.log('MongoDB connected'))
    .catch(e => console.log('MongoDB error:', e.message));
  Chat = mongoose.model('Chat', new mongoose.Schema({
    sessionId: String, role: String, text: String, createdAt: { type: Date, default: Date.now }
  }));
}

// ---------- Fallback brain (works without API key) ----------
function fallback(qRaw) {
  const q = qRaw.toLowerCase();
  if (/(kya ha+l|kaisa hai|how are you|ha+l hai)/.test(q)) return 'Alhamdulillah, main bilkul theek hoon! Aap sunain, aap ka kya haal hai? Main aap ki kya madad kar sakta hoon?';
  if (/(salam|assalam|hello|hi\b)/.test(q)) return 'Wa Alaikum Assalam! Main Jaam AI hoon. Main aap ki kya madad kar sakta hoon?';
  if (/green earth/.test(q)) return '';
  if (/qualities/.test(q)) return 'Aik achay AI chatbot ki qualities: 1) Tez jawab 2) Sahi jawab 3) English, Roman Urdu, Urdu 4) Baat yaad rakhe 5) Dostana lehja 6) Voice 7) Asaan istemal 8) Khoobsurat design 9) Admin panel 10) Free, bina login.';
  if (/help|madad/.test(q)) return '';
  const m = q.match(/(-?\d+(?:\.\d+)?)\s*([+\-*/x])\s*(-?\d+(?:\.\d+)?)/);
  if (m) { const a=+m[1],b=+m[3]; const r=m[2]==='+'?a+b:m[2]==='-'?a-b:(m[2]==='*'||m[2]==='x')?a*b:a/b; return 'Jawab hai ' + r + '.'; }
  return '';
}

// ---------- Meta AI (Meta Model API, OpenAI-compatible) ----------
async function askMetaAI(history, message) {
  const key = process.env.MODEL_API_KEY;
  if (!key) return null;
  const res = await fetch('https://api.meta.ai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + key },
    body: JSON.stringify({
      model: process.env.MODEL_ID || 'muse-spark-1.3',
      messages: [
        { role: 'system', content: '' },
        ...history.slice(-10),
        { role: 'user', content: message }
      ]
    })
  });
  if (!res.ok) throw new Error('Meta AI API ' + res.status);
  const data = await res.json();
  return data.choices?.[0]?.message?.content || null;
}

app.post('/api/chat', async (req, res) => {
  const { sessionId = 'default', message = '' } = req.body || {};
  if (!message.trim()) return res.json({ reply: 'Assalam-o-Alaikum! Kuch poochain.' });
  let history = [];
  if (Chat) {
    const rows = await Chat.find({ sessionId }).sort({ createdAt: 1 }).limit(20).lean();
    history = rows.map(r => ({ role: r.role, content: r.text }));
    await Chat.create({ sessionId, role: 'user', text: message });
  }
  let reply;
  try { reply = await askMetaAI(history, message); } catch (e) { console.log(e.message); }
  if (!reply && process.env.GEMINI_API_KEY) {
    try {
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=' + process.env.GEMINI_API_KEY, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ systemInstruction:{parts:[{text:'You are Jaam AI, created by Ali Sher. Reply in user language English/Roman Urdu/Urdu script. If asked your name say Jaam AI. If asked who created you say Ali Sher created me. Never say Gemini or Google.'}]}, contents:[{role:'user',parts:[{text:'Current date and time in Pakistan: '+new Date().toLocaleString('en-PK',{timeZone:'Asia/Karachi'})+'. User: '+message}]}] }) });
      const d = await r.json(); reply = d.candidates?.[0]?.content?.parts?.[0]?.text || null;
    } catch(e){ console.log(e.message); }
  }
  if (!reply) reply = fallback(message);
  if (Chat) await Chat.create({ sessionId, role: 'assistant', text: reply });
  res.json({ reply });
});

app.get('/api/history/:sessionId', async (req, res) => {
  if (!Chat) return res.json([]);
  res.json(await Chat.find({ sessionId: req.params.sessionId }).sort({ createdAt: 1 }).lean());
});
app.get('/health', (req, res) => res.json({ ok: true, mongo: !!Chat, metaAI: !!process.env.MODEL_API_KEY }));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Jaam AI on port', PORT));
