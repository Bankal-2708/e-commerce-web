import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '.env') });



import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';

import { connectDB } from './src/config/db.js';
import authRoutes from './src/routes/auth.js';
import productRoutes from './src/routes/product.js';
import virtualTryOnRoutes from './src/routes/virtualTryOn.js';
import aiStylistRoutes from './src/routes/aiStylist.js';
import wishlistRoutes from './src/routes/wishlist.js';
import adminUsersRoutes from './src/routes/adminUsers.js';
import adminSellersRoutes from './src/routes/adminSellers.js';

const app = express();
const PORT = process.env.PORT || 5000;

// CORS
app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
  })
);

// Body Parsers
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));
app.use(cookieParser());

//  ROUTES
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/virtual-tryon', virtualTryOnRoutes);
app.use('/api/ai-stylist', aiStylistRoutes);
app.use('/api/wishlist', wishlistRoutes);
app.use('/api/admin/users', adminUsersRoutes);
app.use('/api/admin/sellers', adminSellersRoutes);

app.get('/', (req, res) => {
  res.status(200).json({
    status: 'success',
    message: 'Oryanta Backend API is running 🚀',
  });
});

// 404 Handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Cannot ${req.method} ${req.originalUrl} - Route not found`,
  });
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  const status = err.status || (err.name === 'ValidationError' || err.name === 'CastError' || err.name === 'MulterError' ? 400 : 500);
  res.status(status).json({
    success: false,
    message: status === 500 ? 'Internal Server Error' : err.message,
  });
});

// Start Server
const startServer = async () => {
  try {
    // EMAIL VARIABLES BHI YAHAN ADD KAR DIYE HAIN CHECK KARNE KE LIYE
    const requiredEnv = ['MONGO_URI', 'JWT_SECRET', 'EMAIL_USER', 'EMAIL_PASS'];
    const missing = requiredEnv.filter((key) => !process.env[key]);

    if (missing.length > 0) {
      console.error(`❌ Missing required env vars: ${missing.join(', ')}`);
      process.exit(1);
    }

    //  DEBUGGING KE LIYE: Check karein ki email load hua ya nahi
    console.log(`📧 Email User loaded: ${process.env.EMAIL_USER ? "YES" : "NO"}`);
    console.log(`🔑 Email Pass loaded: ${process.env.EMAIL_PASS ? "YES" : "NO"}`);

    await connectDB();

    app.listen(PORT, () => {
      console.log(`🚀 Server running on http://localhost:${PORT}`);
      console.log(`📦 Mode: ${process.env.NODE_ENV || 'development'}`);
      console.log(`🌐 CORS allowed: ${process.env.CLIENT_URL || 'http://localhost:5173'}`);
    });
  } catch (error) {
    console.error('❌ Failed to start server:', error.message);
    process.exit(1);
  }
};

startServer();

export default app;


