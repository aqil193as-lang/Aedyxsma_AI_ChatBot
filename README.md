# AEDYXSMΛ AI

Chatbot AI premium — dark, futuristic, glassmorphism dengan aksen gold. Frontend vanilla HTML/CSS/JS, backend serverless function di Netlify yang menghubungi Groq API. API key **tidak pernah** berada dalam kod frontend.

## Struktur Project

```
aedyxsma-ai/
├── index.html
├── style.css
├── script.js
├── netlify.toml
├── package.json
├── README.md
└── netlify/
    └── functions/
        └── chat.js
```

## Cara Ia Berfungsi

1. Pengguna taip mesej di `index.html` / `script.js`.
2. `script.js` hantar `fetch("/.netlify/functions/chat")` — **bukan** terus ke Groq.
3. `netlify/functions/chat.js` (jalan di server Netlify) ambil `process.env.GROQ_API_KEY`, panggil `https://api.groq.com/openai/v1/chat/completions`, dan pulangkan jawapan AI kembali ke frontend.
4. API key kekal rahsia di server sepanjang masa.

## Setup

### 1. Install dependencies

```bash
npm install
```

(Ini hanya install `netlify-cli` untuk testing lokal — tidak wajib jika anda terus deploy ke Netlify dashboard.)

### 2. Masukkan GROQ_API_KEY dalam Netlify Environment Variables

**Jangan letak API key dalam kod.** Set di Netlify:

1. Buka **Netlify Dashboard** → pilih site anda.
2. **Site configuration → Environment variables → Add a variable**.
3. Key: `GROQ_API_KEY`
   Value: *(API key Groq anda)*
4. Save.

> Dapatkan API key di [console.groq.com/keys](https://console.groq.com/keys).

Untuk testing lokal dengan `netlify dev`, cipta fail `.env` (jangan commit fail ini — pastikan ia dalam `.gitignore`):

```
GROQ_API_KEY=your_key_here
```

### 3. Deploy ke Netlify

**Pilihan A — Netlify CLI:**

```bash
npx netlify-cli deploy --prod
```

**Pilihan B — Netlify Drop / Git:**

- Push project ini ke GitHub, kemudian **Import from Git** di Netlify dashboard, atau
- Drag & drop folder project ke [app.netlify.com/drop](https://app.netlify.com/drop) (functions perlu di-deploy melalui Git/CLI untuk ia berfungsi penuh — Drop sahaja hanya untuk static files).

Netlify akan auto-detect `netlify/functions/chat.js` dan deploy sebagai serverless function di `/.netlify/functions/chat`.

### 4. Test chatbot

1. Buka URL site Netlify anda (contoh: `https://aedyxsma-ai.netlify.app`).
2. Taip mesej, tekan Enter atau butang hantar.
3. Kalau nampak jawapan AI dengan animasi typing → berjaya ✅.
4. Kalau ada ralat, semak:
   - `GROQ_API_KEY` sudah di-set betul dalam Environment Variables.
   - Function logs di **Netlify Dashboard → Functions → chat**.

## Ciri-ciri

- 🌌 UI dark, futuristic, glassmorphism dengan aksen gold
- 💬 Chat interface moden, mobile responsive
- ⌨️ Typing indicator semasa AI menjawab
- 📝 Markdown rendering penuh (senarai, heading, table, blockquote)
- 📋 Code block dengan syntax label + butang Copy
- 📜 Auto-scroll ke mesej terbaru
- 🆕 Butang "Chat Baharu"
- 💾 Chat history disimpan dalam `localStorage` (sidebar, boleh padam individu)
- ⚠️ Error handling untuk rate limit / API down / network error
- 🔒 API key hanya di server (Netlify env var), tidak pernah expose ke browser

## Tukar Model Groq

Model default: `llama-3.3-70b-versatile`. Untuk tukar, edit baris `MODEL` dalam `netlify/functions/chat.js`. Semak model tersedia di [console.groq.com/docs/models](https://console.groq.com/docs/models).

## Nota Keselamatan

- Jangan sekali-kali commit `.env` atau API key sebenar ke GitHub.
- Kalau API key pernah tersiar/tersalin di tempat tidak selamat (contohnya dalam chat, screenshot, atau commit awam), **rotate/regenerate key baru** di [console.groq.com/keys](https://console.groq.com/keys) dan padam yang lama.
