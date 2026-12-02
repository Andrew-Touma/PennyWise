import swaggerJsdoc from 'swagger-jsdoc';
import config from './env.js';

const swaggerSpec = swaggerJsdoc({
  definition: {
    openapi: '3.0.3',
    info: {
      title: 'Expense Tracker API',
      version: '1.0.0',
      description: 'REST API for the Expense Tracker (Web Programming I, Antonine University)',
    },
    servers: [{ url: `http://localhost:${config.port}/api/v1` }],
    tags: [
      { name: 'System' },
      { name: 'Auth' },
      { name: 'Categories' },
      { name: 'Rates' },
      { name: 'Expenses' },
      { name: 'Receipts' },
      { name: 'Budgets' },
      { name: 'Schedules' },
      { name: 'Admin' },
      { name: 'Support' },
      { name: 'Reports' },
    ],
    components: {
      securitySchemes: {
        bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      },
      schemas: {
        Error: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: false },
            error: {
              type: 'object',
              properties: {
                code: { type: 'string', example: 'NOT_FOUND' },
                message: { type: 'string', example: 'Route not found' },
                details: { type: 'array', items: { type: 'object' } },
              },
            },
          },
        },
      },
    },
  },
  apis: ['./src/routes/*.js'],
});

export default swaggerSpec;
