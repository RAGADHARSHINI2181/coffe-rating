# Roast & Reign — Real-Time Coffee Rating App

A full-stack real-time specialty coffee voting application built with **Node.js**, **Express**, **Socket.IO**, **SQLite (`better-sqlite3`)**, and vanilla **HTML / CSS / JavaScript**.

## Features

- **Real-Time Broadcasts**: Votes persist atomically in SQLite (`coffee.db`) and broadcast instantly via Socket.IO (`vote:update`) to every connected browser window with smooth FLIP re-sorting, count-up numbers, and a gold card pulse.
- **Live Presence & Resiliency**: Live `users:online` counter, `Live` / `Reconnecting` connection status pill, automatic reconnection, and full list re-sync via `GET /api/coffees` on connect and reconnect.
- **Rate Limiting & Validation**: Enforces a sliding-window limit of 5 votes per second per client (`429`), strict positive-integer ID validation (`400`), missing-resource handling (`404`), and parameterized SQL queries only.
- **Luxury Espresso UI**: Dark cafe glassmorphism cards, Playfair Display & DM Sans typography, bespoke inline coffee SVG icons, animated vote-share progress bars, `"Crowd Favorite"` leader highlight, ripple vote buttons, toast notifications, and full `prefers-reduced-motion` + keyboard/screen-reader accessibility.

## Project Structure

```text
.
├── db.js               # SQLite initialization, seeding, and parameterized queries
├── server.js           # Express app, HTTP server, Socket.IO setup, graceful shutdown
├── routes/
│   └── coffees.js      # REST endpoints and per-client rate limiter
├── sockets/
│   └── index.js        # Socket.IO connection, online counter, and vote broadcast helpers
├── public/
│   ├── index.html      # Semantic HTML shell and Google Fonts
│   ├── styles.css      # CSS design tokens, glassmorphism cards, responsive grid
│   └── app.js          # Socket client, FLIP sorting, animations, and toast notifications
├── package.json
└── README.md
```

## Setup & Run

### Prerequisites

- **Node.js** v18+ (tested on v24.20.0)
- **npm**

### Installation

```bash
npm install
```

### Start the Server

```bash
npm start
```

The app starts on `http://localhost:3000` by default (override with `PORT=4000 npm start`).
On first startup, SQLite creates `coffee.db` and seeds 6 specialty coffees (`Espresso`, `Latte`, `Cappuccino`, `Americano`, `Flat White`, `Mocha`) only when the `coffees` table is empty.

## REST API

- `GET /api/coffees` — Returns `{ coffees: [...] }` sorted by `votes DESC, id ASC`.
- `POST /api/coffees/:id/vote` — Atomically increments `votes` for the given coffee ID (`UPDATE coffees SET votes = votes + 1 WHERE id = ?`), broadcasts `vote:update` over Socket.IO, and returns `{ coffee: { ... } }`.
  - `400` JSON error for invalid coffee IDs (e.g., `abc`, `0`, `-1`)
  - `404` JSON error for unknown coffee IDs
  - `429` JSON error when exceeding 5 votes/second per client
  - `500` JSON error on unexpected server errors
