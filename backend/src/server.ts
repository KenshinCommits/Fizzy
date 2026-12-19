import http from 'http';
import app from './app.js';
import { config } from './config/index.js';
import { connectDatabase } from './config/database.js';
import { logger } from './config/logger.js';
import { initializeSocket } from './realtime/socketManager.js';
import { scoringService } from './services/scoringService.js';
import { User } from './models/User.js';

const server = http.createServer(app);

async function ensureDemoAdmin() {
  const email = 'demo@123.com';
  const existing = await User.findOne({ email });
  if (existing) {
    if (existing.role !== 'admin' || !existing.isActive) {
      existing.role = 'admin';
      existing.isActive = true;
      await existing.save();
    }
    return;
  }

  await User.create({
    email,
    password: '123456',
    firstName: 'Demo',
    lastName: 'Admin',
    role: 'admin',
    customerType: 'd2c',
    isActive: true,
  });
  logger.info('Demo admin account is ready');
}

// Initialize Socket.IO
initializeSocket(server);

// Start server
const startServer = async () => {
  try {
    // Connect to database
    await connectDatabase();
    await ensureDemoAdmin();
    
    // Initialize scoring service
    await scoringService.initialize();
    
    // Default to 127.0.0.1 locally to avoid the macOS AirPlay conflict on 0.0.0.0:5000.
    // Containers and hosted deploys must set HOST=0.0.0.0 to be reachable.
    const host = process.env.HOST || '127.0.0.1';
    server.listen(config.port as number, host, () => {
      logger.info(`🚀 Fizzi Backend running on http://${host}:${config.port}`);
      logger.info(`Environment: ${config.nodeEnv}`);
      logger.info(`Frontend URL: ${config.frontend.url}`);
    });
  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
};

// Handle shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully');
  server.close(() => {
    logger.info('Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  logger.info('SIGINT received, shutting down gracefully');
  server.close(() => {
    logger.info('Server closed');
    process.exit(0);
  });
});

startServer();
