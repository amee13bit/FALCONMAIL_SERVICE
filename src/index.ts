import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import oauthRoutes from './routes/oauth.routes';
import accountRoutes from './routes/account.routes';
import emailRoutes from './routes/email.routes';
import { errorHandler } from './middleware/error.middleware';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4000;

// Middleware
app.use(cors({
  origin: process.env.CRM_FRONTEND_URL || 'http://localhost:5173',
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check route
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    message: 'Falcon Email Service is running',
    timestamp: new Date().toISOString()
  });
});

// API Routes
app.use('/api/oauth', oauthRoutes);
app.use('/api/accounts', accountRoutes);
app.use('/api/emails', emailRoutes);

// Error handling middleware (must be last)
app.use(errorHandler);

// Start server
app.listen(PORT, () => {
  console.log(`✅ Falcon Email Service running on port ${PORT}`);
  console.log(`📧 Environment: ${process.env.NODE_ENV}`);
  console.log(`🔗 Health check: http://localhost:${PORT}/api/health`);
  console.log(`🔑 Gmail Client ID configured: ${process.env.GMAIL_CLIENT_ID ? 'Yes' : 'No'}`);
  if (process.env.GMAIL_CLIENT_ID) {
    console.log(`   Client ID: ${process.env.GMAIL_CLIENT_ID.substring(0, 20)}...`);
  }
});

export default app;
