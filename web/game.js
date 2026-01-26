const API = "/api/questions";

// DOM Elements
const scoreEl = document.getElementById("score");
const timeEl = document.getElementById("time");
const idxEl = document.getElementById("idx");
const totalEl = document.getElementById("total");
const progressBar = document.getElementById("progressBar");
const timerProgress = document.getElementById("timerProgress");

const questionCard = document.getElementById("questionCard");
const questionText = document.getElementById("questionText");
const optionsGrid = document.getElementById("optionsGrid");
const feedbackEl = document.getElementById("feedback");

const difficultyEl = document.getElementById("difficulty");
const nicknameEl = document.getElementById("nickname");

const startBtn = document.getElementById("start");
const restartBtn = document.getElementById("restart");
const leadersBtn = document.getElementById("leaders");
const soundToggle = document.getElementById("soundToggle");

// Settings Elements
const settingsBtn = document.getElementById("settingsBtn");
const settingsModal = document.getElementById("settingsModal");
const closeSettingsBtn = document.getElementById("closeSettings");
const saveSettingsBtn = document.getElementById("saveSettings");
const categoriesGrid = document.getElementById("categoriesGrid");
const modalDifficulty = document.getElementById("modalDifficulty");

// Leaderboard Elements
const leaderModal = document.getElementById("modal");
const closeLeaderBtn = document.getElementById("closeModal");
const leadersBody = document.getElementById("leadersBody");

// Game State
let questions = [];
let categories = [];
let activeCategories = [];
let pool = [];
let current = 0;
let score = 0;
let correctCount = 0;
let secondsLeft = 15;
let timer = null;
let state = "idle"; // idle, playing, answering, ended

// Sound
let soundEnabled = localStorage.getItem("soundEnabled") !== "false";
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

// Difficulty Settings
const DIFF = {
    easy: { time: 22, plus: 10, minus: 2, maxQuestions: 20 },
    normal: { time: 16, plus: 10, minus: 3, maxQuestions: 25 },
    hard: { time: 11, plus: 12, minus: 5, maxQuestions: 30 },
    insane: { time: 7, plus: 15, minus: 10, maxQuestions: 35 },
};

// Sound Synthesis (Softer Tones)
function playSound(type) {
    if (!soundEnabled) return;
    if (audioCtx.state === 'suspended') audioCtx.resume();

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    const now = audioCtx.currentTime;

    if (type === "click") {
        osc.type = "sine";
        osc.frequency.setValueAtTime(400, now);
        osc.frequency.exponentialRampToValueAtTime(200, now + 0.1);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
        osc.start(now);
        osc.stop(now + 0.1);
    } else if (type === "correct") {
        osc.type = "sine";
        osc.frequency.setValueAtTime(400, now);
        osc.frequency.setValueAtTime(600, now + 0.1);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.linearRampToValueAtTime(0, now + 0.3);
        osc.start(now);
        osc.stop(now + 0.3);
    } else if (type === "wrong") {
        osc.type = "triangle"; // Softer than sawtooth
        osc.frequency.setValueAtTime(150, now);
        osc.frequency.linearRampToValueAtTime(100, now + 0.3);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.linearRampToValueAtTime(0, now + 0.3);
        osc.start(now);
        osc.stop(now + 0.3);
    } else if (type === "win") {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(300, now);
        osc.frequency.setValueAtTime(400, now + 0.2);
        osc.frequency.setValueAtTime(500, now + 0.4);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.linearRampToValueAtTime(0, now + 0.6);
        osc.start(now);
        osc.stop(now + 0.6);
    }
}

// Stats & Buttons
function updateSoundIcon() {
    soundToggle.textContent = soundEnabled ? "🔊" : "🔇";
    soundToggle.classList.toggle("active", soundEnabled);
}
updateSoundIcon();

soundToggle.onclick = () => {
    soundEnabled = !soundEnabled;
    localStorage.setItem("soundEnabled", soundEnabled);
    updateSoundIcon();
    playSound("click");
};

// Categories Logic
const CATEGORY_NAMES = {
    "art": "Искусство",
    "games": "Игры",
    "general": "Общее",
    "geography": "География",
    "history": "История",
    "it": "IT",
    "math": "Математика",
    "movies": "Кино",
    "music": "Музыка",
    "science": "Наука",
    "space": "Космос"
};

async function loadCategories() {
    try {
        const r = await fetch("/api/categories");
        categories = await r.json();
        activeCategories = [...categories];
        renderThemeButtons(); // Themes first
        renderCategoryButtons(); // Then categories
    } catch (e) {
        console.error("Failed to load categories", e);
    }
}

// Categories UI
function renderCategoryButtons() {
    categoriesGrid.innerHTML = "";
    categories.forEach(cat => {
        const btn = document.createElement("button");
        btn.className = "cat-btn active";
        btn.textContent = CATEGORY_NAMES[cat] || cat; // Use translation
        btn.dataset.cat = cat;
        btn.onclick = () => {
            btn.classList.toggle("active");
            playSound("click");
        };
        categoriesGrid.appendChild(btn);
    });
}

// Themes Logic
const themes = [
    { id: 'aurora', name: '🌌 Аврора' },
    { id: 'light', name: '☀️ Светлая' },
    { id: 'dark', name: '🌙 Тёмная' },
    { id: 'neon', name: '👾 Неон' }
];

let currentTheme = localStorage.getItem('theme') || 'aurora';

function applyTheme(themeId) {
    document.body.className = '';
    if (themeId !== 'aurora') document.body.classList.add(`theme-${themeId}`);
    localStorage.setItem('theme', themeId);
    currentTheme = themeId;
}

function renderThemeButtons() {
    // Avoid duplicates if re-rendering
    if (document.getElementById('theme-settings-section')) return;

    const themeSection = document.createElement('div');
    themeSection.className = 'settings-section';
    themeSection.id = 'theme-settings-section';

    const label = document.createElement('div');
    label.className = 'settings-label';
    label.textContent = 'Тема оформления';

    const grid = document.createElement('div');
    grid.className = 'categories-grid';

    themes.forEach(t => {
        const btn = document.createElement('button');
        btn.className = `cat-btn ${currentTheme === t.id ? 'active' : ''}`;
        btn.textContent = t.name;
        btn.onclick = () => {
            applyTheme(t.id);
            // Refresh buttons
            Array.from(grid.children).forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            playSound('click');
        };
        grid.appendChild(btn);
    });

    themeSection.appendChild(label);
    themeSection.appendChild(grid);

    // Insert BEFORE the categories section
    const catSection = document.getElementById('categoriesGrid').parentElement;
    catSection.parentElement.insertBefore(themeSection, catSection);
}

// Initial Theme Apply
applyTheme(currentTheme);

// Settings Modal Logic
settingsBtn.onclick = () => {
    playSound("click");
    modalDifficulty.value = difficultyEl.value;
    document.querySelectorAll(".cat-btn").forEach(btn => {
        const cat = btn.dataset.cat;
        btn.classList.toggle("active", activeCategories.includes(cat));
    });
    settingsModal.classList.add("open");
};

closeSettingsBtn.onclick = () => settingsModal.classList.remove("open");

saveSettingsBtn.onclick = () => {
    playSound("click");
    difficultyEl.value = modalDifficulty.value;
    const selected = [];
    document.querySelectorAll(".cat-btn.active").forEach(btn => {
        selected.push(btn.dataset.cat);
    });

    if (selected.length === 0) {
        alert("Выберите хотя бы одну тему!");
        return;
    }

    activeCategories = selected;
    settingsModal.classList.remove("open");
    restartGame();
};

// Data Logic
async function loadQuestionsFromServer() {
    try {
        const r = await fetch(API);
        const list = await r.json();
        return Array.isArray(list) ? list : [];
    } catch (e) {
        console.warn("Server invalid", e);
        return [];
    }
}

function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

function buildGamePool() {
    const diff = difficultyEl.value;
    const cfg = DIFF[diff];

    const filtered = questions.filter(q => {
        const matchDiff = (q.difficulty || "normal") === diff;
        const matchCat = activeCategories.includes(q.category);
        return matchDiff && matchCat;
    });

    pool = shuffle(filtered).slice(0, cfg.maxQuestions);
    totalEl.textContent = pool.length;
    updateProgress();
}

function updateProgress() {
    const percent = pool.length > 0 ? (current / pool.length) * 100 : 0;
    progressBar.style.width = `${percent}%`;
    idxEl.textContent = current + 1;
}

// Game Flow
function startGame() {
    if (pool.length === 0) {
        questionText.textContent = "Нет вопросов с такими настройками!";
        return;
    }
    state = "playing";
    current = 0;
    score = 0;
    correctCount = 0;
    scoreEl.textContent = 0;
    questionCard.classList.remove("slide-in");
    renderQuestion();
}

function renderQuestion() {
    if (current >= pool.length) {
        endGame();
        return;
    }
    state = "playing"; // Unlock clicks

    const q = pool[current];
    questionText.textContent = q.question;

    // Animate
    questionCard.classList.remove("slide-in");
    void questionCard.offsetWidth;
    questionCard.classList.add("slide-in");

    // Shuffle options for display
    const opts = q.options.map((text, i) => ({
        text,
        isCorrect: i === q.answerIndex
    }));
    const shuffledOpts = shuffle(opts);

    // Render options
    optionsGrid.innerHTML = "";
    shuffledOpts.forEach((opt, idx) => {
        const btn = document.createElement("button");
        btn.className = "option-btn";
        btn.innerHTML = `
            <span class="option-badge">${String.fromCharCode(65 + idx)}</span>
            <span>${opt.text}</span>
        `;
        if (opt.isCorrect) btn.dataset.correct = "true";
        btn.onclick = () => checkAnswer(opt.isCorrect, btn);
        optionsGrid.appendChild(btn);
    });

    updateProgress();
    startTimer();
}

function startTimer() {
    clearInterval(timer);
    const diff = difficultyEl.value;
    const cfg = DIFF[diff];
    secondsLeft = cfg.time;
    updateTimerUI();

    timer = setInterval(() => {
        secondsLeft--;
        updateTimerUI();
        if (secondsLeft <= 0) {
            clearInterval(timer);
            onTimeout();
        }
    }, 1000);
}

function updateTimerUI() {
    timeEl.textContent = secondsLeft;
    const diff = difficultyEl.value;
    const total = DIFF[diff].time;
    const offset = 283 - (secondsLeft / total) * 283;
    timerProgress.style.strokeDashoffset = offset;
}

function checkAnswer(isCorrect, btnElement) {
    if (state !== "playing") return; // Debounce!
    state = "answering"; // Lock clicks
    clearInterval(timer);

    const diff = difficultyEl.value;
    const cfg = DIFF[diff];

    if (isCorrect) {
        score += cfg.plus;
        correctCount++;
        playSound("correct");
        showFeedback("Верно!", "correct");
        btnElement.style.borderColor = "var(--success)";
        btnElement.style.boxShadow = "var(--glow-green)";
    } else {
        score = Math.max(0, score - cfg.minus);
        playSound("wrong");
        showFeedback("Ошибка!", "wrong");
        btnElement.style.borderColor = "var(--danger)";

        // Find and highlight correct answer
        const correctBtn = optionsGrid.querySelector('[data-correct="true"]');
        if (correctBtn) {
            correctBtn.style.borderColor = "var(--success)";
            correctBtn.style.boxShadow = "var(--glow-green)";
        }
    }

    // Since we didn't add data attribute above, let's fix it for the next render:
    // (See renderQuestion below - wait, I am writing the file now. I should fix renderQuestion content in this WRITE call)

    scoreEl.textContent = score;

    setTimeout(() => {
        current++;
        renderQuestion();
    }, 1000);
}

function onTimeout() {
    if (state !== "playing") return;
    state = "answering";
    playSound("wrong");
    showFeedback("Время вышло!", "wrong");

    const correctBtn = optionsGrid.querySelector('[data-correct="true"]');
    if (correctBtn) {
        correctBtn.style.borderColor = "var(--success)";
        correctBtn.style.boxShadow = "var(--glow-green)";
    }

    setTimeout(() => {
        current++;
        renderQuestion();
    }, 1500);
}

function showFeedback(msg, type) {
    feedbackEl.textContent = msg;
    feedbackEl.className = `feedback show ${type}`;
    setTimeout(() => {
        feedbackEl.className = "feedback";
    }, 1000);
}

function endGame() {
    state = "ended";
    clearInterval(timer);
    playSound("win");
    questionText.textContent = `Игра окончена! Счёт: ${score}`;
    optionsGrid.innerHTML = `
        <div style="grid-column: 1/-1; text-align:center;">
             <p>Правильных ответов: ${correctCount} из ${pool.length}</p>
             <button class="btn primary" onclick="restartGame()" style="margin-top:20px;">Сыграть ещё</button>
        </div>
    `;
    saveResult();
    confettiRain();
}

function saveResult() {
    const nick = nicknameEl.value || "Anonymous";
    const date = new Date().toISOString(); // Use ISO for better sorting/parsing

    // 1. Save to Leaderboard (Top 10)
    const leaderboard = JSON.parse(localStorage.getItem("quiz_history") || "[]");
    leaderboard.push({
        nick,
        score,
        date: new Date().toLocaleDateString(),
        difficulty: difficultyEl.value
    });
    leaderboard.sort((a, b) => b.score - a.score);
    localStorage.setItem("quiz_history", JSON.stringify(leaderboard.slice(0, 10)));

    // 2. Save to Full Stats History (Local + Server)
    const statsHistory = JSON.parse(localStorage.getItem("brainstorm_history") || "[]");
    const newEntry = {
        nick,
        score,
        date,
        difficulty: difficultyEl.value,
        correct: correctCount,
        total: pool.length
    };
    statsHistory.push(newEntry);
    localStorage.setItem("brainstorm_history", JSON.stringify(statsHistory));

    // Sync with Server
    fetch("/api/history", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newEntry)
    }).catch(e => console.error("Failed to sync history:", e));
}

function restartGame() {
    playSound("click");
    buildGamePool();
    startGame();
}

// Leaderboard
startBtn.onclick = restartGame;
restartBtn.onclick = restartGame;

const stopBtn = document.getElementById("stopBtn");
if (stopBtn) {
    stopBtn.onclick = () => {
        playSound("click");
        clearInterval(timer);
        state = "idle";
        current = 0;
        score = 0;
        // Reset UI
        questionCard.classList.remove("slide-in");
        questionText.textContent = "Нажми 🚀 Старт чтобы начать!";
        optionsGrid.innerHTML = "";
        progressBar.style.width = "0%";
        timeEl.textContent = "0";
        idxEl.textContent = "0";
        timerProgress.style.strokeDashoffset = 283;
    };
}

leadersBtn.onclick = async () => {
    playSound("click");

    let history = [];
    try {
        const r = await fetch('/api/history'); // Use global history
        history = await r.json();
    } catch (e) {
        console.error("Failed to load global history", e);
        history = JSON.parse(localStorage.getItem("quiz_history") || "[]");
    }

    // Sort by score (desc)
    history.sort((a, b) => (b.score || 0) - (a.score || 0));
    const top10 = history.slice(0, 10);

    leadersBody.innerHTML = top10.map((res, i) => `
        <tr>
            <td>${i + 1}</td>
            <td>${res.nick || res.nickname || 'Anon'}</td>
            <td>${res.difficulty || "-"}</td>
            <td>${res.score}</td>
            <td>${new Date(res.date).toLocaleDateString()}</td>
        </tr>
    `).join("");
    leaderModal.classList.add("open");
};

closeLeaderBtn.onclick = () => leaderModal.classList.remove("open");

// Confetti
function confettiRain() {
    const container = document.getElementById("confettiContainer");
    if (!container) return;

    for (let i = 0; i < 50; i++) {
        const el = document.createElement("div");
        el.style.position = "absolute";
        el.style.left = Math.random() * 100 + "%";
        el.style.top = "-10px";
        el.style.width = "10px";
        el.style.height = "10px";
        el.style.backgroundColor = `hsl(${Math.random() * 360}, 100%, 50%)`;
        el.style.animation = `fall ${Math.random() * 3 + 2}s linear`;
        container.appendChild(el);
        setTimeout(() => el.remove(), 5000);
    }
}

// Init
(async function init() {
    questions = await loadQuestionsFromServer().catch(() => []);
    await loadCategories();
    buildGamePool();
    questionText.textContent = "Нажми 🚀 Старт чтобы начать!";
})();

const styleSheet = document.createElement("style");
styleSheet.innerText = `
@keyframes fall {
    to { transform: translateY(100vh) rotate(360deg); }
}`;
document.head.appendChild(styleSheet);
