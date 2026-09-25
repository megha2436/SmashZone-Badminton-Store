# SmashZone Backend

Express API + storefront for the SmashZone badminton store. Data is stored in
`data/db.json`, which is created automatically on first run and seeded with four
products.

## Run it

```bash
npm install
npm start
```

Then open **http://localhost:5000** — the server hosts the storefront itself, so
there are no CORS issues and no second server to run.

Use `npm run dev` to auto-restart on file changes.

Opening `public/index.html` directly from disk also works: the page detects the
`file://` protocol and falls back to `http://localhost:5000`, which CORS allows.

## Logins

| Role     | Credentials                         |
|----------|-------------------------------------|
| Customer | any name + email (no password)      |
| Admin    | `admin` / `admin123`                |

Override the admin credentials with env vars: `ADMIN_USER=me ADMIN_PASS=secret npm start`.

## API

| Method | Route                | Auth  | Purpose                                     |
|--------|----------------------|-------|---------------------------------------------|
| GET    | `/products`          | –     | List products (`?category=Rackets` filters) |
| GET    | `/products/:id`      | –     | Single product                              |
| POST   | `/products`          | Admin | Add a product                               |
| PATCH  | `/products/:id`      | Admin | Update a product                            |
| DELETE | `/products/:id`      | Admin | Remove a product                            |
| POST   | `/orders`            | –     | Place an order                              |
| GET    | `/orders`            | –     | All orders (`?email=` filters to one buyer) |
| GET    | `/orders/:id`        | –     | Single order                                |
| PATCH  | `/orders/:id`        | Admin | Change order status                         |
| POST   | `/feedback`          | –     | Submit a review                             |
| GET    | `/feedback`          | –     | List reviews                                |
| POST   | `/login/admin`       | –     | Verify admin credentials, returns a token   |
| GET    | `/health`            | –     | Record counts                               |

Admin routes expect the header `X-Admin-Token: admin:admin123` (the token
returned by `/login/admin`). The frontend stores it in memory after login.

Order statuses: `Pending`, `Packed`, `Shipped`, `Delivered`, `Cancelled`.

### Example

```bash
curl -X POST http://localhost:5000/orders \
  -H 'Content-Type: application/json' \
  -d '{"customerName":"Alice","email":"alice@example.com","address":"12 Court Rd",
       "items":[{"id":1,"title":"Astrox Power 99 Racket","price":89.99}]}'
```

## What changed in the frontend

- `API_BASE` is relative when the page is served by Express.
- My Orders uses `GET /orders?email=` instead of downloading every order and
  filtering in the browser — one customer can no longer see everyone's addresses.
- Checkout reports the real order number returned by the server, and no longer
  claims success when the server is unreachable. A red banner appears instead.
- Admin login is verified by the server, and the admin panel can change an
  order's status.
- Product names and addresses are HTML-escaped before rendering.

## Before putting this online

This is a learning/demo backend. For production you would want: a real database
(Postgres or MongoDB) instead of a JSON file, bcrypt-hashed passwords with JWT
sessions, real customer accounts, rate limiting, and HTTPS. Right now anyone who
knows an email address can read that customer's orders.
