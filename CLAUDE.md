# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Zira AI Print Agent** — Electron + React + TypeScript desktop app that connects the eNail POS system with hardware devices (thermal printers, barcode scanners, cash drawers). Targets **Windows 10/11 64-bit only**.

## Commands

```bash
# Development (hot-reload: tsc --watch + Vite dev server on port 3100)
npm run dev

# Build (main → dist/main/, renderer → dist/renderer/)
npm run build
npm run build:main        # Main process only (tsc)
npm run build:renderer    # Renderer only (Vite)

# Run built app
npm run start             # electron .

# Build Windows NSIS installer → release/Zira AI Setup X.X.X.exe
npm run dist:win

# Release workflow
./scripts/bump-version.sh patch   # Bump version in package.json
./scripts/build-and-upload.sh     # Build + upload to Cloudflare R2
```

No linting or test configuration exists in this project.

## Architecture

Three-process Electron model:

```
Main Process (Node.js)          Preload (contextBridge)       Renderer (React + Vite)
─────────────────────           ────────────────────          ──────────────────────
src/main/                       src/preload/preload.ts        src/renderer/
├── index.ts (entry)            Exposes window.electronAPI    ├── App.tsx (main window)
├── app.ts (lifecycle)          via ipcRenderer.invoke/on     ├── windows/pos/POS.tsx
├── hardware/ (drivers)                                       ├── windows/customer/
├── database/ (SQL.js)                                        ├── components/
├── network/ (Socket.IO)                                      ├── hooks/
├── invoice/                                                  └── i18n/translations.ts
├── pos/
├── booksy/
├── telegram/
├── ai/
└── config/store.ts
```

### TypeScript Configuration

| Config | Target | Module | Scope |
|--------|--------|--------|-------|
| `tsconfig.main.json` | ES2022 | **CommonJS** | `src/main/`, `src/shared/`, `src/preload/` → emits to `dist/` |
| `tsconfig.renderer.json` | ES2022 | ESNext | `src/renderer/` → noEmit (Vite handles build) |
| `tsconfig.json` | — | — | Root references both, path aliases |

**Path aliases:** `@/*` → `src/*`, `@main/*`, `@renderer/*`, `@shared/*`

### IPC Communication

All IPC channels defined in `src/shared/types.ts` as `IPC_CHANNELS` const object (~60 channels). The preload script maps these to `window.electronAPI.*` methods. Type definitions for the full API surface are in `src/shared/electron.d.ts`.

Pattern:
- **Main → Renderer:** `mainWindow.webContents.send(channel, data)`
- **Renderer → Main:** `window.electronAPI.someMethod()` → `ipcMain.handle(channel, handler)`

### Database

**SQL.js** (SQLite compiled to WASM, in-memory with disk persistence).

- DB file: `%APPDATA%/enail-print-agent/pos.db`
- Schema: `src/main/database/migrations.ts` — versioned migration array
- Repos: `src/main/database/repos/` — 13 repository files (products, orders, invoices, customers, staff, etc.)
- Auto-saves every 5 seconds when dirty
- Multi-tenant: `clearSalonData()` wipes salon-specific tables on account switch
- All prices stored as **integers** (grosze/cents)

### Networking

- **REST API:** `src/main/network/api-client.ts` — connects to eNail backend (`/api/v1/print-agent/*`)
- **WebSocket:** `src/main/network/socket-client.ts` — Socket.IO for real-time print jobs, remote sessions, config updates
- Auth: API Key (`pa_xxx` format) or Telegram login

### Hardware Drivers

| Driver | Location | Protocol |
|--------|----------|----------|
| Posnet (fiscal) | `src/main/hardware/posnet/` | POSNET or THERMAL over serial COM |
| Thermal (ESC/POS) | `src/main/hardware/thermal/` | ESC/POS over USB/serial |
| Zebra (labels) | `src/main/hardware/zebra/` | Windows printer API |
| Scanner | `src/main/hardware/scanner/` | HID keyboard wedge |

### Multi-Window

Vite builds 3 entry points (`vite.config.ts` rollupOptions.input):
- `main` — Settings, status, chat, Booksy, invoicing tabs
- `pos` — Point of sale window
- `customer` — Customer-facing display

**Critical Vite plugin:** `removeCrossOrigin()` strips `crossorigin` attributes from HTML — required for Electron's `file://` protocol.

## i18n

Translations in `src/renderer/i18n/translations.ts` — flat key-value objects per language.

**Languages:** `en`, `vi`, `tr`, `zh`, `uk`, `ru`, `pl`

**Hook:** `src/renderer/hooks/useTranslation.ts`

## Key Types

All shared types live in `src/shared/types.ts` (~1500 lines):
- `IPC_CHANNELS` — all channel names
- `AgentConfig`, `AgentStatus`
- `PrinterType`, `PrinterProtocol`, `PrintJobType`, `PrintJobStatus`
- Invoice types (`InvoiceRow`, `InvoiceCreateDTO`, etc.)
- Booksy sync types
- Remote control types
- Telegram/AI types

The `src/shared/electron.d.ts` file declares the full `window.electronAPI` interface.

## Release

1. `./scripts/bump-version.sh patch` — bumps version in `package.json`
2. `./scripts/build-and-upload.sh` — builds Windows installer, uploads to Cloudflare R2 (`https://img.zira.pl/downloads/`)
3. Update download link in `frontend/src/app/app/settings/print-agent/page.tsx`
4. Rebuild frontend dashboard

See `docs/RELEASE_GUIDE.md` for full details.

## Config Storage

`electron-store` with encrypted secrets via Electron's `safeStorage`. Config stored at `%APPDATA%/enail-print-agent/config.json`.
