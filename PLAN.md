# TDA Meeting Center — Product Plan

Versi: 1.0  
Organisasi: Tangan Di Atas (TDA) 9.0  
Target: Pusat, Wilayah, Daerah, Direktorat, dan Pelayan TDA

## Ringkasan

Sistem terpusat untuk mengelola akun Zoom organisasi TDA. Pelayan mengajukan meeting tanpa perlu mengetahui username/password Zoom. Sistem menangani availability, conflict detection, smart host selection, Zoom API, reminder, webhook, histori, dan statistik.

## Ekosistem

- `auth.tangandiatas.com` — SSO
- `dashboard.tangandiatas.com` — Dashboard Pelayan
- `notify.tangandiatas.com` — Notifikasi
- `files.tangandiatas.com` — File/recording
- `meeting.tangandiatas.com` — Meeting Center
- Zoom API — Meeting provider

## MVP (sudah diimplementasikan di repo ini)

1. Schema DB + seed organisasi/resource
2. Demo auth (siap diganti TDA SSO)
3. Meeting CRUD + Quick Create
4. Smart Scheduler + conflict detection + buffer 15 menit
5. Zoom resource pool + mock/real Zoom API
6. Approval engine (configurable policies)
7. Reschedule / Cancel
8. Copy invitation + WhatsApp share
9. Start URL terenkripsi (hanya host/admin)
10. Zoom webhook (`meeting.started` / `meeting.ended`)
11. Calendar + Admin dashboard + Audit/Integration logs
12. Mobile-first PWA shell

## Phase 2

Quota management, advanced approval, email/WA gateway/push, Google Calendar, attendance, recurring meeting, advanced analytics.

## Phase 3

Recording integration, transcript, AI meeting summary, national activity analytics.

## Core principle

Bukan sekadar generator link Zoom, melainkan **Shared Meeting Resource Management System** untuk seluruh organisasi TDA.
