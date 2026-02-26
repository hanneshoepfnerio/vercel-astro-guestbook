// ============================================================
// SPLITPAY TYPESCRIPT INTERFACES
// ============================================================
//
// Datenstrukturen für die Splitpay-App.
// Eine Transaktion ist eine Ausgabe, Einnahme oder ein Ausgleich.

/**
 * Transaktionstyp
 */
export type TransactionType = 'Ausgabe' | 'Einnahme' | 'Ausgleich';

/**
 * Eine Transaktion (Ausgabe, Einnahme oder Ausgleich).
 */
export interface Transaction {
  /** Notion Page ID */
  id: string;

  /** Was wurde bezahlt/erhalten */
  description: string;

  /** Wer hat bezahlt */
  paidBy: string;

  /** Betrag in EUR */
  amount: number;

  /** Datum der Ausgabe */
  when: string;

  /** Auf wen aufgeteilt (leer = alle) */
  splitAmong: string[];

  /** Art der Transaktion */
  type: TransactionType;

  /** Erstellungszeitpunkt (von Notion) */
  createdAt: string;
}

/**
 * Daten zum Erstellen einer neuen Transaktion.
 */
export interface CreateTransactionData {
  description: string;
  paidBy: string;
  amount: number;
  when?: string;
  splitAmong?: string[];
  type?: TransactionType;
}

/**
 * Schuld von einer Person an eine andere.
 */
export interface Debt {
  from: string;
  to: string;
  amount: number;
}

/**
 * Balance einer Person (positiv = bekommt Geld, negativ = schuldet Geld).
 */
export interface Balance {
  name: string;
  amount: number;
}

/**
 * Zusammenfassung aller Schulden mit optimierten Überweisungen.
 */
export interface DebtSummary {
  /** Balance pro Person */
  balances: Balance[];

  /** Optimierte Überweisungen (minimale Anzahl) */
  transfers: Debt[];

  /** Alle Teilnehmer */
  participants: string[];

  /** Gesamtausgaben */
  totalExpenses: number;

  /** Gesamteinnahmen */
  totalIncome: number;
}
