import express from "express";
import cors from "cors";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const app = express();
app.use(cors());
app.use(express.json());

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Serve static files from web folder
const webDir = path.join(__dirname, "..", "web");
app.use(express.static(webDir));

// Redirect root to game.html
app.get("/", (req, res) => res.sendFile(path.join(webDir, "game.html")));

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "admin123";

const DB_PATH = path.join(__dirname, "questions.json");
const VISITORS_PATH = path.join(__dirname, "visitors.json");
const HISTORY_PATH = path.join(__dirname, "history.json");

function writeDb(items) {
    fs.writeFileSync(DB_PATH, JSON.stringify(items, null, 2), "utf-8");
}

function readDb() {
    try {
        if (!fs.existsSync(DB_PATH)) {
            writeDb([]);
            return [];
        }
        const raw = fs.readFileSync(DB_PATH, "utf-8").trim();
        if (!raw) return [];
        const data = JSON.parse(raw);
        return Array.isArray(data) ? data : [];
    } catch (e) {
        console.error("DB file is corrupted, resetting questions.json", e);
        try { fs.copyFileSync(DB_PATH, DB_PATH + ".broken"); } catch { }
        writeDb([]);
        return [];
    }
}

function nextId(items) {
    return items.length ? Math.max(...items.map((x) => x.id)) + 1 : 1;
}

function validateQuestion(body) {
    if (!body || typeof body.question !== "string" || body.question.trim() === "")
        return "question is required";

    if (!Array.isArray(body.options) || body.options.length < 2)
        return "options must be array length >= 2";

    if (!Number.isInteger(body.answerIndex)) return "answerIndex must be integer";

    if (body.answerIndex < 0 || body.answerIndex >= body.options.length)
        return "answerIndex out of range";

    if (body.difficulty !== undefined) {
        const d = String(body.difficulty);
        if (!["easy", "normal", "hard", "insane"].includes(d)) {
            return "difficulty must be easy|normal|hard|insane";
        }
    }

    return null;
}

function requireAdmin(req, res, next) {
    const header = req.headers["authorization"] || "";
    if (!header.startsWith("Bearer ")) return res.status(401).json({ error: "Not authenticated" });
    const token = header.slice("Bearer ".length).trim();
    if (token !== ADMIN_PASSWORD) return res.status(403).json({ error: "Forbidden" });
    next();
}

// ===== Visitor Tracking =====
function readVisitors() {
    try {
        if (!fs.existsSync(VISITORS_PATH)) return [];
        const raw = fs.readFileSync(VISITORS_PATH, "utf-8").trim();
        if (!raw) return [];
        return JSON.parse(raw);
    } catch {
        return [];
    }
}

function writeVisitors(list) {
    // Keep only last 500 entries
    const trimmed = list.slice(-500);
    fs.writeFileSync(VISITORS_PATH, JSON.stringify(trimmed, null, 2), "utf-8");
}

function logVisitor(req) {
    const visitors = readVisitors();
    const entry = {
        timestamp: Date.now(),
        ip: req.ip || req.connection?.remoteAddress || "unknown",
        userAgent: req.headers["user-agent"] || "unknown",
        page: req.originalUrl || req.url,
        referer: req.headers["referer"] || null
    };
    visitors.push(entry);
    writeVisitors(visitors);
}

// Middleware to log page visits (only HTML pages, not API/assets)
app.use((req, res, next) => {
    const url = req.originalUrl || req.url;
    // Log only main pages, not assets
    if (url === "/" || url.endsWith(".html")) {
        logVisitor(req);
    }
    next();
});

app.get("/health", (req, res) => res.json({ status: "ok" }));

app.post("/api/admin/login", (req, res) => {
    const password = String(req.body?.password || "");
    if (password !== ADMIN_PASSWORD) return res.status(401).json({ error: "Invalid password" });
    return res.json({ token: ADMIN_PASSWORD });
});

// Get visitors (admin only)
app.get("/api/visitors", requireAdmin, (req, res) => {
    const visitors = readVisitors();
    // Return newest first
    res.json(visitors.reverse());
});

// Public read
app.get("/api/questions", (req, res) => res.json(readDb()));

app.get("/api/categories", (req, res) => {
    const items = readDb();
    const categories = [...new Set(items.map(i => i.category).filter(c => c))];
    res.json(categories.sort());
});

app.get("/api/questions/:id", (req, res) => {
    const id = Number(req.params.id);
    const items = readDb();
    const q = items.find((x) => x.id === id);
    if (!q) return res.status(404).json({ error: "Not found" });
    res.json(q);
});

// Admin write
app.post("/api/questions", requireAdmin, (req, res) => {
    const err = validateQuestion(req.body);
    if (err) return res.status(400).json({ error: err });

    const items = readDb();
    const item = {
        id: nextId(items),
        question: req.body.question.trim(),
        options: req.body.options.map((x) => String(x)),
        answerIndex: req.body.answerIndex,
        difficulty: req.body.difficulty || "normal",
        category: req.body.category || null,
    };
    items.push(item);
    writeDb(items);
    res.status(201).json(item);
});

app.put("/api/questions/:id", requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    const err = validateQuestion(req.body);
    if (err) return res.status(400).json({ error: err });

    const items = readDb();
    const idx = items.findIndex((x) => x.id === id);
    if (idx === -1) return res.status(404).json({ error: "Not found" });

    items[idx] = {
        id,
        question: req.body.question.trim(),
        options: req.body.options.map((x) => String(x)),
        answerIndex: req.body.answerIndex,
        difficulty: req.body.difficulty || items[idx].difficulty || "normal",
        category: req.body.category ?? items[idx].category ?? null,
    };
    writeDb(items);
    res.json(items[idx]);
});

app.delete("/api/questions/:id", requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    const items = readDb();
    const filtered = items.filter((x) => x.id !== id);
    if (filtered.length === items.length) return res.status(404).json({ error: "Not found" });
    writeDb(filtered);
    writeDb(filtered);
    res.status(204).send();
});

// ===== History Sync =====
function readHistory() {
    try {
        if (!fs.existsSync(HISTORY_PATH)) return [];
        const raw = fs.readFileSync(HISTORY_PATH, "utf-8").trim();
        return raw ? JSON.parse(raw) : [];
    } catch (e) {
        console.error("History file corrupted", e);
        return [];
    }
}

function writeHistory(data) {
    // Limit history to last 1000 games to prevent infinite growth
    const limited = data.slice(-1000);
    fs.writeFileSync(HISTORY_PATH, JSON.stringify(limited, null, 2), "utf-8");
}

app.get("/api/history", (req, res) => {
    res.json(readHistory());
});

app.post("/api/history", (req, res) => {
    const entry = req.body;
    if (!entry || typeof entry !== "object") return res.status(400).json({ error: "Invalid data" });

    // Add server timestamp just in case
    if (!entry.date) entry.date = new Date().toISOString();

    const list = readHistory();
    list.push(entry);
    writeHistory(list);
    res.json({ success: true, count: list.length });
});

app.use((err, req, res, next) => {
    console.error("UNHANDLED ERROR:", err);
    res.status(500).json({ error: "Internal server error" });
});

const PORT = Number(process.env.PORT || 8001);
app.listen(PORT, () => console.log(`⚡ BrainStorm Server: http://127.0.0.1:${PORT}`));
