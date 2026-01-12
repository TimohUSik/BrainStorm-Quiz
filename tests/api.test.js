/**
 * BrainStorm Quiz - API Tests
 * Unit-тесты REST API с использованием Node.js test runner
 * @version 1.0.0
 * 
 * Запуск: node --test tests/api.test.js
 * Требование: сервер должен быть запущен на http://127.0.0.1:8001
 */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';

const BASE_URL = 'http://127.0.0.1:8001';
const ADMIN_PASSWORD = 'admin123';

/**
 * Вспомогательная функция для HTTP-запросов
 * @param {string} endpoint - URL endpoint
 * @param {object} options - Опции fetch
 * @returns {Promise<{status: number, data: any}>}
 */
async function request(endpoint, options = {}) {
    const url = `${BASE_URL}${endpoint}`;
    const { headers: customHeaders, ...restOptions } = options;

    const res = await fetch(url, {
        ...restOptions,
        headers: {
            'Content-Type': 'application/json',
            ...customHeaders
        }
    });

    let data = null;
    const contentType = res.headers.get('content-type');
    if (contentType && contentType.includes('application/json')) {
        data = await res.json();
    }

    return { status: res.status, data };
}

/**
 * Добавляет заголовок авторизации
 * @param {string} token - Токен авторизации
 * @returns {object}
 */
function authHeader(token = ADMIN_PASSWORD) {
    return { Authorization: `Bearer ${token}` };
}

// ============================================================
// Тесты Health Check
// ============================================================

describe('Health Check', () => {
    it('GET /health возвращает статус ok', async () => {
        const { status, data } = await request('/health');

        assert.strictEqual(status, 200, 'Статус должен быть 200');
        assert.strictEqual(data.status, 'ok', 'status должен быть "ok"');
    });
});

// ============================================================
// Тесты получения вопросов (публичные)
// ============================================================

describe('GET /api/questions', () => {
    it('возвращает массив вопросов', async () => {
        const { status, data } = await request('/api/questions');

        assert.strictEqual(status, 200, 'Статус должен быть 200');
        assert.ok(Array.isArray(data), 'Ответ должен быть массивом');
    });

    it('каждый вопрос имеет обязательные поля', async () => {
        const { data } = await request('/api/questions');

        if (data.length > 0) {
            const question = data[0];
            assert.ok('id' in question, 'Вопрос должен иметь id');
            assert.ok('question' in question, 'Вопрос должен иметь question');
            assert.ok('options' in question, 'Вопрос должен иметь options');
            assert.ok('answerIndex' in question, 'Вопрос должен иметь answerIndex');
        }
    });
});

describe('GET /api/questions/:id', () => {
    it('возвращает вопрос по существующему ID', async () => {
        // Сначала получаем список, чтобы знать существующий ID
        const { data: questions } = await request('/api/questions');

        if (questions.length > 0) {
            const id = questions[0].id;
            const { status, data } = await request(`/api/questions/${id}`);

            assert.strictEqual(status, 200, 'Статус должен быть 200');
            assert.strictEqual(data.id, id, 'ID должен совпадать');
        }
    });

    it('возвращает 404 для несуществующего ID', async () => {
        const { status, data } = await request('/api/questions/999999');

        assert.strictEqual(status, 404, 'Статус должен быть 404');
        assert.ok(data.error, 'Должна быть ошибка');
    });
});

// ============================================================
// Тесты авторизации
// ============================================================

describe('POST /api/admin/login', () => {
    it('успешная авторизация с правильным паролем', async () => {
        const { status, data } = await request('/api/admin/login', {
            method: 'POST',
            body: JSON.stringify({ password: ADMIN_PASSWORD })
        });

        assert.strictEqual(status, 200, 'Статус должен быть 200');
        assert.ok(data.token, 'Должен вернуться токен');
    });

    it('ошибка авторизации с неправильным паролем', async () => {
        const { status, data } = await request('/api/admin/login', {
            method: 'POST',
            body: JSON.stringify({ password: 'wrong_password' })
        });

        assert.strictEqual(status, 401, 'Статус должен быть 401');
        assert.ok(data.error, 'Должна быть ошибка');
    });
});

// ============================================================
// Тесты CRUD операций (требуют авторизации)
// ============================================================

describe('CRUD операции с вопросами', () => {
    let createdQuestionId = null;

    const testQuestion = {
        question: 'Тестовый вопрос для API теста?',
        options: ['Вариант A', 'Вариант B', 'Вариант C', 'Вариант D'],
        answerIndex: 0,
        difficulty: 'normal',
        category: 'Тестирование'
    };

    it('POST /api/questions без авторизации возвращает 401', async () => {
        const { status } = await request('/api/questions', {
            method: 'POST',
            body: JSON.stringify(testQuestion)
        });

        assert.strictEqual(status, 401, 'Без авторизации должен быть 401');
    });

    it('POST /api/questions с авторизацией создаёт вопрос', async () => {
        const { status, data } = await request('/api/questions', {
            method: 'POST',
            headers: authHeader(),
            body: JSON.stringify(testQuestion)
        });

        assert.strictEqual(status, 201, 'Статус должен быть 201');
        assert.ok(data.id, 'Должен вернуться ID');
        assert.strictEqual(data.question, testQuestion.question);

        createdQuestionId = data.id;
    });

    it('PUT /api/questions/:id обновляет вопрос', async () => {
        if (!createdQuestionId) {
            console.log('Пропуск: вопрос не был создан');
            return;
        }

        const updatedQuestion = {
            ...testQuestion,
            question: 'Обновлённый тестовый вопрос?'
        };

        const { status, data } = await request(`/api/questions/${createdQuestionId}`, {
            method: 'PUT',
            headers: authHeader(),
            body: JSON.stringify(updatedQuestion)
        });

        assert.strictEqual(status, 200, 'Статус должен быть 200');
        assert.strictEqual(data.question, updatedQuestion.question);
    });

    it('DELETE /api/questions/:id удаляет вопрос', async () => {
        if (!createdQuestionId) {
            console.log('Пропуск: вопрос не был создан');
            return;
        }

        const { status } = await request(`/api/questions/${createdQuestionId}`, {
            method: 'DELETE',
            headers: authHeader()
        });

        assert.strictEqual(status, 204, 'Статус должен быть 204');

        // Проверяем, что вопрос действительно удалён
        const { status: getStatus } = await request(`/api/questions/${createdQuestionId}`);
        assert.strictEqual(getStatus, 404, 'Удалённый вопрос должен возвращать 404');
    });
});

// ============================================================
// Тесты валидации
// ============================================================

describe('Валидация данных', () => {
    it('POST с пустым question возвращает 400', async () => {
        const { status, data } = await request('/api/questions', {
            method: 'POST',
            headers: authHeader(),
            body: JSON.stringify({
                question: '',
                options: ['A', 'B'],
                answerIndex: 0
            })
        });

        assert.strictEqual(status, 400, 'Статус должен быть 400');
        assert.ok(data.error, 'Должна быть ошибка валидации');
    });

    it('POST с некорректным answerIndex возвращает 400', async () => {
        const { status, data } = await request('/api/questions', {
            method: 'POST',
            headers: authHeader(),
            body: JSON.stringify({
                question: 'Тест?',
                options: ['A', 'B'],
                answerIndex: 5 // Выходит за пределы options
            })
        });

        assert.strictEqual(status, 400, 'Статус должен быть 400');
        assert.ok(data.error, 'Должна быть ошибка валидации');
    });

    it('POST с менее чем 2 вариантами возвращает 400', async () => {
        const { status, data } = await request('/api/questions', {
            method: 'POST',
            headers: authHeader(),
            body: JSON.stringify({
                question: 'Тест?',
                options: ['A'], // Только 1 вариант
                answerIndex: 0
            })
        });

        assert.strictEqual(status, 400, 'Статус должен быть 400');
        assert.ok(data.error, 'Должна быть ошибка валидации');
    });
});

console.log('🧪 BrainStorm Quiz API Tests');
console.log('📌 Убедитесь, что сервер запущен: cd server && node index.js');
