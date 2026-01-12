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
const soundToggle = document.getElementById("soundToggle");

const modal = document.getElementById("modal");
const leadersBtn = document.getElementById("leaders");
const closeModalBtn = document.getElementById("closeModal");
const leadersBody = document.getElementById("leadersBody");

const confettiContainer = document.getElementById("confettiContainer");
const starsContainer = document.getElementById("stars");

// Game State
let questions = [];
let pool = [];
let current = 0;
let score = 0;
let correctCount = 0; // Track correct answers for stats
let secondsLeft = 15;
let timer = null;
let state = "idle"; // idle | playing | feedback | finished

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

const DIFF_LABELS = {
    easy: "Лёгкая",
    normal: "Нормальная",
    hard: "Сложная",
    insane: "Невозможно"
};

// ===== Initialize Stars =====
function createStars() {
    for (let i = 0; i < 100; i++) {
        const star = document.createElement("div");
        star.className = "star";
        star.style.left = Math.random() * 100 + "%";
        star.style.top = Math.random() * 100 + "%";
        star.style.animationDelay = Math.random() * 3 + "s";
        star.style.width = star.style.height = Math.random() * 3 + 1 + "px";
        starsContainer.appendChild(star);
    }
}
createStars();

// ===== Sound Effects =====
function updateSoundButton() {
    soundToggle.textContent = soundEnabled ? "🔊" : "🔇";
    soundToggle.classList.toggle("active", soundEnabled);
}
updateSoundButton();

function playSound(type) {
    if (!soundEnabled) return;

    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    if (type === "correct") {
        oscillator.frequency.setValueAtTime(523.25, audioCtx.currentTime);
        oscillator.frequency.setValueAtTime(659.25, audioCtx.currentTime + 0.1);
        oscillator.frequency.setValueAtTime(783.99, audioCtx.currentTime + 0.2);
        gainNode.gain.setValueAtTime(0.3, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.4);
        oscillator.start(audioCtx.currentTime);
        oscillator.stop(audioCtx.currentTime + 0.4);
    } else if (type === "wrong") {
        oscillator.frequency.setValueAtTime(200, audioCtx.currentTime);
        oscillator.frequency.setValueAtTime(150, audioCtx.currentTime + 0.15);
        gainNode.gain.setValueAtTime(0.3, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
        oscillator.start(audioCtx.currentTime);
        oscillator.stop(audioCtx.currentTime + 0.3);
    } else if (type === "click") {
        oscillator.frequency.setValueAtTime(800, audioCtx.currentTime);
        gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.05);
        oscillator.start(audioCtx.currentTime);
        oscillator.stop(audioCtx.currentTime + 0.05);
    } else if (type === "start") {
        oscillator.frequency.setValueAtTime(392, audioCtx.currentTime);
        oscillator.frequency.setValueAtTime(523.25, audioCtx.currentTime + 0.1);
        oscillator.frequency.setValueAtTime(659.25, audioCtx.currentTime + 0.2);
        gainNode.gain.setValueAtTime(0.2, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.4);
        oscillator.start(audioCtx.currentTime);
        oscillator.stop(audioCtx.currentTime + 0.4);
    }
}

soundToggle.onclick = () => {
    soundEnabled = !soundEnabled;
    localStorage.setItem("soundEnabled", soundEnabled);
    updateSoundButton();
    if (soundEnabled) {
        audioCtx.resume();
        playSound("click");
    }
};

// ===== Confetti =====
function createConfetti(count = 50) {
    const colors = ["#00ff87", "#7b2ff7", "#00d4ff", "#ff2d92", "#ffe66d"];

    for (let i = 0; i < count; i++) {
        const confetti = document.createElement("div");
        confetti.className = "confetti";
        confetti.style.left = Math.random() * 100 + "%";
        confetti.style.background = colors[Math.floor(Math.random() * colors.length)];
        confetti.style.animationDelay = Math.random() * 0.5 + "s";
        confetti.style.transform = `rotate(${Math.random() * 360}deg)`;
        confettiContainer.appendChild(confetti);

        setTimeout(() => confetti.remove(), 3500);
    }
}

// ===== Circular Timer =====
function updateTimerRing(percent) {
    const circumference = 283; // 2 * PI * 45
    const offset = circumference * (1 - percent);
    timerProgress.style.strokeDashoffset = offset;

    // Color based on time
    if (percent > 0.5) {
        timerProgress.style.stroke = "#00ff87";
    } else if (percent > 0.25) {
        timerProgress.style.stroke = "#ffe66d";
    } else {
        timerProgress.style.stroke = "#ff4d6d";
    }
}

// ===== Leaderboard =====
function loadLeaders() {
    try { return JSON.parse(localStorage.getItem("brainstorm_leaders") || "[]"); }
    catch { return []; }
}

function saveLeaders(list) {
    localStorage.setItem("brainstorm_leaders", JSON.stringify(list));
}

function addLeader(nick, diff, points) {
    const list = loadLeaders();
    list.push({ nick, diff, points, at: Date.now() });
    list.sort((a, b) => b.points - a.points);
    saveLeaders(list.slice(0, 20));
}

// ===== Game History for Stats =====
function saveGameHistory(diff, correct, total, points) {
    try {
        const history = JSON.parse(localStorage.getItem("brainstorm_history") || "[]");
        history.push({
            date: Date.now(),
            difficulty: diff,
            correct: correct,
            total: total,
            score: points
        });
        // Keep last 100 games
        localStorage.setItem("brainstorm_history", JSON.stringify(history.slice(-100)));
    } catch (e) {
        console.error("Failed to save game history:", e);
    }
}

function escapeHtml(s) {
    return String(s).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function renderLeaders() {
    const list = loadLeaders();
    leadersBody.innerHTML = "";
    list.forEach((x, i) => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
      <td>${i + 1}</td>
      <td>${escapeHtml(x.nick)}</td>
      <td>${escapeHtml(DIFF_LABELS[x.diff] || x.diff)}</td>
      <td><b>${x.points}</b></td>
      <td>${new Date(x.at).toLocaleDateString()} ${new Date(x.at).toLocaleTimeString().slice(0, 5)}</td>
    `;
        leadersBody.appendChild(tr);
    });
}

leadersBtn.onclick = () => { playSound("click"); renderLeaders(); modal.classList.add("open"); };
closeModalBtn.onclick = () => { playSound("click"); modal.classList.remove("open"); };
modal.addEventListener("click", (e) => { if (e.target === modal) modal.classList.remove("open"); });

// ===== Questions =====
async function loadQuestionsFromServer() {
    const r = await fetch(API);
    const list = await r.json();
    return Array.isArray(list) ? list : [];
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
    const filtered = questions.filter(q => (q.difficulty || "normal") === diff);
    pool = shuffle(filtered).slice(0, cfg.maxQuestions);
    totalEl.textContent = pool.length;
    updateProgress();
}

function updateProgress() {
    const percent = pool.length > 0 ? (current / pool.length) * 100 : 0;
    progressBar.style.width = `${percent}%`;
}

// ===== Render Options =====
function renderOptions(q) {
    optionsGrid.innerHTML = "";

    q.options.forEach((opt, i) => {
        const btn = document.createElement("button");
        btn.className = "option-btn";
        btn.innerHTML = `
      <span class="option-badge">${i + 1}</span>
      <span>${escapeHtml(opt)}</span>
    `;
        btn.onclick = () => onPick(i);
        optionsGrid.appendChild(btn);
    });
}

function disableOptions() {
    document.querySelectorAll(".option-btn").forEach(btn => btn.disabled = true);
}

function markOption(index, className) {
    const btns = document.querySelectorAll(".option-btn");
    if (btns[index]) btns[index].classList.add(className);
}

// ===== Game Flow =====
function startGame() {
    playSound("start");
    audioCtx.resume();

    score = 0;
    current = 0;
    correctCount = 0;
    state = "playing";

    buildGamePool();
    if (!pool.length) {
        state = "idle";
        questionText.textContent = "Нет вопросов этой сложности 😔";
        optionsGrid.innerHTML = "";
        return;
    }
    nextQuestion();
}

function restartGame() {
    stopTimer();
    state = "idle";
    score = 0;
    current = 0;

    const cfg = DIFF[difficultyEl.value];
    secondsLeft = cfg.time;

    scoreEl.textContent = score;
    timeEl.textContent = secondsLeft;
    idxEl.textContent = 0;
    totalEl.textContent = 0;
    progressBar.style.width = "0%";
    updateTimerRing(1);

    questionText.textContent = "Нажми 🚀 Старт чтобы начать!";
    optionsGrid.innerHTML = "";
    feedbackEl.className = "feedback";
    feedbackEl.textContent = "";
}

function nextQuestion() {
    if (current >= pool.length) { finish(); return; }

    const cfg = DIFF[difficultyEl.value];
    secondsLeft = cfg.time;
    timeEl.textContent = secondsLeft;
    updateTimerRing(1);

    idxEl.textContent = current + 1;
    scoreEl.textContent = score;
    updateProgress();

    const q = pool[current];

    // Animate question
    questionCard.classList.remove("slide-in");
    void questionCard.offsetWidth; // Force reflow
    questionCard.classList.add("slide-in");

    questionText.textContent = q.question.replace(/\s*\(#\d+\)\s*$/, "").trim();
    renderOptions(q);

    feedbackEl.className = "feedback";
    feedbackEl.textContent = "";

    state = "playing";
    startTimer();
}

function finish() {
    stopTimer();
    state = "finished";

    const nick = (nicknameEl.value || "Player").trim().slice(0, 20);
    const diff = difficultyEl.value;

    addLeader(nick, diff, score);
    saveGameHistory(diff, correctCount, pool.length, score);
    createConfetti(80);

    questionText.textContent = `🎉 Игра окончена! Очки: ${score}`;
    optionsGrid.innerHTML = "";

    feedbackEl.className = "feedback show correct";
    feedbackEl.textContent = "Отличная игра!";

    setTimeout(() => {
        renderLeaders();
        modal.classList.add("open");
    }, 2000);
}

// ===== Timer =====
function startTimer() {
    stopTimer();
    const cfg = DIFF[difficultyEl.value];

    timer = setInterval(() => {
        secondsLeft -= 1;
        timeEl.textContent = secondsLeft;
        updateTimerRing(secondsLeft / cfg.time);

        if (secondsLeft <= 0) {
            stopTimer();

            score = score - cfg.minus;
            scoreEl.textContent = score;

            disableOptions();
            markOption(pool[current].answerIndex, "show-correct");

            playSound("wrong");
            showFeedback(false, `⏰ Время вышло! -${cfg.minus}`);
        }
    }, 1000);
}

function stopTimer() {
    if (timer) clearInterval(timer);
    timer = null;
}

function showFeedback(correct, text) {
    state = "feedback";
    feedbackEl.textContent = text;
    feedbackEl.className = `feedback show ${correct ? "correct" : "wrong"}`;

    setTimeout(() => {
        current += 1;
        nextQuestion();
    }, 1200);
}

function onPick(index) {
    if (state !== "playing") return;
    stopTimer();
    playSound("click");
    disableOptions();

    const q = pool[current];
    const correct = index === q.answerIndex;
    const cfg = DIFF[difficultyEl.value];

    if (correct) {
        score += cfg.plus;
        correctCount += 1;
        markOption(index, "correct");
        playSound("correct");
        createConfetti(20);
    } else {
        score = score - cfg.minus;
        markOption(index, "wrong");
        markOption(q.answerIndex, "show-correct");
        playSound("wrong");
    }

    scoreEl.textContent = score;
    showFeedback(correct, correct ? `✅ Верно! +${cfg.plus}` : `❌ Неверно! -${cfg.minus}`);
}

// ===== Event Listeners =====
startBtn.onclick = () => startGame();
restartBtn.onclick = () => { playSound("click"); restartGame(); };

// ===== Init =====
(async function init() {
    questions = await loadQuestionsFromServer().catch(() => []);
    restartGame();
})();
