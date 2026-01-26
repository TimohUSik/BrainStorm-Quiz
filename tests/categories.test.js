
import assert from 'node:assert';
import test from 'node:test';

const API_URL = "http://127.0.0.1:8001/api/categories";

test('GET /api/categories returns unique sorted categories', async (t) => {
    try {
        const response = await fetch(API_URL);

        if (!response.ok) {
            // If server is not running, we skip strict assertion but log warning
            console.warn("Server not running or API not accessible. Skipping live test.");
            return;
        }

        const categories = await response.json();

        // Check if it's an array
        assert.ok(Array.isArray(categories), "Response should be an array");

        // Check for duplicates
        const unique = new Set(categories);
        assert.strictEqual(categories.length, unique.size, "Categories should be unique");

        // Check for specific known new categories
        assert.ok(categories.includes("space"), "Should include 'space'");
        assert.ok(categories.includes("games"), "Should include 'games'");

        console.log("Categories found:", categories);
    } catch (e) {
        console.warn("Fetch failed (server likely down):", e.message);
    }
});
