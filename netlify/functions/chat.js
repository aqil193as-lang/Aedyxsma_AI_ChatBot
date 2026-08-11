/* ============================================================
   AEDYXSMΛ AI — Netlify serverless function
   Fungsi ini yang bercakap dengan Groq API.
   API key hanya wujud di sini (process.env.GROQ_API_KEY),
   dibaca dari Netlify Environment Variables — TIDAK PERNAH
   dihantar ke browser.
   ============================================================ */

const GROQ_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";
const MODEL = "llama-3.3-70b-versatile"; // model conversational Groq

const SYSTEM_PROMPT = {
  role: "system",
  content:
    "Anda ialah AEDYXSMΛ AI, pembantu AI yang pantas, tepat dan mesra. " +
    "Jawab dengan jelas menggunakan format Markdown apabila sesuai (senarai, code block berlabel bahasa, heading). " +
    "Jika pengguna bertanya dalam Bahasa Malaysia, jawab dalam Bahasa Malaysia. Jika dalam Bahasa Inggeris, jawab dalam Bahasa Inggeris.",
};

exports.handler = async (event) => {
  const headers = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };

  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 204, headers, body: "" };
  }

  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ error: "Method not allowed. Guna POST." }),
    };
  }

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        error: "GROQ_API_KEY belum ditetapkan dalam Netlify Environment Variables.",
      }),
    };
  }

  let payload;
  try {
    payload = JSON.parse(event.body || "{}");
  } catch (e) {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ error: "Format request tidak sah (JSON rosak)." }),
    };
  }

  const incomingMessages = Array.isArray(payload.messages) ? payload.messages : [];

  // Basic validation + sanitising: hanya benarkan role/content yang dijangka
  const cleanMessages = incomingMessages
    .filter(
      (m) =>
        m &&
        (m.role === "user" || m.role === "assistant") &&
        typeof m.content === "string" &&
        m.content.trim().length > 0
    )
    .slice(-30) // hadkan panjang sejarah dihantar ke API
    .map((m) => ({ role: m.role, content: m.content.slice(0, 8000) }));

  if (cleanMessages.length === 0) {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ error: "Tiada mesej sah untuk dihantar." }),
    };
  }

  try {
    const groqRes = await fetch(GROQ_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [SYSTEM_PROMPT, ...cleanMessages],
        temperature: 0.7,
        max_tokens: 2048,
      }),
    });

    if (groqRes.status === 429) {
      return {
        statusCode: 429,
        headers,
        body: JSON.stringify({
          error: "Rate limit Groq API dicapai. Sila cuba lagi sebentar.",
        }),
      };
    }

    if (!groqRes.ok) {
      let detail = "";
      try {
        const errJson = await groqRes.json();
        detail = errJson?.error?.message || "";
      } catch (_) {}
      return {
        statusCode: groqRes.status,
        headers,
        body: JSON.stringify({
          error: "Groq API gagal memproses permintaan." + (detail ? ` (${detail})` : ""),
        }),
      };
    }

    const data = await groqRes.json();
    const reply = data?.choices?.[0]?.message?.content;

    if (!reply) {
      return {
        statusCode: 502,
        headers,
        body: JSON.stringify({ error: "Groq API tidak memulangkan jawapan yang sah." }),
      };
    }

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ reply }),
    };
  } catch (err) {
    console.error("Ralat memanggil Groq API:", err);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: "Ralat pelayan semasa menghubungi Groq API." }),
    };
  }
};
