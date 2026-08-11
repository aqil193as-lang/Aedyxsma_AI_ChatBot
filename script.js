/* ============================================================
   AEDYXSMΛ AI — frontend logic
   Semua request AI dihantar ke /.netlify/functions/chat
   TIADA API key dalam fail ini.
   ============================================================ */

const STORAGE_KEY = "aedyxsma_ai_chats_v1";
const ENDPOINT = "/.netlify/functions/chat";

const els = {
  sidebar: document.getElementById("sidebar"),
  scrim: document.getElementById("scrim"),
  menuBtn: document.getElementById("menuBtn"),
  closeSidebarBtn: document.getElementById("closeSidebarBtn"),
  newChatBtn: document.getElementById("newChatBtn"),
  historyList: document.getElementById("historyList"),
  messages: document.getElementById("messages"),
  emptyState: document.getElementById("emptyState"),
  promptInput: document.getElementById("promptInput"),
  sendBtn: document.getElementById("sendBtn"),
  clearBtn: document.getElementById("clearBtn"),
  statusDot: document.getElementById("statusDot"),
  statusText: document.getElementById("statusText"),
};

let state = {
  chats: {},       // { id: { id, title, createdAt, messages: [{role, content}] } }
  activeChatId: null,
  isSending: false,
};

/* ---------------- Persistence ---------------- */

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      state.chats = parsed.chats || {};
      state.activeChatId = parsed.activeChatId || null;
    }
  } catch (e) {
    console.warn("Gagal baca localStorage:", e);
    state.chats = {};
  }
  if (!state.activeChatId || !state.chats[state.activeChatId]) {
    const firstId = Object.keys(state.chats)[0];
    state.activeChatId = firstId || null;
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      chats: state.chats,
      activeChatId: state.activeChatId,
    }));
  } catch (e) {
    console.warn("Gagal simpan localStorage:", e);
  }
}

function createChat() {
  const id = "chat_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7);
  state.chats[id] = {
    id,
    title: "Perbualan Baharu",
    createdAt: Date.now(),
    messages: [],
  };
  state.activeChatId = id;
  saveState();
  return id;
}

function getActiveChat() {
  if (!state.activeChatId || !state.chats[state.activeChatId]) {
    createChat();
  }
  return state.chats[state.activeChatId];
}

function deleteChat(id) {
  delete state.chats[id];
  if (state.activeChatId === id) {
    const remaining = Object.keys(state.chats).sort(
      (a, b) => state.chats[b].createdAt - state.chats[a].createdAt
    );
    state.activeChatId = remaining[0] || null;
  }
  saveState();
}

/* ---------------- Rendering: sidebar history ---------------- */

function renderHistory() {
  const chats = Object.values(state.chats).sort((a, b) => b.createdAt - a.createdAt);
  els.historyList.innerHTML = "";

  if (chats.length === 0) {
    const empty = document.createElement("div");
    empty.className = "history-empty";
    empty.textContent = "Tiada log lagi";
    els.historyList.appendChild(empty);
    return;
  }

  chats.forEach((chat) => {
    const item = document.createElement("div");
    item.className = "history-item" + (chat.id === state.activeChatId ? " active" : "");

    const title = document.createElement("span");
    title.className = "history-item-title";
    title.textContent = chat.title || "Perbualan Baharu";
    title.addEventListener("click", () => {
      state.activeChatId = chat.id;
      saveState();
      renderAll();
      closeSidebarOnMobile();
    });

    const del = document.createElement("button");
    del.className = "history-item-del";
    del.setAttribute("aria-label", "Padam log ini");
    del.textContent = "✕";
    del.addEventListener("click", (e) => {
      e.stopPropagation();
      deleteChat(chat.id);
      renderAll();
    });

    item.appendChild(title);
    item.appendChild(del);
    els.historyList.appendChild(item);
  });
}

/* ---------------- Rendering: messages ---------------- */

function renderMessages() {
  const chat = getActiveChat();
  els.messages.innerHTML = "";

  if (!chat.messages.length) {
    els.messages.appendChild(els.emptyState);
    els.emptyState.style.display = "flex";
    return;
  }

  chat.messages.forEach((msg) => {
    els.messages.appendChild(buildMessageRow(msg.role, msg.content));
  });
  scrollToBottom();
}

function buildMessageRow(role, content, isError = false) {
  const row = document.createElement("div");
  row.className = "msg-row " + (role === "user" ? "user" : "ai");

  const avatar = document.createElement("div");
  avatar.className = "avatar " + (role === "user" ? "user" : "ai");
  avatar.textContent = role === "user" ? "U" : "Λ";

  const wrap = document.createElement("div");
  wrap.className = "msg-bubble-wrap";

  const bubble = document.createElement("div");
  bubble.className = "msg-bubble" + (isError ? " error-bubble" : "");

  if (role === "user") {
    bubble.textContent = content;
  } else {
    renderMarkdownInto(bubble, content);
  }

  wrap.appendChild(bubble);
  row.appendChild(avatar);
  row.appendChild(wrap);
  return row;
}

/* ---------------- Markdown + code copy ---------------- */

function renderMarkdownInto(container, rawText) {
  let html;
  try {
    html = marked.parse(rawText, { breaks: true });
  } catch (e) {
    html = escapeHtml(rawText);
  }
  container.innerHTML = html;

  // Upgrade <pre><code> blocks into custom code-block with copy button
  container.querySelectorAll("pre").forEach((pre) => {
    const codeEl = pre.querySelector("code");
    if (!codeEl) return;
    const lang = (codeEl.className.match(/language-(\w+)/) || [, "text"])[1];
    const codeText = codeEl.textContent;

    const block = document.createElement("div");
    block.className = "code-block";

    const header = document.createElement("div");
    header.className = "code-block-header";
    const langLabel = document.createElement("span");
    langLabel.textContent = lang || "text";
    const copyBtn = document.createElement("button");
    copyBtn.className = "copy-btn";
    copyBtn.innerHTML = "Copy";
    copyBtn.addEventListener("click", () => copyCode(codeText, copyBtn));

    header.appendChild(langLabel);
    header.appendChild(copyBtn);

    const newPre = document.createElement("pre");
    const newCode = document.createElement("code");
    newCode.className = codeEl.className;
    newCode.textContent = codeText;
    newPre.appendChild(newCode);

    block.appendChild(header);
    block.appendChild(newPre);

    pre.replaceWith(block);
  });
}

function copyCode(text, btn) {
  navigator.clipboard.writeText(text).then(() => {
    const original = btn.innerHTML;
    btn.innerHTML = "Disalin ✓";
    btn.classList.add("copied");
    setTimeout(() => {
      btn.innerHTML = original;
      btn.classList.remove("copied");
    }, 1600);
  }).catch(() => {
    btn.innerHTML = "Gagal salin";
    setTimeout(() => { btn.innerHTML = "Copy"; }, 1600);
  });
}

function escapeHtml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/* ---------------- Typing indicator ---------------- */

function showTypingIndicator() {
  const row = document.createElement("div");
  row.className = "msg-row ai";
  row.id = "typingRow";

  const avatar = document.createElement("div");
  avatar.className = "avatar ai";
  avatar.textContent = "Λ";

  const wrap = document.createElement("div");
  wrap.className = "msg-bubble-wrap";
  const bubble = document.createElement("div");
  bubble.className = "msg-bubble";
  bubble.innerHTML = '<div class="typing-dots"><span></span><span></span><span></span></div>';

  wrap.appendChild(bubble);
  row.appendChild(avatar);
  row.appendChild(wrap);
  els.messages.appendChild(row);
  scrollToBottom();
}

function removeTypingIndicator() {
  const row = document.getElementById("typingRow");
  if (row) row.remove();
}

function scrollToBottom() {
  requestAnimationFrame(() => {
    els.messages.scrollTop = els.messages.scrollHeight;
  });
}

/* ---------------- Status indicator ---------------- */

function setStatus(mode, text) {
  els.statusDot.className = "status-dot" + (mode ? " " + mode : "");
  els.statusText.textContent = text;
}

/* ---------------- Sending messages ---------------- */

async function sendMessage() {
  const text = els.promptInput.value.trim();
  if (!text || state.isSending) return;

  const chat = getActiveChat();
  if (els.emptyState.parentElement === els.messages) {
    els.emptyState.remove();
  }

  chat.messages.push({ role: "user", content: text });
  if (chat.messages.length === 1) {
    chat.title = text.slice(0, 40) + (text.length > 40 ? "…" : "");
  }
  saveState();

  els.messages.appendChild(buildMessageRow("user", text));
  scrollToBottom();

  els.promptInput.value = "";
  autoGrow();
  renderHistory();

  state.isSending = true;
  els.sendBtn.disabled = true;
  setStatus("busy", "Berfikir…");
  showTypingIndicator();

  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messages: chat.messages.map((m) => ({ role: m.role, content: m.content })),
      }),
    });

    removeTypingIndicator();

    if (!res.ok) {
      let errMsg = "Ralat tidak diketahui.";
      if (res.status === 429) {
        errMsg = "Terlalu banyak permintaan buat masa ini (rate limit). Sila cuba lagi sebentar.";
      } else if (res.status >= 500) {
        errMsg = "Pelayan AI menghadapi masalah. Sila cuba lagi.";
      } else {
        try {
          const errData = await res.json();
          if (errData && errData.error) errMsg = errData.error;
        } catch (_) {}
      }
      throw new Error(errMsg);
    }

    const data = await res.json();
    const reply = data.reply || "(tiada jawapan diterima)";

    chat.messages.push({ role: "assistant", content: reply });
    saveState();

    els.messages.appendChild(buildMessageRow("assistant", reply));
    scrollToBottom();
    setStatus("", "Bersedia");
  } catch (err) {
    removeTypingIndicator();
    console.error(err);
    const msg = err.message || "Gagal menghubungi AI. Sila semak sambungan internet anda.";
    els.messages.appendChild(buildMessageRow("assistant", "⚠ " + msg, true));
    scrollToBottom();
    setStatus("error", "Ralat");
    setTimeout(() => setStatus("", "Bersedia"), 4000);
  } finally {
    state.isSending = false;
    els.sendBtn.disabled = false;
    renderHistory();
  }
}

/* ---------------- Composer helpers ---------------- */

function autoGrow() {
  els.promptInput.style.height = "auto";
  els.promptInput.style.height = Math.min(els.promptInput.scrollHeight, 180) + "px";
}

/* ---------------- Sidebar (mobile) ---------------- */

function openSidebar() {
  els.sidebar.classList.add("open");
  els.scrim.classList.add("show");
}
function closeSidebar() {
  els.sidebar.classList.remove("open");
  els.scrim.classList.remove("show");
}
function closeSidebarOnMobile() {
  if (window.innerWidth <= 860) closeSidebar();
}

/* ---------------- Render all ---------------- */

function renderAll() {
  renderHistory();
  renderMessages();
}

/* ---------------- Event bindings ---------------- */

els.sendBtn.addEventListener("click", sendMessage);
els.promptInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
});
els.promptInput.addEventListener("input", autoGrow);

els.newChatBtn.addEventListener("click", () => {
  createChat();
  renderAll();
  closeSidebarOnMobile();
  els.promptInput.focus();
});

els.clearBtn.addEventListener("click", () => {
  const chat = getActiveChat();
  if (!chat.messages.length) return;
  if (confirm("Padam semua mesej dalam perbualan ini?")) {
    chat.messages = [];
    chat.title = "Perbualan Baharu";
    saveState();
    renderAll();
  }
});

els.menuBtn.addEventListener("click", openSidebar);
els.closeSidebarBtn.addEventListener("click", closeSidebar);
els.scrim.addEventListener("click", closeSidebar);

document.querySelectorAll(".suggestion-chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    els.promptInput.value = chip.textContent;
    autoGrow();
    sendMessage();
  });
});

/* ---------------- Init ---------------- */

loadState();
if (!Object.keys(state.chats).length) {
  createChat();
}
renderAll();
