# Mini Tools mit Astro + Vercel
## Serverless Functions, .env und API-Design für Solo-Projekte

---

## 1. Der Stack

Für kleine Tools (Kostenrechner, Time Tracker, etc.) die Daten in externen Services wie Notion speichern:

```
Vanilla HTML/JS oder Astro    → Frontend / UI
Vercel Serverless Functions   → Backend-Logik, API-Calls
Notion API (o.ä.)             → Datenbank
GitHub                        → Repo → git push → automatisch live
```

**Warum dieser Stack:**
- Vercel Free Tier reicht für Solo-Projekte dauerhaft
- Kein Server einrichten, kein DevOps
- `git push` = deployed
- AI Agents (Cursor, Claude etc.) navigieren diese Struktur sehr gut

---

## 2. Was sind Serverless Functions?

Normalerweise braucht Backend-Logik einen Server der durchgehend läuft. Eine Serverless Function läuft **nur wenn sie aufgerufen wird** – Vercel startet sie, sie macht ihren Job, sie stoppt. Du zahlst nichts, wartest auf nichts, verwaltest nichts.

```
Browser                 Vercel Function           Notion
  │                          │                      │
  │── POST /api/save ──→     │                      │
  │                       startet                   │
  │                          │── API Call ──────→   │
  │                          │←── OK ────────────   │
  │←── Antwort ───────────   │                      │
  │                       stoppt                    │
```

**Warum der Umweg über eine Function notwendig ist:**
Dein Notion API Secret darf nicht im Browser-Code liegen – jeder könnte es im Quelltext auslesen. Die Serverless Function ist der sichere Mittelsmann, der Code läuft nur auf dem Server.

---

## 3. Wie Vercel Serverless Functions erkennt

Vercel schaut auf die **Ordnerstruktur** – keine Konfiguration nötig:

```
/api/save-entry.ts     →  https://deinprojekt.vercel.app/api/save-entry
/api/kosten.ts         →  https://deinprojekt.vercel.app/api/kosten
src/pages/index.astro  →  https://deinprojekt.vercel.app/
```

Alles im `/api` Ordner (oder `src/pages/api/` bei Astro) wird automatisch als Serverless Function deployed. Das ist eine Konvention, keine Magie.

---

## 4. Beispiel: Notion API sicher aufrufen

### Frontend (läuft im Browser, öffentlich)

```javascript
// Ruft NUR die eigene /api Route auf – kein Secret hier
async function speichern(betrag, kategorie) {
  await fetch("/api/save-entry", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ betrag, kategorie })
  })
}
```

### Serverless Function (läuft auf Vercel, Secret bleibt hier)

```typescript
// src/pages/api/save-entry.ts
import type { APIRoute } from "astro"

export const POST: APIRoute = async ({ request }) => {
  const { betrag, kategorie } = await request.json()

  await fetch("https://api.notion.com/v1/pages", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${import.meta.env.NOTION_SECRET}`, // sicher ✅
      "Notion-Version": "2022-06-28",
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      parent: { database_id: import.meta.env.NOTION_DB_ID },
      properties: {
        Betrag: { number: betrag },
        Kategorie: { select: { name: kategorie } }
      }
    })
  })

  return new Response(JSON.stringify({ ok: true }), { status: 201 })
}
```

---

## 5. Die .env Datei

### Lokal

```
mein-projekt/
├── .env          ← liegt im root, wird automatisch gefunden
├── .gitignore    ← .env steht hier drin → wird NIE committed
├── src/
└── astro.config.ts
```

```bash
# .env
NOTION_SECRET=secret_abc123
NOTION_DB_ID=abc123def456
API_SECRET=meingeheimespasswort
PUBLIC_API_URL=https://irgendwas.com   # PUBLIC_ = auch im Browser sichtbar
```

Kein Import nötig – Astro und Node finden `.env` automatisch.

### Zwei Syntaxen, ein Unterschied

```typescript
process.env.NOTION_SECRET       // Node.js Standard
                                // → nur in Serverless Functions / API Routes
                                // → nur serverseitig

import.meta.env.NOTION_SECRET   // Vite/Astro Standard
                                // → überall in Astro nutzbar
                                // → NUR Variablen mit PUBLIC_ Prefix
                                //   landen im Browser!
```

**Faustregel:**
- In Astro `.astro` Dateien und API Routes → `import.meta.env.XYZ`
- Variablen ohne `PUBLIC_` sind automatisch nur serverseitig

### Auf Vercel (Production)

Die `.env` Datei existiert auf dem Server nicht – du gibst Secrets manuell ein:

```
Vercel Dashboard
→ Dein Projekt → Settings → Environment Variables
→ NOTION_SECRET = secret_abc123  ← hier eintippen
```

Vercel injiziert sie automatisch zur Laufzeit. Dein Code ändert sich nicht.

### ⚠️ Die häufigste Falle

`.env` vergessen in `.gitignore` einzutragen → auf GitHub gepusht → alle Secrets öffentlich. Passiert oft, auch AI Agents vergessen das manchmal. Immer prüfen:

```bash
# .gitignore – diese Zeilen müssen drin sein
.env
.env.local
.env.*.local
```

---

## 6. Sind Endpoints öffentlich oder privat?

**Kurze Antwort: Alle Endpoints sind öffentlich erreichbar** – es gibt keine automatische Absicherung.

```
❌ Falsch gedacht:
"Weil es eine Serverless Function ist, kann niemand sie aufrufen"

✅ Richtig:
"Der Code läuft auf dem Server, aber die URL ist öffentlich erreichbar"
```

`/api/save-entry` kann jeder aufrufen der die URL kennt – mit curl, Postman, dem Browser.

**Was "sicher" wirklich bedeutet:**

```
Browser (öffentlich)              Serverless Function (auch öffentlich, aber...)
────────────────────              ──────────────────────────────────────────────
Frontend-Code sichtbar im HTML    NOTION_SECRET liegt als env variable
Jeder sieht dein JS         VS.   Niemand sieht den Quellcode der Function
                                  Niemand sieht process.env.NOTION_SECRET
```

Das Secret ist geschützt weil der Servercode nicht im Browser landet – nicht weil die URL versteckt ist.

### Für Solo-Tools: oft gar kein Problem

Du bist der einzige Nutzer, niemand kennt die URL. "Security through obscurity" – nicht ideal, aber für private Tools pragmatisch.

### Wenn Absicherung nötig ist

```typescript
export const POST: APIRoute = async ({ request }) => {
  const token = request.headers.get("x-api-key")

  if (token !== import.meta.env.API_SECRET) {
    return new Response("Unauthorized", { status: 401 })
  }

  // ... rest der Logik
}
```

---

## 7. MVC-Äquivalente in Astro

Kein klassisches MVC, aber dieselben Probleme werden anders gelöst:

```
Laravel MVC                    Astro + Vercel Equivalent
──────────────────────────     ──────────────────────────────────
routes/api.php                 src/pages/api/*.ts
Controller                     API Route Handler
Model / Eloquent               TypeScript Service + fetch()
View / Blade                   .astro Component
Middleware                     src/middleware.ts
.env                           .env (identisch)
```

### Service Layer (Model-Ersatz)

```typescript
// src/services/notion.service.ts
export async function getKosten(): Promise<Kosten[]> {
  const res = await fetch("https://api.notion.com/v1/databases/...", {
    headers: { Authorization: `Bearer ${import.meta.env.NOTION_SECRET}` }
  })
  const data = await res.json()
  return data.results.map(mapNotionToKosten)
}

export async function createKosten(eintrag: Kosten): Promise<void> {
  // POST zu Notion...
}
```

### API Route (Controller-Ersatz)

```typescript
// src/pages/api/kosten.ts → GET /api/kosten, POST /api/kosten
import type { APIRoute } from "astro"
import { getKosten, createKosten } from "@/services/notion.service"

export const GET: APIRoute = async () => {
  const data = await getKosten()
  return new Response(JSON.stringify(data), {
    headers: { "Content-Type": "application/json" }
  })
}

export const POST: APIRoute = async ({ request }) => {
  const body = await request.json()
  await createKosten(body)
  return new Response(JSON.stringify({ ok: true }), { status: 201 })
}
```

### Astro Page mit Server-Side Data (Controller + View in einem)

```astro
---
// src/pages/dashboard.astro
import { getKosten } from "@/services/notion.service"
import KostenTabelle from "@/components/KostenTabelle.svelte"

// Läuft serverseitig beim Build oder Request
const kosten = await getKosten()
const total = kosten.reduce((sum, k) => sum + k.betrag, 0)
---

<html>
  <body>
    <h1>Total: {total}€</h1>
    <KostenTabelle data={kosten} client:load />
  </body>
</html>
```

---

## 8. Ordnerstruktur für ein Mini-Tool

```
mein-tool/
├── .env                          ← Secrets lokal
├── .gitignore                    ← .env drin!
├── astro.config.ts
├── package.json
└── src/
    ├── middleware.ts             ← Auth, Logging (optional)
    ├── services/
    │   └── notion.service.ts    ← API-Logik, "Model"
    ├── pages/
    │   ├── index.astro          ← UI
    │   ├── dashboard.astro      ← geschützte Seite
    │   └── api/
    │       ├── kosten.ts        ← GET + POST /api/kosten
    │       └── save-entry.ts   ← POST /api/save-entry
    └── components/
        └── KostenRechner.svelte ← interaktives UI-Element
```

---

## 9. Deployment Checkliste

```bash
# 1. Repo auf GitHub pushen
git init && git add . && git commit -m "init"
git push origin main

# 2. Vercel verbinden
# → vercel.com → New Project → GitHub Repo importieren

# 3. Environment Variables in Vercel eintragen
# → Settings → Environment Variables
# → NOTION_SECRET, NOTION_DB_ID, etc.

# 4. Deploy
# → passiert automatisch bei jedem git push
```

**Ab diesem Punkt:** jeder `git push` auf `main` = automatisch live. Preview-URLs für jeden Branch inklusive.

---

## 10. Stack-Wahl nach Komplexität

| Projekt | Stack |
|---|---|
| Reines UI-Tool, keine API | Plain HTML + JS + GitHub Pages (gratis, kein Build) |
| Tool mit externen API-Calls | Plain HTML + Vercel (für Serverless Functions) |
| Mehrere Tools, gemeinsames Layout | Astro + Vercel |
| Interaktive UI-Komponenten | Astro + Svelte + Vercel |
| Irgendwann Auth nötig | Next.js + Vercel (Auth.js gratis) |
