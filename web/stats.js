/**
 * BrainStorm Quiz - Statistics Page Logic
 * Отображение статистики игрока из localStorage
 * @version 1.0.0
 */

// ============================================================
// Constants & Storage Keys
// ============================================================

const STORAGE_KEYS = {
    GAME_HISTORY: 'brainstorm_history',
    STATS: 'brainstorm_stats'
};

// ============================================================
// Utility Functions
// ============================================================

/**
 * Получить данные из localStorage
 * @param {string} key - Ключ
 * @param {any} defaultValue - Значение по умолчанию
 * @returns {any}
 */
function getStorage(key, defaultValue = null) {
    try {
        const data = localStorage.getItem(key);
        return data ? JSON.parse(data) : defaultValue;
    } catch {
        return defaultValue;
    }
}

/**
 * Сохранить данные в localStorage
 * @param {string} key - Ключ
 * @param {any} value - Значение
 */
function setStorage(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
        console.error('Storage error:', e);
    }
}

/**
 * Форматировать дату
 * @param {string|number} date - Дата
 * @returns {string}
 */
function formatDate(date) {
    const d = new Date(date);
    return d.toLocaleDateString('ru-RU', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
    });
}

// ============================================================
// Statistics Manager
// ============================================================

class StatsManager {
    constructor() {
        this.history = getStorage(STORAGE_KEYS.GAME_HISTORY, []);
        this.stats = this.calculateStats();
    }

    /**
     * Рассчитать общую статистику
     * @returns {object}
     */
    calculateStats() {
        if (this.history.length === 0) {
            return {
                totalGames: 0,
                totalCorrect: 0,
                totalQuestions: 0,
                accuracy: 0,
                bestScore: 0,
                byDifficulty: {
                    easy: { correct: 0, total: 0 },
                    normal: { correct: 0, total: 0 },
                    hard: { correct: 0, total: 0 },
                    insane: { correct: 0, total: 0 }
                }
            };
        }

        const stats = {
            totalGames: this.history.length,
            totalCorrect: 0,
            totalQuestions: 0,
            bestScore: 0,
            byDifficulty: {
                easy: { correct: 0, total: 0 },
                normal: { correct: 0, total: 0 },
                hard: { correct: 0, total: 0 },
                insane: { correct: 0, total: 0 }
            }
        };

        for (const game of this.history) {
            stats.totalCorrect += game.correct || 0;
            stats.totalQuestions += game.total || 0;
            stats.bestScore = Math.max(stats.bestScore, game.score || 0);

            const diff = game.difficulty || 'normal';
            if (stats.byDifficulty[diff]) {
                stats.byDifficulty[diff].correct += game.correct || 0;
                stats.byDifficulty[diff].total += game.total || 0;
            }
        }

        stats.accuracy = stats.totalQuestions > 0
            ? Math.round((stats.totalCorrect / stats.totalQuestions) * 100)
            : 0;

        return stats;
    }

    /**
     * Очистить всю статистику
     */
    clearAll() {
        this.history = [];
        this.stats = this.calculateStats();
        localStorage.removeItem(STORAGE_KEYS.GAME_HISTORY);
        localStorage.removeItem(STORAGE_KEYS.STATS);
    }

    async loadFromServer() {
        try {
            const r = await fetch("/api/history");
            const data = await r.json();
            if (Array.isArray(data)) {
                this.history = data;
                this.stats = this.calculateStats();
                // Cache to local storage
                setStorage(STORAGE_KEYS.GAME_HISTORY, data);
            }
        } catch (e) {
            console.error("Failed to load server history", e);
        }
    }
}

// ============================================================
// UI Renderer
// ============================================================

class StatsRenderer {
    constructor(statsManager) {
        this.manager = statsManager;
        this.elements = this.cacheElements();
    }

    /**
     * Кешировать DOM-элементы
     */
    cacheElements() {
        return {
            totalGames: document.getElementById('totalGames'),
            totalCorrect: document.getElementById('totalCorrect'),
            accuracy: document.getElementById('accuracy'),
            bestScore: document.getElementById('bestScore'),
            chartEmpty: document.getElementById('chartEmpty'),
            historyList: document.getElementById('historyList'),
            historyEmpty: document.getElementById('historyEmpty'),
            clearStats: document.getElementById('clearStats'),
            progressChart: document.getElementById('progressChart'),
            // Difficulty elements
            easyPercent: document.getElementById('easyPercent'),
            easyBar: document.getElementById('easyBar'),
            easyCorrect: document.getElementById('easyCorrect'),
            easyTotal: document.getElementById('easyTotal'),
            normalPercent: document.getElementById('normalPercent'),
            normalBar: document.getElementById('normalBar'),
            normalCorrect: document.getElementById('normalCorrect'),
            normalTotal: document.getElementById('normalTotal'),
            hardPercent: document.getElementById('hardPercent'),
            hardBar: document.getElementById('hardBar'),
            hardCorrect: document.getElementById('hardCorrect'),
            hardTotal: document.getElementById('hardTotal'),
            insanePercent: document.getElementById('insanePercent'),
            insaneBar: document.getElementById('insaneBar'),
            insaneCorrect: document.getElementById('insaneCorrect'),
            insaneTotal: document.getElementById('insaneTotal')
        };
    }

    /**
     * Отрисовать всю статистику
     */
    render() {
        this.renderSummary();
        this.renderDifficulty();
        this.renderHistory();
        this.renderChart();
    }

    /**
     * Отрисовать summary карточки
     */
    renderSummary() {
        const { stats } = this.manager;
        const el = this.elements;

        el.totalGames.textContent = stats.totalGames;
        el.totalCorrect.textContent = stats.totalCorrect;
        el.accuracy.textContent = `${stats.accuracy}%`;
        el.bestScore.textContent = stats.bestScore;

        // Animate numbers
        this.animateValue(el.totalGames, stats.totalGames);
        this.animateValue(el.totalCorrect, stats.totalCorrect);
        this.animateValue(el.bestScore, stats.bestScore);
    }

    /**
     * Анимировать число
     */
    animateValue(element, target) {
        const duration = 1000;
        const start = 0;
        const increment = target / (duration / 16);
        let current = start;

        const animate = () => {
            current += increment;
            if (current < target) {
                element.textContent = Math.floor(current);
                requestAnimationFrame(animate);
            } else {
                element.textContent = target;
            }
        };

        if (target > 0) {
            animate();
        }
    }

    /**
     * Отрисовать статистику по сложности
     */
    renderDifficulty() {
        const { byDifficulty } = this.manager.stats;
        const el = this.elements;

        for (const [diff, data] of Object.entries(byDifficulty)) {
            const percent = data.total > 0
                ? Math.round((data.correct / data.total) * 100)
                : 0;

            el[`${diff}Percent`].textContent = `${percent}%`;
            el[`${diff}Bar`].style.width = `${percent}%`;
            el[`${diff}Correct`].textContent = data.correct;
            el[`${diff}Total`].textContent = data.total;
        }
    }

    /**
     * Отрисовать историю игр
     */
    renderHistory() {
        const { history } = this.manager;
        const el = this.elements;

        if (history.length === 0) {
            el.historyEmpty.classList.remove('hidden');
            return;
        }

        el.historyEmpty.classList.add('hidden');

        // Sort by date (newest first)
        const sorted = [...history].sort((a, b) =>
            new Date(b.date) - new Date(a.date)
        );

        // Take last 20 games
        const recent = sorted.slice(0, 20);

        const html = recent.map(game => `
            <div class="history-item">
                <div class="history-date">${formatDate(game.date)}</div>
                <div class="history-score">${game.score}</div>
                <div class="history-details">
                    <span>${game.correct}/${game.total} правильных</span>
                    <span class="history-difficulty ${game.difficulty || 'normal'}">
                        ${this.getDifficultyLabel(game.difficulty)}
                    </span>
                </div>
            </div>
        `).join('');

        // Remove old items (keep the empty placeholder)
        const items = el.historyList.querySelectorAll('.history-item');
        items.forEach(item => item.remove());

        // Add new items
        el.historyEmpty.insertAdjacentHTML('beforebegin', html);
    }

    /**
     * Получить название сложности
     */
    getDifficultyLabel(difficulty) {
        const labels = {
            easy: 'Лёгкий',
            normal: 'Нормальный',
            hard: 'Сложный',
            insane: 'Безумный'
        };
        return labels[difficulty] || 'Нормальный';
    }

    /**
     * Отрисовать график прогресса
     */
    renderChart() {
        const { history } = this.manager;
        const el = this.elements;

        if (history.length < 2) {
            el.chartEmpty.classList.remove('hidden');
            return;
        }

        el.chartEmpty.classList.add('hidden');

        // Simple canvas chart (no external library)
        this.drawProgressChart();
    }

    /**
     * Нарисовать график на canvas
     */
    drawProgressChart() {
        const canvas = this.elements.progressChart;
        if (!canvas) return;

        const ctx = canvas.getContext('2d');
        const { history } = this.manager;

        // Sort by date
        const sorted = [...history].sort((a, b) =>
            new Date(a.date) - new Date(b.date)
        );

        // Take last 10 games for the chart
        const data = sorted.slice(-10);

        // Set canvas size
        const rect = canvas.parentElement.getBoundingClientRect();
        canvas.width = rect.width;
        canvas.height = rect.height;

        const width = canvas.width;
        const height = canvas.height;
        const padding = 40;
        const chartWidth = width - padding * 2;
        const chartHeight = height - padding * 2;

        // Clear
        ctx.clearRect(0, 0, width, height);

        if (data.length < 2) return;

        // Find max score
        const maxScore = Math.max(...data.map(g => g.score), 100);

        // Draw grid lines
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.lineWidth = 1;
        for (let i = 0; i <= 4; i++) {
            const y = padding + (chartHeight / 4) * i;
            ctx.beginPath();
            ctx.moveTo(padding, y);
            ctx.lineTo(width - padding, y);
            ctx.stroke();
        }

        // Calculate points
        const points = data.map((game, i) => ({
            x: padding + (chartWidth / (data.length - 1)) * i,
            y: padding + chartHeight - (game.score / maxScore) * chartHeight
        }));

        // Draw gradient fill
        const gradient = ctx.createLinearGradient(0, padding, 0, height - padding);
        gradient.addColorStop(0, 'rgba(0, 255, 135, 0.3)');
        gradient.addColorStop(1, 'rgba(0, 255, 135, 0)');

        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.moveTo(points[0].x, height - padding);
        points.forEach(p => ctx.lineTo(p.x, p.y));
        ctx.lineTo(points[points.length - 1].x, height - padding);
        ctx.closePath();
        ctx.fill();

        // Draw line
        ctx.strokeStyle = '#00ff87';
        ctx.lineWidth = 3;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';

        ctx.beginPath();
        points.forEach((p, i) => {
            if (i === 0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
        });
        ctx.stroke();

        // Draw points
        points.forEach(p => {
            ctx.fillStyle = '#0a0a1a';
            ctx.beginPath();
            ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#00ff87';
            ctx.beginPath();
            ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
            ctx.fill();
        });

        // Draw labels
        ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.font = '12px Outfit';
        ctx.textAlign = 'center';

        data.forEach((game, i) => {
            const x = padding + (chartWidth / (data.length - 1)) * i;
            ctx.fillText(game.score, x, height - 10);
        });
    }
}

// ============================================================
// Star Background
// ============================================================

function createStars() {
    const container = document.getElementById('stars');
    if (!container) return;

    const count = 50;

    for (let i = 0; i < count; i++) {
        const star = document.createElement('div');
        star.className = 'star';
        star.style.left = `${Math.random() * 100}%`;
        star.style.top = `${Math.random() * 100}%`;
        star.style.animationDelay = `${Math.random() * 3}s`;
        star.style.width = `${Math.random() * 2 + 1}px`;
        star.style.height = star.style.width;
        container.appendChild(star);
    }
}

// ============================================================
// Event Handlers
// ============================================================

function setupEventListeners(manager, renderer) {
    const clearBtn = document.getElementById('clearStats');

    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            if (confirm('Вы уверены, что хотите очистить всю статистику?')) {
                manager.clearAll();
                renderer.render();
            }
        });
    }

    // Redraw chart on resize
    let resizeTimeout;
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimeout);
        resizeTimeout = setTimeout(() => {
            renderer.drawProgressChart();
        }, 250);
    });
}

// ============================================================
// Initialization
// ============================================================

document.addEventListener('DOMContentLoaded', () => {
    createStars();

    const manager = new StatsManager();
    const renderer = new StatsRenderer(manager);

    renderer.render();
    setupEventListeners(manager, renderer);

    // Load from server and re-render
    manager.loadFromServer().then(() => renderer.render());

    console.log('📊 BrainStorm Stats loaded');
});
