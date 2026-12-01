const http = require('http');
const path = require('path');
const express = require('express');
const { Server } = require('socket.io');
const { initDatabase, closeDatabase } = require('./db');
const createCoffeesRouter = require('./routes/coffees');
const { setupSockets } = require('./sockets');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';

initDatabase();

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

setupSockets(io);
app.use('/api', createCoffeesRouter(io));

// Ensure unknown /api/* routes always return JSON 404
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// Centralized JSON error handler
app.use((err, req, res, _next) => {
  console.error('Unhandled server error:', err);
  if (res.headersSent) {
    return;
  }
  res.status(err.status || 500).json({
    error: 'Internal server error.',
  });
});

function shutdown(signal) {
  console.log(`\nReceived ${signal}. Shutting down gracefully...`);
  io.close(() => {
    server.close(() => {
      closeDatabase();
      process.exit(0);
    });
  });

  // Fallback force exit if connections linger
  setTimeout(() => {
    closeDatabase();
    process.exit(0);
  }, 3000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

server.listen(PORT, HOST, () => {
  console.log(`Roast & Reign Coffee Rating server listening on http://localhost:${PORT}`);
});
