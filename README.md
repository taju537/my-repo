# MedCore — Centralized Healthcare & Diagnostic Center Management Platform

A full-stack multi-branch healthcare and diagnostic management platform built with **React (Vite + Tailwind CSS)**, **Node.js + Express (REST API + SSE)**, and **PostgreSQL**.

Designed around the **Proposed System** dark minimalist architecture:
1. **Patient Management** — Registration and unified cross-branch records
2. **Appointments** — Conflict-free booking, doctor availability & emergency rescheduling
3. **Queue Management** — Live serial tracking powered by Server-Sent Events (SSE)
4. **Diagnostics** — Sample lifecycle tracking, pathologist approval & digital reports
5. **Billing & Finance** — Invoicing, discounts, partial payments, refunds & CSV export
6. **Management** — Real-time branch-wise reports, revenue charts & immutable audit trail

## Quick Start

### 1. Database (PostgreSQL)
**Option A — Docker Compose:**
```bash
docker compose up -d
```
**Option B — Local PostgreSQL 16/18:**
Create database `medcore_healthcare` and set your password in `backend/.env`:
```env
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/medcore_healthcare
```

### 2. Backend (Node.js + Express REST API)
```bash
cd backend
npm install
npm run db:setup
npm run dev
```

### 3. Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
```

## Demo Accounts (Password: `MedCore@2026`)
| Role | Email | Key Capabilities |
|---|---|---|
| **Admin** | `admin@medcore.health` | Full multi-branch control & audit trail |
| **Doctor** | `tariq.hasan@medcore.health` | Queue control, consultations & schedule blocks |
| **Receptionist** | `reception@medcore.health` | Unified patient registration, bookings & check-in |
| **Lab Tech** | `lab@medcore.health` | Sample collection, lab tracking & result entry |
| **Pathologist** | `pathologist@medcore.health` | Review & digitally approve diagnostic reports |
| **Finance Officer** | `finance@medcore.health` | Invoices, partial payments, refunds & CSV export |
| **Patient** | `patient@medcore.health` | Self-service portal, live serial & online reports |
