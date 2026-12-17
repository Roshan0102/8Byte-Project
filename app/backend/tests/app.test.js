const { describe, it } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const app = require('../src/app');

// Pure helper for unit test
function isValidProduct(product) {
    return Boolean(product && typeof product.name === 'string' && product.price > 0);
}

describe('Unit Tests - Product Validation', () => {
    it('accepts a valid product', () => {
        assert.strictEqual(isValidProduct({ name: 'Laptop', price: 999.99 }), true);
    });

    it('rejects a product with non-positive price', () => {
        assert.strictEqual(isValidProduct({ name: 'Laptop', price: -10 }), false);
    });
});

describe('Integration Tests - HTTP Endpoints', () => {
    it('GET /health returns 200 UP', async () => {
        const res = await request(app).get('/health');
        assert.strictEqual(res.statusCode, 200);
        assert.strictEqual(res.body.status, 'UP');
    });

    it('GET /metrics returns Prometheus metrics', async () => {
        const res = await request(app).get('/metrics');
        assert.strictEqual(res.statusCode, 200);
        assert.ok(res.text.includes('http_requests_total'));
    });
});