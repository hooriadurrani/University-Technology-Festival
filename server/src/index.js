
import 'dotenv/config';
import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';

import routes from './routes.js';
import p09Routes from './p09.js';
import task3Routes from './task3.js';
import { ensureHistoricalInvoices } from './migrations.js';

const app = express();

app.set('trust proxy', 1);

// Security configuration
const cspDirectives = helmet.contentSecurityPolicy.getDefaultDirectives();

delete cspDirectives['img-src'];
delete cspDirectives['style-src'];
delete cspDirectives['font-src'];

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        ...cspDirectives,
        'img-src': [
          "'self'",
          'data:',
          'https://images.unsplash.com'
        ],
        'style-src': [
          "'self'",
          "'unsafe-inline'",
          'https://fonts.googleapis.com'
        ],
        'font-src': [
          "'self'",
          'data:',
          'https://fonts.gstatic.com'
        ]
      }
    }
  })
);

// CORS configuration
const allowedOrigins = (
  process.env.CLIENT_ORIGIN ||
  'http://localhost:5713,http://localhost:5173,http://localhost:5714'
)
  .split(',')
  .map(x => x.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) =>
      !origin || allowedOrigins.includes(origin)
        ? callback(null, true)
        : callback(new Error('Origin is not allowed by CORS.'))
  })
);

app.use(express.json({ limit: '1mb' }));

// Authentication rate limiting
app.use(
  '/api/auth',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 60
  })
);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ ok: true });
});

// API routes
app.use('/api', routes);
app.use('/api', p09Routes);
app.use('/api', task3Routes);

// Error handler
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(500).json({ message: 'Server error.' });
});

// MongoDB initialization
let initializationPromise;

async function initializeDatabase() {
  if (!initializationPromise) {
    initializationPromise = mongoose
      .connect(process.env.MONGO_URI)
      .then(async () => {
        console.log('MongoDB connected successfully');

        const count = await ensureHistoricalInvoices();

        if (count) {
          console.log(`Created ${count} historical invoice(s).`);
        }
      })
      .catch(error => {
        initializationPromise = null;
        throw error;
      });
  }

  return initializationPromise;
}

// Vercel serverless handler
export default async function handler(req, res) {
  try {
    await initializeDatabase();
    return app(req, res);
  } catch (error) {
    console.error('Backend initialization failed:', error);

    return res.status(500).json({
      message: 'Server initialization failed.'
    });
  }
}

// Local development server
if (!process.env.VERCEL) {
  const port = process.env.PORT || 5000;

  initializeDatabase()
    .then(() => {
      app.listen(port, () => {
        console.log(`API running on ${port}`);
      });
    })
    .catch(error => {
      console.error('MongoDB connection failed:', error);
      process.exitCode = 1;
    });
}
