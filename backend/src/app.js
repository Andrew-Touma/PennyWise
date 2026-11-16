import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import swaggerUi from 'swagger-ui-express';

import config from './config/env.js';
import swaggerSpec from './config/swagger.js';
import requestLogger from './middleware/requestLogger.js';
import { globalLimiter } from './middleware/rateLimiter.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';
import routes from './routes/index.js';

const app = express();

// If you later deploy behind Nginx or a load balancer, add: app.set('trust proxy', 1);

if (!config.isProd) {
  app.use(
    '/api-docs',
    swaggerUi.serve,
    swaggerUi.setup(swaggerSpec, { customSiteTitle: 'Expense Tracker API' }),
  );
}

app.use(helmet());
app.use(cors({ origin: config.clientUrl, credentials: true }));
app.use(requestLogger);
app.use(globalLimiter);
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: false, limit: '10kb' }));
app.use(cookieParser());

app.use('/api/v1', routes);

app.use(notFound);
app.use(errorHandler);

export default app;