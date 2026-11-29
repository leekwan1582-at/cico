/**
 * @file React Crypto Daily Alerts – Express 5 REST API Server Entry Point
 * @description Configures Express 5 application, CORS with credentials support,
 * JSON & URL-encoded body parsers, static assets, EJS fallback views, REST API routes,
 * 404 guard, and global structured JSON error handling.
 * @module index
 */

const express = require('express');
const path = require('path');
const dotenv = require('dotenv');

// Load environment variables
dotenv.config();

const alertRoutes = require('./routes/alertRoutes');
const schedulerService = require('./services/schedulerService');

const app = express();
const port = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

// CORS Middleware with credentials support for React Vite dev server (localhost:5173)
app.use((req, res, next) => {
  const origin = req.headers.origin;
  const allowedOrigin = process.env.CORS_ORIGIN || origin || 'http://localhost:5173';
  if (origin) {
    res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With, Accept');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }
  next();
});

// Middleware for parsing JSON, form inputs, and static assets
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Configure View Engine (retained for backward compatibility & print view tests)
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Mount Alerts & Market Intelligence Routes
app.use('/', alertRoutes);

// 404 Catch-All Middleware for unmapped routes
app.use((req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({
      success: false,
      error: 'API endpoint not found',
    });
  }
  res.status(404).send('Page Not Found');
});

// Global Error Handling Middleware (returns structured JSON for /api/* routes)
app.use((err, req, res, next) => {
  console.error('Internal Server Error:', err);
  if (res.headersSent) {
    return next(err);
  }
  if (req.path.startsWith('/api/') || req.xhr || req.headers.accept?.includes('application/json')) {
    return res.status(err.status || 500).json({
      success: false,
      error: err.message || 'Internal Server Error',
    });
  }
  res.status(500).send('Internal Server Error');
});

// Start server if executed directly
if (require.main === module) {
  app.listen(port, '0.0.0.0', () => {
    console.log(`React Crypto Alerts API server listening at http://0.0.0.0:${port}`);
    // Start automated cron background price polling
    schedulerService.startScheduler();
  });
}

module.exports = app;
