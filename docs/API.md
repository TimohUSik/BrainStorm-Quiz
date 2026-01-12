# BrainStorm Quiz API Documentation

## Базовая информация

| Параметр | Значение |
|----------|----------|
| Base URL | `http://127.0.0.1:8001` |
| Content-Type | `application/json` |
| Авторизация | Bearer Token |

---

## Аутентификация

Защищённые endpoints требуют заголовок `Authorization`:

```http
Authorization: Bearer admin123
```

Для получения токена используйте endpoint `/api/admin/login`.

---

## Endpoints

### Health Check

#### `GET /health`
Проверка работоспособности сервера.

**Ответ:**
```json
{
  "status": "ok"
}
```

---

### Авторизация администратора

#### `POST /api/admin/login`
Авторизация для доступа к защищённым endpoints.

**Тело запроса:**
```json
{
  "password": "admin123"
}
```

**Успешный ответ (200):**
```json
{
  "token": "admin123"
}
```

**Ошибка (401):**
```json
{
  "error": "Invalid password"
}
```

---

### Вопросы (публичные)

#### `GET /api/questions`
Получить список всех вопросов.

**Ответ (200):**
```json
[
  {
    "id": 1,
    "question": "Какой язык программирования самый популярный?",
    "options": ["Python", "JavaScript", "Java", "C++"],
    "answerIndex": 1,
    "difficulty": "normal",
    "category": "Программирование"
  }
]
```

---

#### `GET /api/questions/:id`
Получить вопрос по ID.

**Параметры пути:**
| Параметр | Тип | Описание |
|----------|-----|----------|
| id | number | ID вопроса |

**Успешный ответ (200):**
```json
{
  "id": 1,
  "question": "...",
  "options": ["A", "B", "C", "D"],
  "answerIndex": 0,
  "difficulty": "normal",
  "category": "Общие"
}
```

**Ошибка (404):**
```json
{
  "error": "Not found"
}
```

---

### Вопросы (защищённые)

> ⚠️ Все endpoints ниже требуют заголовок `Authorization: Bearer <token>`

#### `POST /api/questions`
Создать новый вопрос.

**Заголовки:**
```http
Authorization: Bearer admin123
Content-Type: application/json
```

**Тело запроса:**
```json
{
  "question": "Текст вопроса?",
  "options": ["Вариант A", "Вариант B", "Вариант C", "Вариант D"],
  "answerIndex": 0,
  "difficulty": "normal",
  "category": "Категория"
}
```

**Поля:**
| Поле | Тип | Обязательное | Описание |
|------|-----|--------------|----------|
| question | string | ✅ | Текст вопроса |
| options | string[] | ✅ | Варианты ответов (минимум 2) |
| answerIndex | number | ✅ | Индекс правильного ответа (0-based) |
| difficulty | string | ❌ | `easy` \| `normal` \| `hard` \| `insane` |
| category | string | ❌ | Категория вопроса |

**Успешный ответ (201):**
```json
{
  "id": 42,
  "question": "Текст вопроса?",
  "options": ["Вариант A", "Вариант B", "Вариант C", "Вариант D"],
  "answerIndex": 0,
  "difficulty": "normal",
  "category": "Категория"
}
```

**Ошибки:**
| Код | Описание |
|-----|----------|
| 400 | Ошибка валидации |
| 401 | Не авторизован |
| 403 | Доступ запрещён |

---

#### `PUT /api/questions/:id`
Обновить существующий вопрос.

**Параметры пути:**
| Параметр | Тип | Описание |
|----------|-----|----------|
| id | number | ID вопроса |

**Тело запроса:** аналогично POST

**Успешный ответ (200):** обновлённый вопрос

**Ошибки:**
| Код | Описание |
|-----|----------|
| 400 | Ошибка валидации |
| 401 | Не авторизован |
| 404 | Вопрос не найден |

---

#### `DELETE /api/questions/:id`
Удалить вопрос.

**Параметры пути:**
| Параметр | Тип | Описание |
|----------|-----|----------|
| id | number | ID вопроса |

**Успешный ответ:** `204 No Content`

**Ошибки:**
| Код | Описание |
|-----|----------|
| 401 | Не авторизован |
| 404 | Вопрос не найден |

---

### Журнал посещений (защищённый)

#### `GET /api/visitors`
Получить список посетителей сайта (только для админа).

**Заголовки:**
```http
Authorization: Bearer admin123
```

**Успешный ответ (200):**
```json
[
  {
    "timestamp": 1736668800000,
    "ip": "::1",
    "userAgent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0",
    "page": "/",
    "referer": null
  }
]
```

**Поля:**
| Поле | Тип | Описание |
|------|-----|----------|
| timestamp | number | Unix timestamp визита |
| ip | string | IP-адрес посетителя |
| userAgent | string | User-Agent браузера |
| page | string | Посещённая страница |
| referer | string \| null | Откуда пришёл посетитель |

**Ошибки:**
| Код | Описание |
|-----|----------|
| 401 | Не авторизован |

---

## Примеры использования

### JavaScript (fetch)

```javascript
// Получить все вопросы
const questions = await fetch('http://127.0.0.1:8001/api/questions')
  .then(r => r.json());

// Создать вопрос (требует авторизации)
const newQuestion = await fetch('http://127.0.0.1:8001/api/questions', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': 'Bearer admin123'
  },
  body: JSON.stringify({
    question: 'Сколько будет 2 + 2?',
    options: ['3', '4', '5', '22'],
    answerIndex: 1,
    difficulty: 'easy'
  })
}).then(r => r.json());
```

### cURL

```bash
# Получить все вопросы
curl http://127.0.0.1:8001/api/questions

# Авторизация
curl -X POST http://127.0.0.1:8001/api/admin/login \
  -H "Content-Type: application/json" \
  -d '{"password":"admin123"}'

# Создать вопрос
curl -X POST http://127.0.0.1:8001/api/questions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer admin123" \
  -d '{"question":"Test?","options":["A","B"],"answerIndex":0}'
```

---

## Коды ошибок

| Код | Описание |
|-----|----------|
| 200 | Успешный запрос |
| 201 | Ресурс создан |
| 204 | Успешно, без содержимого |
| 400 | Ошибка валидации |
| 401 | Не авторизован |
| 403 | Доступ запрещён |
| 404 | Ресурс не найден |
| 500 | Внутренняя ошибка сервера |
