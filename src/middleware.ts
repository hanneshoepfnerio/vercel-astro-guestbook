// ============================================================
// MIDDLEWARE - Authentifizierung für Splitpay
// ============================================================
//
// Schuetzt /splitpay/* Routen mit einem einfachen Passwort.
// Root (/) ist die Login-Seite.

import { defineMiddleware } from 'astro:middleware';

export const onRequest = defineMiddleware(async (context, next) => {
  const url = new URL(context.request.url);

  // Auth-API und Demo-Seite sind immer zugaenglich
  if (
    url.pathname.startsWith('/api/auth/') ||
    url.pathname === '/demo' ||
    url.pathname.startsWith('/api/blob/') ||
    url.pathname.startsWith('/api/notion/')
  ) {
    return next();
  }

  // Pruefen ob Passwort konfiguriert ist
  const passwordConfigured = !!import.meta.env.SPLITPAY_PASSWORD;

  // Auth-Cookie pruefen
  const authCookie = context.cookies.get('splitpay_auth');
  const isAuthenticated = authCookie?.value === 'authenticated';

  // Root (/) ist die Login-Seite
  // Wenn bereits authentifiziert, zu /splitpay weiterleiten
  if (url.pathname === '/') {
    if (isAuthenticated) {
      return context.redirect('/splitpay');
    }
    return next();
  }

  // Wenn kein Passwort gesetzt, ist alles zugaenglich
  if (!passwordConfigured) {
    return next();
  }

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

  // Splitpay-Seiten: Redirect zu / (Login) wenn nicht authentifiziert
  if (url.pathname.startsWith('/splitpay')) {
    if (!isAuthenticated) {
      return context.redirect('/');
    }
  }

  return next();
});
