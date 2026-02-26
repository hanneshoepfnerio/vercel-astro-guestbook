// ============================================================
// DEBT CALCULATOR - Schulden-Berechnung und Optimierung
// ============================================================
//
// Pure Functions ohne API-Aufrufe.
// Berechnet Balancen und minimiert die Anzahl der Überweisungen.

import type { Transaction, Balance, Debt, DebtSummary } from '../types/splitpay';

/**
 * Extrahiert alle einzigartigen Teilnehmer aus den Transaktionen.
 */
export function extractParticipants(transactions: Transaction[]): string[] {
  const participants = new Set<string>();

  for (const t of transactions) {
    if (t.paidBy) {
      participants.add(t.paidBy);
    }
    for (const p of t.splitAmong) {
      participants.add(p);
    }
  }

  return Array.from(participants).sort();
}

/**
 * Berechnet die Balance für jeden Teilnehmer.
 *
 * Positiv = bekommt Geld zurück
 * Negativ = schuldet Geld
 */
export function calculateBalances(
  transactions: Transaction[],
  participants: string[]
): Balance[] {
  // Initialisiere Balancen
  const balances: Map<string, number> = new Map();
  for (const p of participants) {
    balances.set(p, 0);
  }

  for (const t of transactions) {
    // Bestimme auf wen aufgeteilt wird
    let splitAmong = t.splitAmong;
    if (splitAmong.length === 0) {
      // Leer = auf alle aufteilen
      splitAmong = participants;
    }

    const splitCount = splitAmong.length;
    if (splitCount === 0) continue;

    const perPerson = t.amount / splitCount;

    if (t.type === 'Ausgabe') {
      // Ausgabe: Zahler bekommt +Betrag (hat vorgestreckt)
      // Splitter bekommen -perPerson (schulden ihren Anteil)
      const currentPayer = balances.get(t.paidBy) ?? 0;
      balances.set(t.paidBy, currentPayer + t.amount);

      for (const person of splitAmong) {
        const current = balances.get(person) ?? 0;
        balances.set(person, current - perPerson);
      }
    } else if (t.type === 'Einnahme') {
      // Einnahme: Empfänger bekommt +Betrag
      // Alle bekommen -perPerson (ihren Anteil)
      const currentReceiver = balances.get(t.paidBy) ?? 0;
      balances.set(t.paidBy, currentReceiver + t.amount);

      for (const person of splitAmong) {
        const current = balances.get(person) ?? 0;
        balances.set(person, current - perPerson);
      }
    } else if (t.type === 'Ausgleich') {
      // Ausgleich: Direkter Transfer von Schulden
      // Zahler begleicht Schulden: +Betrag (weniger im Minus)
      // Empfaenger bekommt Zahlung: -Betrag (weniger im Plus)
      const currentPayer = balances.get(t.paidBy) ?? 0;
      balances.set(t.paidBy, currentPayer + t.amount);

      // Empfaenger aus splitAmong (falls angegeben)
      if (splitAmong.length === 1 && splitAmong[0] !== t.paidBy) {
        const receiver = splitAmong[0];
        const currentReceiver = balances.get(receiver) ?? 0;
        balances.set(receiver, currentReceiver - t.amount);
      }
    }
  }

  // Zu Array konvertieren und runden
  return Array.from(balances.entries())
    .map(([name, amount]) => ({
      name,
      amount: Math.round(amount * 100) / 100, // Auf 2 Dezimalstellen runden
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Optimiert die Schulden um die minimale Anzahl an Überweisungen zu erhalten.
 *
 * Greedy-Algorithmus: Immer den größten Schuldner mit dem größten Gläubiger ausgleichen.
 */
export function optimizeTransfers(balances: Balance[]): Debt[] {
  // Kopieren um Original nicht zu verändern
  const creditors: Balance[] = []; // Positive Balance (bekommen Geld)
  const debtors: Balance[] = [];   // Negative Balance (schulden Geld)

  for (const b of balances) {
    if (b.amount > 0.01) {
      creditors.push({ ...b });
    } else if (b.amount < -0.01) {
      debtors.push({ ...b });
    }
  }

  // Sortieren: Größte Beträge zuerst
  creditors.sort((a, b) => b.amount - a.amount);
  debtors.sort((a, b) => a.amount - b.amount); // Negativste zuerst

  const transfers: Debt[] = [];
  let i = 0;
  let j = 0;

  while (i < creditors.length && j < debtors.length) {
    const credit = creditors[i].amount;
    const debt = Math.abs(debtors[j].amount);

    const transferAmount = Math.min(credit, debt);

    if (transferAmount > 0.01) {
      transfers.push({
        from: debtors[j].name,
        to: creditors[i].name,
        amount: Math.round(transferAmount * 100) / 100,
      });
    }

    creditors[i].amount -= transferAmount;
    debtors[j].amount += transferAmount;

    if (creditors[i].amount < 0.01) i++;
    if (debtors[j].amount > -0.01) j++;
  }

  return transfers;
}

/**
 * Berechnet die komplette Schulden-Zusammenfassung.
 */
export function calculateDebtSummary(transactions: Transaction[]): DebtSummary {
  const participants = extractParticipants(transactions);
  const balances = calculateBalances(transactions, participants);
  const transfers = optimizeTransfers(balances);

  // Totals berechnen
  let totalExpenses = 0;
  let totalIncome = 0;

  for (const t of transactions) {
    if (t.type === 'Ausgabe') {
      totalExpenses += t.amount;
    } else if (t.type === 'Einnahme') {
      totalIncome += t.amount;
    }
  }

  return {
    balances,
    transfers,
    participants,
    totalExpenses: Math.round(totalExpenses * 100) / 100,
    totalIncome: Math.round(totalIncome * 100) / 100,
  };
}
