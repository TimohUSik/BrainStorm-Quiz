const API = "/api";

const el = (id) => document.getElementById(id);
const appEl = el("app");
const toastContainer = el("toastContainer");

let adminToken = localStorage.getItem("brainstorm_adminToken") || "";
let allQuestions = [];

// ===== Toast Notifications =====
function showToast(message, type = "info") {
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;

    const icons = {
        success: "✅",
        error: "❌",
        info: "ℹ️"
    };

    toast.innerHTML = `
    <span class="toast-icon">${icons[type] || icons.info}</span>
    <span>${escapeHtml(message)}</span>
  `;

    toastContainer.appendChild(toast);

    setTimeout(() => {
        toast.style.animation = "toastOut 0.3s ease-out forwards";
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

function setStatus(msg) {
    el("status").textContent = msg || "";
}

function setCrudEnabled(enabled) {
    el("createBtn").disabled = !enabled;
    el("updateBtn").disabled = !enabled;
    el("deleteBtn").disabled = !enabled;
    el("loadBtn").disabled = !enabled;
}

function setAuthUI() {
    const ok = Boolean(adminToken);

    if (ok) appEl.classList.remove("auth-needed");
    else appEl.classList.add("auth-needed");

    el("authBadge").textContent = ok ? "✅ Авторизован" : "🔒 Не авторизован";
    el("authBadge").classList.toggle("success", ok);
    setCrudEnabled(ok);
}

async function apiFetch(url, opts = {}) {
    const headers = { ...(opts.headers || {}) };
    if (adminToken) headers["Authorization"] = `Bearer ${adminToken}`;
    return fetch(url, { ...opts, headers });
}

function optionsFromTextarea(raw) {
    return raw
        .trim()
        .split(/\r?\n|;/g)
        .map((s) => s.trim())
        .filter(Boolean);
}

function formToPayload() {
    const question = el("question").value.trim();
    const options = optionsFromTextarea(el("options").value);
    const correct = Number(el("correctAnswer").value);
    const answerIndex = Number.isFinite(correct) ? (correct - 1) : NaN;
    const difficulty = el("difficulty").value;
    const category = el("category").value.trim() || null;

    return { question, options, answerIndex, difficulty, category };
}

function fillForm(q) {
    el("id").value = q.id;
    el("question").value = q.question;
    el("options").value = q.options.join("\n");
    el("correctAnswer").value = (q.answerIndex + 1);
    el("difficulty").value = q.difficulty || "normal";
    el("category").value = q.category || "";
}

function clearForm() {
    el("id").value = "";
    el("question").value = "";
    el("options").value = "";
    el("correctAnswer").value = "1";
    el("difficulty").value = "normal";
    el("category").value = "";
}

function escapeHtml(s) {
    return String(s)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;");
}

const DIFF_LABELS = {
    easy: { label: "Лёгкая", class: "diff-easy" },
    normal: { label: "Нормальная", class: "diff-normal" },
    hard: { label: "Сложная", class: "diff-hard" },
    insane: { label: "Невозможно", class: "diff-insane" }
};

function renderQuestions(list) {
    const tbody = el("tbody");
    tbody.innerHTML = "";

    for (const q of list) {
        const tr = document.createElement("tr");
        const diff = DIFF_LABELS[q.difficulty] || DIFF_LABELS.normal;

        tr.innerHTML = `
      <td><b>${q.id}</b></td>
      <td>${escapeHtml(q.question)}</td>
      <td><span class="diff-badge ${diff.class}">${diff.label}</span></td>
      <td>${q.answerIndex + 1}</td>
    `;
        tr.addEventListener("click", () => {
            fillForm(q);
            showToast(`Загружен вопрос #${q.id}`, "info");
        });
        tbody.appendChild(tr);
    }

    setStatus(`Всего вопросов: ${list.length}`);
}

async function refreshList() {
    const r = await fetch(`${API}/questions`);
    allQuestions = await r.json();
    filterAndRender();
}

function filterAndRender() {
    const search = el("searchInput").value.toLowerCase().trim();

    if (!search) {
        renderQuestions(allQuestions);
        return;
    }

    const filtered = allQuestions.filter(q =>
        q.question.toLowerCase().includes(search) ||
        (q.category && q.category.toLowerCase().includes(search))
    );

    renderQuestions(filtered);
}

el("searchInput").addEventListener("input", () => {
    filterAndRender();
});

// Login
el("loginBtn").onclick = async () => {
    el("loginStatus").textContent = "";
    const password = el("adminPassword").value;

    const r = await fetch(`${API}/admin/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
    });

    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
        el("loginStatus").textContent = data.error || `Ошибка (HTTP ${r.status})`;
        return;
    }

    adminToken = data.token;
    localStorage.setItem("brainstorm_adminToken", adminToken);

    setAuthUI();
    await refreshList();
    showToast("Успешный вход! 🎉", "success");
};

el("adminPassword").addEventListener("keypress", (e) => {
    if (e.key === "Enter") el("loginBtn").click();
});

el("logoutBtn").onclick = () => {
    adminToken = "";
    localStorage.removeItem("brainstorm_adminToken");
    setAuthUI();
    showToast("Вы вышли из системы", "info");
};

el("refreshBtn").onclick = () => {
    refreshList()
        .then(() => showToast("Список обновлён", "success"))
        .catch((e) => showToast(String(e), "error"));
};

el("clearBtn").onclick = () => {
    clearForm();
    showToast("Форма очищена", "info");
};

el("loadBtn").onclick = async () => {
    const id = Number(el("id").value);
    if (!id) {
        showToast("Введите ID вопроса", "error");
        return;
    }

    const r = await fetch(`${API}/questions/${id}`);
    if (!r.ok) {
        showToast(`Вопрос #${id} не найден`, "error");
        return;
    }

    fillForm(await r.json());
    showToast(`Загружен вопрос #${id}`, "success");
};

el("createBtn").onclick = async () => {
    const payload = formToPayload();

    if (!payload.question) {
        showToast("Введите текст вопроса", "error");
        return;
    }
    if (payload.options.length < 2) {
        showToast("Нужно минимум 2 варианта ответа", "error");
        return;
    }

    const r = await apiFetch(`${API}/questions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
    });

    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
        showToast(`Ошибка: ${data.error || r.status}`, "error");
        return;
    }

    fillForm(data);
    await refreshList();
    showToast(`Создан вопрос #${data.id} ✨`, "success");
};

el("updateBtn").onclick = async () => {
    const id = Number(el("id").value);
    if (!id) {
        showToast("Введите ID вопроса", "error");
        return;
    }

    const payload = formToPayload();

    const r = await apiFetch(`${API}/questions/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
    });

    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
        showToast(`Ошибка: ${data.error || r.status}`, "error");
        return;
    }

    fillForm(data);
    await refreshList();
    showToast(`Обновлён вопрос #${data.id} 💾`, "success");
};

el("deleteBtn").onclick = async () => {
    const id = Number(el("id").value);
    if (!id) {
        showToast("Введите ID вопроса", "error");
        return;
    }

    if (!confirm(`Удалить вопрос #${id}?`)) return;

    const r = await apiFetch(`${API}/questions/${id}`, { method: "DELETE" });

    if (r.status !== 204) {
        const data = await r.json().catch(() => ({}));
        showToast(`Ошибка: ${data.error || r.status}`, "error");
        return;
    }

    clearForm();
    await refreshList();
    showToast(`Удалён вопрос #${id} 🗑️`, "success");
};

// ===== Visitors Log =====
function parseUserAgent(ua) {
    if (!ua || ua === "unknown") return "Неизвестно";

    // Extract browser name
    let browser = "Браузер";
    if (ua.includes("Firefox/")) browser = "Firefox";
    else if (ua.includes("Edg/")) browser = "Edge";
    else if (ua.includes("Chrome/")) browser = "Chrome";
    else if (ua.includes("Safari/") && !ua.includes("Chrome")) browser = "Safari";

    // Extract OS
    let os = "";
    if (ua.includes("Windows")) os = "Windows";
    else if (ua.includes("Mac OS")) os = "macOS";
    else if (ua.includes("Linux")) os = "Linux";
    else if (ua.includes("Android")) os = "Android";
    else if (ua.includes("iPhone") || ua.includes("iPad")) os = "iOS";

    return os ? `${browser} / ${os}` : browser;
}

function formatVisitorTime(timestamp) {
    const d = new Date(timestamp);
    return d.toLocaleDateString("ru-RU", {
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
    });
}

function renderVisitors(list) {
    const tbody = el("visitorsBody");
    if (!tbody) return;

    tbody.innerHTML = "";

    // Show last 50 visitors
    const recent = list.slice(0, 50);

    for (const v of recent) {
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td>${formatVisitorTime(v.timestamp)}</td>
            <td><code>${escapeHtml(v.ip || "—")}</code></td>
            <td>${escapeHtml(v.page || "/")}</td>
            <td title="${escapeHtml(v.userAgent || "")}">${parseUserAgent(v.userAgent)}</td>
        `;
        tbody.appendChild(tr);
    }

    if (recent.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" style="text-align:center;color:#888;">Нет данных о посещениях</td></tr>`;
    }
}

async function refreshVisitors() {
    try {
        const r = await apiFetch(`${API}/visitors`);
        if (!r.ok) {
            console.error("Failed to fetch visitors:", r.status);
            return;
        }
        const visitors = await r.json();
        renderVisitors(visitors);
    } catch (e) {
        console.error("Error fetching visitors:", e);
    }
}

// Visitors refresh button
if (el("refreshVisitors")) {
    el("refreshVisitors").onclick = () => {
        refreshVisitors()
            .then(() => showToast("Журнал посещений обновлён", "success"))
            .catch((e) => showToast(String(e), "error"));
    };
}

// Init
setAuthUI();
clearForm();
refreshList().catch(() => showToast("Запустите сервер: node brainstorm/server/index.js", "error"));
refreshVisitors();
