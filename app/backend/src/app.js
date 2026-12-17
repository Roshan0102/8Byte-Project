const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const client = require('prom-client');
const productRoutes = require('./routes/productRoutes');
const db = require('./db');
const { initDatabase } = require('./db/init');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5002;

// Prometheus metrics setup (Part 3: request rate, error rate, latency)
client.collectDefaultMetrics();

const httpRequestsTotal = new client.Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status_code'],
});

const httpRequestDuration = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.05, 0.1, 0.3, 0.5, 1, 2],
});

// Middlewares
app.use(cors());
app.use(express.json());

// Request logging & metrics middleware
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = (Date.now() - start) / 1000;
    const route = req.route ? req.route.path : req.path;
    httpRequestsTotal.inc({ method: req.method, route, status_code: res.statusCode });
    httpRequestDuration.observe({ method: req.method, route, status_code: res.statusCode }, duration);
    console.log(`[Product Service] ${req.method} ${req.path} ${res.statusCode} - ${duration}s`);
  });
  next();
});

// Prometheus metrics endpoint
app.get('/metrics', async (req, res) => {
  res.set('Content-Type', client.register.contentType);
  res.end(await client.register.metrics());
});

// API Routes
app.use('/api/products', productRoutes);

// Health & Readiness endpoints
app.get('/health', (req, res) => {
  return res.status(200).json({
    status: 'UP',
    service: 'product-service',
    timestamp: new Date().toISOString(),
  });
});

app.get('/ready', async (req, res) => {
  try {
    await db.query('SELECT 1');
    return res.status(200).json({
      status: 'READY',
      service: 'product-service',
      database: 'connected',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Readiness Database Error:', error.message);
    return res.status(500).json({
      status: 'NOT_READY',
      service: 'product-service',
      database: 'disconnected',
      error: error.message,
      timestamp: new Date().toISOString(),
    });
  }
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('[Product Service Error]:', err.stack);
  res.status(500).json({ error: 'Something went wrong inside Product Service!' });
});

// Start server only when run directly (not when imported by tests)
if (require.main === module) {
  initDatabase()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`Product Service running on port ${PORT}`);
      });
    })
    .catch((err) => {
      console.error('Failed to initialize database:', err.message);
      process.exit(1);
    });
}

module.exports = app;