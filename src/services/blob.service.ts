// ============================================================
// BLOB SERVICE - Vercel Blob Storage für JSON-Persistenz
// ============================================================
//
// LARAVEL-ÄQUIVALENT: Model + Repository Pattern
//
// In Laravel würdest du schreiben:
//   Entry::all()           → getEntries()
//   Entry::create($data)   → addEntry($data)
//
// Der Unterschied: Laravel hat Eloquent, das direkt mit MySQL spricht.
// Hier sprechen wir mit Vercel Blob – einer einfachen Datei-Storage.
//
// ============================================================
// WANN JSON-STORAGE SINN MACHT
// ============================================================
//
// Perfekt für:
// - Solo-Projekte (nur du als User)
// - Wenige hundert bis tausend Einträge
// - Einfache Datenstrukturen
//
// Problematisch bei:
// - Mehrere User gleichzeitig (Race Conditions)
// - Komplexe Abfragen (alles muss in JS gefiltert werden)
// - Große Datenmengen (immer die komplette Datei laden)
//
// Für einen persönlichen Gästebuch oder Kostenrechner: perfekt.

import { put, list } from '@vercel/blob';
import type { Entry, CreateEntryData } from '../types/entry';

// ============================================================
// KONFIGURATION
// ============================================================

/**
 * Name der JSON-Datei im Blob Storage.
 * Vercel Blob ist ein Key-Value Store – der Dateiname ist der Key.
 */
const BLOB_FILENAME = 'guestbook.json';

// ============================================================
// IN-MEMORY FALLBACK FÜR LOKALE ENTWICKLUNG
// ============================================================
//
// Vercel Blob funktioniert nur mit gültigem Token.
// Lokal (ohne Token) nutzen wir einen In-Memory Store.
// Das ist perfekt zum Entwickeln – Daten gehen bei Neustart verloren,
// aber das ist für lokale Tests okay.

let memoryStore: Entry[] = [
  // Beispiel-Daten für lokale Entwicklung
  {
    id: 'demo-1',
    name: 'Demo User',
    message: 'Das ist ein Beispiel-Eintrag. In Production werden die Daten aus Vercel Blob geladen.',
    createdAt: new Date().toISOString(),
  },
];

/**
 * Prüft ob Vercel Blob konfiguriert ist.
 * Das Token wird automatisch gesetzt wenn du Blob Storage im Vercel Dashboard aktivierst.
 */
function isBlobConfigured(): boolean {
  return !!process.env.BLOB_READ_WRITE_TOKEN;
}

// ============================================================
// SERVICE METHODEN
// ============================================================

/**
 * Alle Einträge laden.
 *
 * Laravel-Äquivalent: Entry::orderBy('created_at', 'desc')->get()
 */
export async function getEntries(): Promise<Entry[]> {
  // Lokal: In-Memory Daten zurückgeben
  if (!isBlobConfigured()) {
    console.log('[blob.service] Kein BLOB_TOKEN – nutze In-Memory Store');
    return [...memoryStore].reverse(); // Neueste zuerst
  }

  try {
    // Vercel Blob: Liste aller Blobs holen und unsere Datei suchen
    const { blobs } = await list();
    const guestbookBlob = blobs.find((b) => b.pathname === BLOB_FILENAME);

    if (!guestbookBlob) {
      console.log('[blob.service] Keine Datei gefunden – gebe leeres Array zurück');
      return [];
    }

    // Blob-Inhalt laden und als JSON parsen
    const response = await fetch(guestbookBlob.url);
    const entries: Entry[] = await response.json();

    return entries.reverse(); // Neueste zuerst
  } catch (error) {
    console.error('[blob.service] Fehler beim Laden:', error);
    return [];
  }
}

/**
 * Neuen Eintrag hinzufügen.
 *
 * Laravel-Äquivalent: Entry::create(['name' => $name, 'message' => $message])
 *
 * WICHTIG: Bei JSON-Storage müssen wir immer:
 * 1. Die komplette Datei laden
 * 2. Den neuen Eintrag hinzufügen
 * 3. Die komplette Datei neu speichern
 *
 * Das ist ineffizient bei vielen Einträgen, aber für Solo-Tools kein Problem.
 */
export async function addEntry(data: CreateEntryData): Promise<Entry> {
  // Neuen Eintrag erstellen mit generierter ID und Timestamp
  const newEntry: Entry = {
    id: crypto.randomUUID(), // Eindeutige ID generieren
    name: data.name,
    message: data.message,
    createdAt: new Date().toISOString(),
  };

  // Lokal: Einfach zum Memory-Store hinzufügen
  if (!isBlobConfigured()) {
    console.log('[blob.service] Kein BLOB_TOKEN – speichere in Memory');
    memoryStore.push(newEntry);
    return newEntry;
  }

  try {
    // 1. Bestehende Einträge laden
    const existingEntries = await getEntries();

    // 2. Neuen Eintrag hinzufügen (am Ende, da wir beim Laden reverse() machen)
    const allEntries = [...existingEntries.reverse(), newEntry];

    // 3. Komplette Datei neu speichern
    //    put() überschreibt die Datei wenn sie existiert
    await put(BLOB_FILENAME, JSON.stringify(allEntries, null, 2), {
      access: 'public', // Muss public sein damit wir die URL fetchen können
      addRandomSuffix: false, // Immer denselben Dateinamen verwenden
    });

    console.log('[blob.service] Eintrag gespeichert:', newEntry.id);
    return newEntry;
  } catch (error) {
    console.error('[blob.service] Fehler beim Speichern:', error);
    throw error;
  }
}
