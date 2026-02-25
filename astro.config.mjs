// @ts-check
import { defineConfig } from 'astro/config';
import vercel from '@astrojs/vercel';

// https://astro.build/config
export default defineConfig({
  // ============================================================
  // VERCEL ADAPTER KONFIGURATION
  // ============================================================
  //
  // Der Adapter ist die Brücke zwischen Astro und der Deployment-Plattform.
  // Ohne ihn würde Astro nur statisches HTML generieren.
  //
  // Mit dem Vercel-Adapter:
  // - API Routes (src/pages/api/*) werden zu Serverless Functions
  // - Server-Side Rendering (SSR) funktioniert
  // - Environment Variables werden korrekt injiziert
  //
  adapter: vercel(),

  // ============================================================
  // OUTPUT MODE: SERVER (SSR)
  // ============================================================
  //
  // Drei Modi möglich:
  // - 'static'  → Alles wird beim Build zu HTML (wie GitHub Pages)
  // - 'server'  → Alles wird zur Laufzeit gerendert (wie Laravel)
  // - 'hybrid'  → Standard ist static, einzelne Seiten können SSR nutzen
  //
  // Für API Routes brauchen wir 'server' oder 'hybrid'.
  // Wir nehmen 'server' weil es dem Laravel-Verhalten am nächsten kommt.
  //
  output: 'server',
});
