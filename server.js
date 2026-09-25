const path = require('path');
const express = require('express');
const { db, save, nextId } = require('./db');

const app = express();
const PORT = process.env.PORT || 5000;
const ADMIN_USER = process.env.ADMIN_USER || 'admin';
const ADMIN_PASS = process.env.ADMIN_PASS || 'admin123';

app.use(express.json());

// CORS: lets the page work even when opened straight from the file system
// or served by Live Server on another port.
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, X-Admin-Token');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

// Serve the storefront itself at http://localhost:5000
app.use(express.static(path.join(__dirname, 'public')));

const money = n => Math.round(Number(n) * 100) / 100;

// Very simple admin gate. Real projects should use hashed passwords + JWTs;
// this keeps the same admin/admin123 login the frontend already has.
function requireAdmin(req, res, next) {
  const token = req.header('X-Admin-Token');
  if (token !== `${ADMIN_USER}:${ADMIN_PASS}`) {
    return res.status(401).json({ error: 'Admin authentication required' });
  }
  next();
}

/* ---------------------------------- Auth --------------------------------- */

app.post('/login/admin', (req, res) => {
  const { username, password } = req.body || {};
  if (username === ADMIN_USER && password === ADMIN_PASS) {
    return res.json({ ok: true, role: 'admin', token: `${ADMIN_USER}:${ADMIN_PASS}` });
  }
  res.status(401).json({ ok: false, error: 'Invalid admin credentials' });
});

/* -------------------------------- Products ------------------------------- */

app.get('/products', (req, res) => {
  let list = db.products;
  if (req.query.category) {
    list = list.filter(p => (p.category || '').toLowerCase() === String(req.query.category).toLowerCase());
  }
  res.json(list);
});

app.get('/products/:id', (req, res) => {
  const product = db.products.find(p => String(p.id) === req.params.id);
  if (!product) return res.status(404).json({ error: 'Product not found' });
  res.json(product);
});

app.post('/products', requireAdmin, (req, res) => {
  const { name, price } = req.body || {};
  if (!name || price === undefined) return res.status(400).json({ error: 'name and price are required' });

  const product = {
    id: nextId('product'),
    name,
    category: req.body.category || 'Gear',
    price: money(price),
    oldPrice: req.body.oldPrice ? money(req.body.oldPrice) : null,
    stock: Number(req.body.stock) || 0,
    img: req.body.img || null,
    badge: req.body.badge || null
  };
  db.products.push(product);
  save();
  res.status(201).json(product);
});

app.patch('/products/:id', requireAdmin, (req, res) => {
  const product = db.products.find(p => String(p.id) === req.params.id);
  if (!product) return res.status(404).json({ error: 'Product not found' });
  Object.assign(product, req.body, { id: product.id });
  if (product.price !== undefined) product.price = money(product.price);
  save();
  res.json(product);
});

app.delete('/products/:id', requireAdmin, (req, res) => {
  const i = db.products.findIndex(p => String(p.id) === req.params.id);
  if (i === -1) return res.status(404).json({ error: 'Product not found' });
  const [removed] = db.products.splice(i, 1);
  save();
  res.json({ deleted: removed.id });
});

/* --------------------------------- Orders -------------------------------- */

app.post('/orders', (req, res) => {
  const { customerName, email, address, items } = req.body || {};

  if (!customerName || !email || !address) {
    return res.status(400).json({ error: 'customerName, email and address are required' });
  }
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Order must contain at least one item' });
  }

  // Recalculate the total server-side from catalogue prices where possible,
  // so a tampered cart can't set its own price.
  const priced = items.map(item => {
    const known = db.products.find(p => String(p.id) === String(item.id));
    return {
      id: item.id,
      title: item.title || item.name || (known && known.name) || 'Item',
      price: money(known ? known.price : item.price || 0)
    };
  });

  const order = {
    id: nextId('order'),
    customerName,
    email: String(email).toLowerCase(),
    address,
    items: priced,
    total: money(priced.reduce((sum, i) => sum + i.price, 0)),
    status: 'Pending',
    orderDate: req.body.orderDate || new Date().toISOString()
  };

  db.orders.push(order);
  save();
  res.status(201).json(order);
});

app.get('/orders', (req, res) => {
  let list = [...db.orders].sort((a, b) => new Date(b.orderDate) - new Date(a.orderDate));
  if (req.query.email) {
    const email = String(req.query.email).toLowerCase();
    list = list.filter(o => (o.email || '').toLowerCase() === email);
  }
  res.json(list);
});

app.get('/orders/:id', (req, res) => {
  const order = db.orders.find(o => String(o.id) === req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found' });
  res.json(order);
});

app.patch('/orders/:id', requireAdmin, (req, res) => {
  const order = db.orders.find(o => String(o.id) === req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found' });
  const allowed = ['Pending', 'Packed', 'Shipped', 'Delivered', 'Cancelled'];
  if (req.body.status && !allowed.includes(req.body.status)) {
    return res.status(400).json({ error: `status must be one of: ${allowed.join(', ')}` });
  }
  if (req.body.status) order.status = req.body.status;
  save();
  res.json(order);
});

/* -------------------------------- Feedback ------------------------------- */

app.post('/feedback', (req, res) => {
  const { name, email, message } = req.body || {};
  if (!name || !email || !message) {
    return res.status(400).json({ error: 'name, email and message are required' });
  }
  const entry = {
    id: nextId('feedback'),
    name,
    email: String(email).toLowerCase(),
    rating: Number(req.body.rating) || 5,
    message,
    submittedAt: new Date().toISOString()
  };
  db.feedback.push(entry);
  save();
  res.status(201).json(entry);
});

app.get('/feedback', (req, res) => {
  res.json([...db.feedback].sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt)));
});

/* ---------------------------------- Misc --------------------------------- */

app.get('/health', (req, res) => {
  res.json({ status: 'ok', products: db.products.length, orders: db.orders.length, feedback: db.feedback.length });
});

app.use((req, res) => res.status(404).json({ error: `No route for ${req.method} ${req.path}` }));

app.listen(PORT, () => {
  console.log(`SmashZone API running at http://localhost:${PORT}`);
  console.log(`Storefront:  http://localhost:${PORT}/`);
});
