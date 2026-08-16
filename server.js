require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const rateLimit = require('express-rate-limit');
const morgan = require('morgan');

const authRoutes = require('./routes/auth');
const trackingRoutes = require('./routes/tracking');
const shippingRoutes = require('./routes/shipping');
const adminRoutes = require('./routes/admin');
const chatRoutes = require('./routes/chat');
const supportRoutes = require('./routes/support');
const userRoutes = require('./routes/user');

const { seedData } = require('./data/seed');

const app = express();
const PORT = process.env.PORT || 5000;

// Seed demo data
seedData();

// Middleware
app.use(cors());
app.use(morgan('dev'));
app.use(express.json({ limit: '10mb' }));

// Security headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Rate limiters — configurable via .env
// Window resets automatically after windowMs (default 15 min = 900000ms)
const windowMs = parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000;
const maxRequests = parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100;
const authWindowMs = parseInt(process.env.AUTH_RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000;
const authMaxRequests = parseInt(process.env.AUTH_RATE_LIMIT_MAX_REQUESTS) || 10;

const apiLimiter = rateLimit({
  windowMs: windowMs,
  max: maxRequests,
  message: { error: 'Too many requests, please try again later' },
  standardHeaders: true,
  legacyHeaders: false
});

const authLimiter = rateLimit({
  windowMs: authWindowMs,
  max: authMaxRequests,
  message: { error: 'Too many authentication attempts, please try again later' },
  standardHeaders: true,
  legacyHeaders: false
});

// API Routes with rate limiting
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/tracking', apiLimiter, trackingRoutes);
app.use('/api/shipping', apiLimiter, shippingRoutes);
app.use('/api/admin', apiLimiter, adminRoutes);
app.use('/api/chat', apiLimiter, chatRoutes);
app.use('/api/support', apiLimiter, supportRoutes);
app.use('/api/user', apiLimiter, userRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Serve frontend static files
app.use(express.static(path.join(__dirname, '../fedex-track')));

// SPA fallback — serve index.html for all non-API routes
app.use((req, res, next) => {
  if (req.method === 'GET' && !req.path.startsWith('/api')) {
    res.sendFile(path.join(__dirname, '../fedex-track/index.html'));
  } else {
    next();
  }
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Server error:', err.message);
  res.status(500).json({ error: 'Internal server error' });
});

const server = app.listen(PORT, () => {
  console.log(`FedEx Clone Backend running on http://localhost:${PORT}`);
  console.log(`Frontend served from: ${path.join(__dirname, '../fedex-track')}`);
  console.log(`Rate limits: API=${maxRequests} req/${windowMs/1000}s, Auth=${authMaxRequests} req/${authWindowMs/1000}s`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received. Shutting down gracefully...');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT received. Shutting down...');
  process.exit(0);
});
