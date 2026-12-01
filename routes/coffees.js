const express = require('express');
const { getAllCoffees, incrementCoffeeVote } = require('../db');
const { emitVoteUpdate } = require('../sockets');

const RATE_LIMIT_WINDOW_MS = 1000;
const RATE_LIMIT_MAX_VOTES = 5;

function createRateLimiter(io) {
  const requestLog = new Map();

  // Periodically prune expired client windows to keep memory bounded
  const cleanupTimer = setInterval(() => {
    const cutoff = Date.now() - RATE_LIMIT_WINDOW_MS;
    for (const [key, timestamps] of requestLog.entries()) {
      const recent = timestamps.filter((ts) => ts > cutoff);
      if (recent.length === 0) {
        requestLog.delete(key);
      } else {
        requestLog.set(key, recent);
      }
    }
  }, 30000);
  cleanupTimer.unref();

  return function voteRateLimiter(req, res, next) {
    const socketId = req.get('x-socket-id');
    const hasActiveSocket = Boolean(socketId && io && io.sockets.sockets.has(socketId));
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const clientKey = hasActiveSocket ? `socket:${socketId}` : `ip:${clientIp}`;

    const now = Date.now();
    const windowStart = now - RATE_LIMIT_WINDOW_MS;
    const timestamps = requestLog.get(clientKey) || [];
    const recentTimestamps = timestamps.filter((ts) => ts > windowStart);

    if (recentTimestamps.length >= RATE_LIMIT_MAX_VOTES) {
      const oldestInWindow = recentTimestamps[0];
      const retryAfterMs = Math.max(1, RATE_LIMIT_WINDOW_MS - (now - oldestInWindow));
      res.set('Retry-After', String(Math.ceil(retryAfterMs / 1000)));
      return res.status(429).json({
        error: 'Rate limit exceeded: maximum 5 votes per second per client.',
        retryAfterMs,
      });
    }

    recentTimestamps.push(now);
    requestLog.set(clientKey, recentTimestamps);
    return next();
  };
}

function parseCoffeeId(rawId) {
  if (typeof rawId !== 'string' || !/^\d+$/.test(rawId)) {
    return null;
  }
  const parsed = Number(rawId);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    return null;
  }
  return parsed;
}

function createCoffeesRouter(io) {
  const router = express.Router();
  const voteRateLimiter = createRateLimiter(io);

  router.get('/coffees', (req, res, next) => {
    try {
      const coffees = getAllCoffees();
      res.json({ coffees });
    } catch (err) {
      next(err);
    }
  });

  function validateCoffeeId(req, res, next) {
    const id = parseCoffeeId(req.params.id);
    if (id === null) {
      return res.status(400).json({
        error: 'Invalid coffee ID. Must be a positive integer.',
      });
    }
    req.coffeeId = id;
    return next();
  }

  router.post('/coffees/:id/vote', validateCoffeeId, voteRateLimiter, (req, res, next) => {
    try {
      const updatedCoffee = incrementCoffeeVote(req.coffeeId);
      if (!updatedCoffee) {
        return res.status(404).json({
          error: `Coffee with ID ${req.coffeeId} was not found.`,
        });
      }

      emitVoteUpdate(io, updatedCoffee);
      return res.json({ coffee: updatedCoffee });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

module.exports = createCoffeesRouter;
