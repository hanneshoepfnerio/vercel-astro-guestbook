# CLAUDE.md

## Projekt-Übersicht

Astro SSR App deployed auf Vercel. Hauptanwendung ist **Splitpay** - eine Expense-Splitting-App als UI-Wrapper für eine Notion-Datenbank.

## Tech Stack

- **Framework:** Astro 5 mit SSR
- **Hosting:** Vercel (Serverless Functions)
- **Backend:** Notion API (Datenbank)
- **Storage:** Vercel Blob (für Demo-Gästebuch)

## Commands

```bash
npm run dev      # Lokaler Dev-Server
npm run build    # Production Build
npm run preview  # Build lokal testen
```

## Projektstruktur

```
src/
  pages/
    index.astro              # Login-Seite (Root /)
    demo.astro               # Alte Gästebuch-Demo
    splitpay/
      index.astro            # Splitpay Dashboard
    api/
      auth/login.ts          # POST Login mit Rate-Limiting
      auth/logout.ts         # POST Logout
      splitpay/
        transactions.ts      # GET/POST Transaktionen
        summary.ts           # GET Schulden-Berechnung
  services/
    splitpay.service.ts      # Notion CRUD für Transaktionen
    debt-calculator.ts       # Schulden-Optimierung (pure functions)
  types/
    splitpay.ts              # TypeScript Interfaces
  middleware.ts              # Auth-Schutz für /splitpay/*
```

## Routing

Dateibasiert - Datei löschen = Route weg.

| Route | Datei | Beschreibung |
|-------|-------|--------------|
| `/` | `pages/index.astro` | Login |
| `/splitpay` | `pages/splitpay/index.astro` | Dashboard (geschützt) |
| `/demo` | `pages/demo.astro` | Gästebuch-Demo |
| `/api/splitpay/*` | `pages/api/splitpay/*.ts` | API (geschützt) |

## Environment Variables

```env
# Notion API (erforderlich für Splitpay)
NOTION_SECRET=secret_xxx          # Notion Integration Token
SPLITPAY_DB_ID=xxx                # Notion Database ID

# Auth
SPLITPAY_PASSWORD=xxx             # Shared Password für Login

# Optional (für Demo)
BLOB_READ_WRITE_TOKEN=xxx         # Vercel Blob Storage
NOTION_DATABASE_ID=xxx            # Gästebuch DB
```

## Notion Database Schema (Splitpay)

Die Notion-Datenbank braucht diese Spalten:

| Property | Type | Beschreibung |
|----------|------|--------------|
| `description` | Title | Was wurde bezahlt |
| `paidBy` | Select | Wer hat bezahlt |
| `amount` | Number | Betrag in EUR |
| `when` | Date | Datum der Ausgabe |
| `splitAmong` | Multi-Select | Auf wen aufgeteilt |
| `type` | Select | "Ausgabe", "Einnahme", "Ausgleich" |

## Splitpay Features

1. **Transaktionen eintragen:** Ausgaben, Einnahmen, Ausgleiche
2. **Schulden-Berechnung:** Optimiert auf minimale Überweisungen
3. **Ausgleich-Buttons:** Klick trägt Ausgleich automatisch ein
4. **Statistik:** Ausgaben pro Person

## Auth & Security

- Cookie-basierte Session (`splitpay_auth`)
- Middleware schützt `/splitpay/*` und `/api/splitpay/*`
- **Brute-Force-Schutz:** 3 Versuche, dann 30s Sperre
- Rate-Limiting ist in-memory (Reset bei Cold Start)

## Wichtige Patterns

### Deutsche Kommentare
Vite/esbuild hat Probleme mit Umlauten in Kommentaren. Verwende:
- `ae` statt `ä`
- `oe` statt `ö`
- `ue` statt `ü`

### Notion Property Names
Properties müssen exakt mit Notion übereinstimmen (case-sensitive):
`description`, `paidBy`, `amount`, `when`, `splitAmong`, `type`

### .vercel Ordner
Build-Output - wird bei jedem Build neu generiert. Nicht committen.
