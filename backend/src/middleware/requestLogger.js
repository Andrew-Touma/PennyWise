import morgan from 'morgan';
import logger from '../config/logger.js';

// One log line per request, written through winston at the "http" level
const requestLogger = morgan(':method :url :status :res[content-length] - :response-time ms', {
  stream: logger.stream,
});

export default requestLogger;
