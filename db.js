const path = require('path');
const Database = require('better-sqlite3');

const DB_PATH = path.join(__dirname, 'coffee.db');

const SEED_COFFEES = [
  {
    name: 'Espresso',
    origin: 'Sidama, Ethiopia',
    tasting_notes: 'Dark Cacao, Blood Orange, Molasses',
    description:
      'Pulled at nine bars to concentrate syrupy body and tiger-striped crema into a bold, lingering finish.',
  },
  {
    name: 'Latte',
    origin: 'Huehuetenango, Guatemala',
    tasting_notes: 'Toasted Hazelnut, Vanilla Bean, Caramel',
    description:
      'Double ristretto folded into silky micro-foamed milk for a velvety, naturally sweet everyday ritual.',
  },
  {
    name: 'Cappuccino',
    origin: 'Sul de Minas, Brazil',
    tasting_notes: 'Roasted Almond, Milk Chocolate, Brown Sugar',
    description:
      'Equal harmonies of espresso, steamed milk, and airy cloud foam dusted lightly with raw cocoa.',
  },
  {
    name: 'Americano',
    origin: 'Tarrazu, Costa Rica',
    tasting_notes: 'Honeycrisp, Bergamot, Crisp Cocoa',
    description:
      'Bright, aromatic double espresso lengthened with spring water to reveal clean clarity and delicate florals.',
  },
  {
    name: 'Flat White',
    origin: 'Antigua & Huila Blend',
    tasting_notes: 'Butterscotch, Dried Fig, Velvet Cream',
    description:
      'Ristretto-forward intensity wrapped in glossy, paper-thin microfoam with an unmistakably rich mouthfeel.',
  },
  {
    name: 'Mocha',
    origin: 'Yirgacheffe & Ecuadorian Cacao',
    tasting_notes: '70% Dark Ganache, Black Cherry, Espresso',
    description:
      'Stone-ground artisanal dark chocolate melted into hot espresso and crowned with velvety steamed milk.',
  },
];

let dbInstance = null;

function initDatabase(dbPath = DB_PATH) {
  if (dbInstance) {
    return dbInstance;
  }

  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('synchronous = FULL');

  db.exec(`
    CREATE TABLE IF NOT EXISTS coffees (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL,
      origin TEXT NOT NULL,
      tasting_notes TEXT NOT NULL,
      votes INTEGER NOT NULL DEFAULT 0
    )
  `);

  const countRow = db.prepare('SELECT COUNT(*) AS count FROM coffees').get();
  if (countRow.count === 0) {
    const insertCoffee = db.prepare(`
      INSERT INTO coffees (name, description, origin, tasting_notes, votes)
      VALUES (@name, @description, @origin, @tasting_notes, 0)
    `);

    const seedAll = db.transaction((coffees) => {
      for (const coffee of coffees) {
        insertCoffee.run(coffee);
      }
    });

    seedAll(SEED_COFFEES);
  }

  dbInstance = db;
  return dbInstance;
}

function getDb() {
  if (!dbInstance) {
    return initDatabase();
  }
  return dbInstance;
}

function getAllCoffees() {
  const db = getDb();
  return db
    .prepare(
      `SELECT id, name, description, origin, tasting_notes, votes
       FROM coffees
       ORDER BY votes DESC, id ASC`
    )
    .all();
}

function getCoffeeById(id) {
  const db = getDb();
  return db
    .prepare(
      `SELECT id, name, description, origin, tasting_notes, votes
       FROM coffees
       WHERE id = ?`
    )
    .get(id);
}

function incrementCoffeeVote(id) {
  const db = getDb();
  const updateVote = db.prepare('UPDATE coffees SET votes = votes + 1 WHERE id = ?');
  const selectCoffee = db.prepare(
    `SELECT id, name, description, origin, tasting_notes, votes
     FROM coffees
     WHERE id = ?`
  );

  const voteTransaction = db.transaction((coffeeId) => {
    const result = updateVote.run(coffeeId);
    if (result.changes === 0) {
      return null;
    }
    return selectCoffee.get(coffeeId);
  });

  return voteTransaction(id);
}

function closeDatabase() {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}

module.exports = {
  DB_PATH,
  initDatabase,
  getAllCoffees,
  getCoffeeById,
  incrementCoffeeVote,
  closeDatabase,
};
