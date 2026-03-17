# 🎁 Wish Backend

Wishlist sharing app backend — do'stlaringizga sovg'a ro'yxatingizni ulashing, syurprizni saqlang!

## Tech Stack

- **NestJS** — Node.js framework
- **PostgreSQL** + **Prisma ORM** — Database
- **JWT** + **Google OAuth** — Authentication
- **Socket.io** (WebSocket) — Realtime updates
- **Cheerio** + **Axios** — Web scraping

## Features

- ✅ User registration & login (email/password + Google OAuth)
- ✅ Create wishlists with unique public links
- ✅ Add wish items (manual or auto-scraped from product URLs)
- ✅ Reserve items (anonymous — owner can't see who reserved)
- ✅ Contribute money to expensive items (anonymous)
- ✅ Progress bar for funding (e.g. $650 / $2000)
- ✅ Realtime updates via WebSocket
- ✅ Product scraping (Amazon, and any site with Open Graph tags)

## Setup

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment
Copy `.env` and fill in your values:
```env
DATABASE_URL="postgresql://postgres:password@localhost:5432/wishdb?schema=public"
JWT_SECRET="your-secret-key"
GOOGLE_CLIENT_ID="your-google-client-id"
GOOGLE_CLIENT_SECRET="your-google-client-secret"
GOOGLE_CALLBACK_URL="http://localhost:3000/auth/google/callback"
FRONTEND_URL="http://localhost:3001"
```

### 3. Run database migrations
```bash
npx prisma migrate dev --name init
```

### 4. Start the server
```bash
npm run start:dev
```

Server runs on `http://localhost:3000`

## API Endpoints

### Auth
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/auth/register` | Register with email/password |
| POST | `/auth/login` | Login |
| GET | `/auth/google` | Google OAuth login |
| GET | `/auth/google/callback` | Google OAuth callback |
| GET | `/auth/me` | Get current user (JWT required) |

### Wishlists
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/wishlists` | Create wishlist (JWT) |
| GET | `/wishlists` | Get my wishlists (JWT) |
| GET | `/wishlists/public/:slug` | Get public wishlist (no auth) |
| GET | `/wishlists/:id` | Get my wishlist by ID (JWT) |
| PATCH | `/wishlists/:id` | Update wishlist (JWT) |
| DELETE | `/wishlists/:id` | Delete wishlist (JWT) |

### Wish Items
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/wish-items` | Add item to wishlist (JWT) |
| GET | `/wish-items/scrape?url=...` | Scrape product info (JWT) |
| PATCH | `/wish-items/:id` | Update item (JWT) |
| DELETE | `/wish-items/:id` | Delete item (JWT) |

### Reservations (no auth needed — anonymous)
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/reservations/:itemId` | Reserve an item |
| DELETE | `/reservations/:itemId` | Cancel reservation |

### Contributions (no auth needed — anonymous)
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/contributions/:itemId` | Contribute money to item |
| GET | `/contributions/:itemId/status` | Get funding status |

## WebSocket Events

Connect to `ws://localhost:3000`

### Client → Server
```js
// Join a wishlist room to receive realtime updates
socket.emit('join:wishlist', { wishlistSlug: 'abc123' })

// Leave
socket.emit('leave:wishlist', { wishlistSlug: 'abc123' })
```

### Server → Client
```js
socket.on('item:created', (item) => { ... })
socket.on('item:updated', (item) => { ... })
socket.on('item:deleted', ({ id }) => { ... })
socket.on('item:reserved', ({ itemId, reserved }) => { ... })
socket.on('item:unreserved', ({ itemId, reserved }) => { ... })
socket.on('item:contribution', ({ itemId, totalContributed, targetPrice, isFunded, status }) => { ... })
```

## Privacy Design

- 🔒 Owner **cannot** see who reserved their items
- 🔒 Owner **cannot** see who contributed money
- 🔒 Public wishlist shows reservation status but not reserver identity
- ✅ This keeps the **surprise** intact!
