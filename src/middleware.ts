// ============================================================
// MIDDLEWARE - Authentifizierung für Splitpay
// ============================================================
//
// Schützt /splitpay/* Routen mit einem einfachen Passwort.

import { defineMiddleware } from 'astro:middleware';

export const onRequest = defineMiddleware(async (context, next) => {
  const url = new URL(context.request.url);

  // Login-Seite und Auth-API sind immer zugänglich
  if (
    url.pathname === '/login' ||
    url.pathname.startsWith('/api/auth/')
  ) {
    return next();
  }

  // Prüfen ob Passwort konfiguriert ist
  const passwordConfigured = !!import.meta.env.SPLITPAY_PASSWORD;

  // Wenn kein Passwort gesetzt, ist alles zugänglich
  if (!passwordConfigured) {
    return next();
  }

  // Auth-Cookie prüfen
  const authCookie = context.cookies.get('splitpay_auth');
  const isAuthenticated = authCookie?.value === 'authenticated';

  // Splitpay API-Routen: 401 wenn nicht authentifiziert
  if (url.pathname.startsWith('/api/splitpay/')) {
    if (!isAuthenticated) {
      return new Response(
        JSON.stringify({ error: 'Nicht angemeldet' }),
        {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    }
  }

  // Splitpay-Seiten: Redirect zu /login wenn nicht authentifiziert
  if (url.pathname.startsWith('/splitpay')) {
    if (!isAuthenticated) {
      return context.redirect('/login');
    }
  }

  return next();
});
