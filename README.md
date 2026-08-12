# TDA Meeting Center

Smart Zoom Scheduling & Meeting Management System untuk organisasi **Tangan Di Atas (TDA) 9.0**.

Pelayan cukup mengisi judul, tanggal, jam, dan durasi. Sistem menangani:

- conflict detection
- smart Zoom resource selection
- Zoom API meeting creation (Server-to-Server OAuth / mock mode)
- approval policy
- invitation copy & WhatsApp share
- webhook status updates
- audit & integration logs

## Stack

- Next.js 16 (App Router) + TypeScript + Tailwind CSS
- Prisma 7 + SQLite (siap diganti PostgreSQL)
- Zoom Server-to-Server OAuth (mock mode untuk development)
- PWA-ready mobile UI + Admin dashboard

## Quick Start

```bash
npm install
cp .env.example .env
npx prisma migrate dev
npm run db:seed
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000).

### Demo login

| Email | Role |
|---|---|
| `robbi@tangandiatas.com` | Pelayan Daerah |
| `admin@tangandiatas.com` | Super Admin |
| `pusat@tangandiatas.com` | Pelayan Pusat |
| `sumatera1@tangandiatas.com` | Pelayan Wilayah |

## Scripts

```bash
npm run dev          # development server
npm run build        # production build
npm run test         # unit tests
npm run db:seed      # seed demo data
npm run db:reset     # reset DB + seed
```

## Zoom Integration

Set di `.env`:

```
ZOOM_ACCOUNT_ID=
ZOOM_CLIENT_ID=
ZOOM_CLIENT_SECRET=
ZOOM_WEBHOOK_SECRET_TOKEN=
ZOOM_MOCK_MODE=false
```

Webhook endpoint: `POST /api/webhooks/zoom`

Jika credential kosong, `ZOOM_MOCK_MODE=true` membuat meeting mock tanpa memanggil Zoom API.

## API (MVP)

- `POST /api/v1/auth` — demo login
- `GET/POST /api/v1/meetings`
- `POST /api/v1/meetings/:id/approve|reject|reschedule|cancel|start`
- `GET /api/v1/meetings/:id/invitation`
- `GET /api/v1/meeting-resources`
- `GET /api/v1/meeting-resources/availability`
- `GET /api/v1/calendar`
- `GET /api/v1/dashboard/stats`
- `POST /api/webhooks/zoom`

## Security notes

- `start_url` dienkripsi at rest dan tidak pernah dikirim ke peserta
- Zoom client secret / access token tidak pernah diekspos ke frontend
- Aksi kritikal tercatat di audit log

## Roadmap

Lihat `PLAN.md` untuk spesifikasi lengkap, Phase 2 (quota, push/WA gateway, attendance), dan Phase 3 (recording + AI summary).
