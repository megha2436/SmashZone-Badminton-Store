// Minimal JSON-file "database". No native deps, survives server restarts.
const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

const seedProducts = [
  { id: 1, name: 'Astrox Power 99 Racket', category: 'Rackets', price: 89.99, oldPrice: 119.0, stock: 24, img: 'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?w=500&auto=format&fit=crop&q=80', badge: 'Bestseller' },
  { id: 2, name: 'Goose Feather Shuttles (12)', category: 'Shuttlecocks', price: 24.5, oldPrice: 30.0, stock: 80, img: 'https://images.unsplash.com/photo-1599474924187-334a4ae5bd3c?w=500&auto=format&fit=crop&q=80', badge: 'Hot Deal' },
  { id: 3, name: 'CourtGrip Non-Marking Shoes', category: 'Footwear', price: 69.99, oldPrice: 85.0, stock: 15, img: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=500&auto=format&fit=crop&q=80', badge: null },
  { id: 4, name: 'Super-Tack Dry Overgrips (3)', category: 'Accessories', price: 7.99, oldPrice: 12.0, stock: 120, img: 'https://images.unsplash.com/photo-1613918431802-559103fb8573?w=500&auto=format&fit=crop&q=80', badge: null }
];

const emptyDb = { products: seedProducts, orders: [], feedback: [], counters: { product: 5, order: 1001, feedback: 1 } };

function load() {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    if (!fs.existsSync(DB_FILE)) {
      fs.writeFileSync(DB_FILE, JSON.stringify(emptyDb, null, 2));
      return structuredClone(emptyDb);
    }
    const parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    return { ...structuredClone(emptyDb), ...parsed };
  } catch (err) {
    console.error('Could not read db.json, starting fresh:', err.message);
    return structuredClone(emptyDb);
  }
}

let db = load();

function save() {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

function nextId(kind) {
  db.counters[kind] = (db.counters[kind] || 1) + 1;
  return db.counters[kind] - 1;
}

module.exports = { db, save, nextId, reset: () => { db = structuredClone(emptyDb); save(); } };
