// ============================================================
// TEST: Debt Calculator
// ============================================================
// Ausfuehren mit: npx tsx test-debt-calculator.ts

import {
  extractParticipants,
  calculateBalances,
  optimizeTransfers,
  calculateDebtSummary,
} from './src/services/debt-calculator';
import type { Transaction } from './src/types/splitpay';

// Test-Daten
const testTransactions: Transaction[] = [
  {
    id: '1',
    description: 'Supermarkt',
    paidBy: 'Anna',
    amount: 60,
        splitAmong: [], // leer = alle
    type: 'Ausgabe',
    createdAt: '2024-01-15T10:00:00Z',
  },
  {
    id: '2',
    description: 'Restaurant',
    paidBy: 'Ben',
    amount: 90,
        splitAmong: [], // leer = alle
    type: 'Ausgabe',
    createdAt: '2024-01-16T12:00:00Z',
  },
  {
    id: '3',
    description: 'Kino',
    paidBy: 'Clara',
    amount: 30,
        splitAmong: ['Anna', 'Clara'], // nur Anna und Clara
    type: 'Ausgabe',
    createdAt: '2024-01-17T20:00:00Z',
  },
];

console.log('========================================');
console.log('TEST: Debt Calculator');
console.log('========================================\n');

// Test 1: Teilnehmer extrahieren
console.log('1. Teilnehmer extrahieren:');
const participants = extractParticipants(testTransactions);
console.log('   Gefunden:', participants);
console.log('   Erwartet: [Anna, Ben, Clara]');
console.log('   OK:', JSON.stringify(participants) === JSON.stringify(['Anna', 'Ben', 'Clara']));
console.log();

// Test 2: Balancen berechnen
console.log('2. Balancen berechnen:');
console.log('   Transaktionen:');
console.log('   - Anna zahlt 60 EUR (alle 3)  -> Anna: +60, jeder: -20');
console.log('   - Ben zahlt 90 EUR (alle 3)   -> Ben: +90, jeder: -30');
console.log('   - Clara zahlt 30 EUR (Anna+Clara) -> Clara: +30, Anna+Clara: -15');
console.log();
console.log('   Erwartete Balancen:');
console.log('   - Anna:  +60 - 20 - 30 - 15 = -5');
console.log('   - Ben:   +90 - 20 - 30 - 0  = +40');
console.log('   - Clara: +30 - 20 - 30 - 15 = -35');
console.log();

const balances = calculateBalances(testTransactions, participants);
console.log('   Berechnete Balancen:');
for (const b of balances) {
  console.log(`   - ${b.name}: ${b.amount >= 0 ? '+' : ''}${b.amount} EUR`);
}
console.log();

// Test 3: Transfers optimieren
console.log('3. Optimierte Transfers:');
const transfers = optimizeTransfers(balances);
console.log('   Wer schuldet wem:');
for (const t of transfers) {
  console.log(`   - ${t.from} zahlt ${t.amount} EUR an ${t.to}`);
}
console.log();
console.log('   Erwartung: Anna (-5) und Clara (-35) zahlen an Ben (+40)');
console.log('   Summe der Schulden:', transfers.reduce((sum, t) => sum + t.amount, 0), 'EUR');
console.log();

// Test 4: Komplette Zusammenfassung
console.log('4. Komplette Zusammenfassung:');
const summary = calculateDebtSummary(testTransactions);
console.log('   Teilnehmer:', summary.participants);
console.log('   Gesamtausgaben:', summary.totalExpenses, 'EUR');
console.log('   Gesamteinnahmen:', summary.totalIncome, 'EUR');
console.log('   Anzahl Transfers:', summary.transfers.length);
console.log();

// Test 5: Ausgleich testen
console.log('5. Test mit Ausgleich:');
const transactionsWithSettlement: Transaction[] = [
  ...testTransactions,
  {
    id: '4',
    description: 'Ausgleich an Ben',
    paidBy: 'Clara',
    amount: 35,
        splitAmong: ['Ben'], // Empfaenger
    type: 'Ausgleich',
    createdAt: '2024-01-18T10:00:00Z',
  },
];

const summaryAfterSettlement = calculateDebtSummary(transactionsWithSettlement);
console.log('   Nach Claras Ausgleich (35 EUR an Ben):');
console.log('   Balancen:');
for (const b of summaryAfterSettlement.balances) {
  console.log(`   - ${b.name}: ${b.amount >= 0 ? '+' : ''}${b.amount} EUR`);
}
console.log('   Verbleibende Transfers:', summaryAfterSettlement.transfers.length);
for (const t of summaryAfterSettlement.transfers) {
  console.log(`   - ${t.from} zahlt ${t.amount} EUR an ${t.to}`);
}
console.log();

// Test 6: Einnahmen testen
console.log('6. Test mit Einnahmen:');
const transactionsWithIncome: Transaction[] = [
  {
    id: '1',
    description: 'Supermarkt',
    paidBy: 'Anna',
    amount: 60,
        splitAmong: [],
    type: 'Ausgabe',
    createdAt: '2024-01-15T10:00:00Z',
  },
  {
    id: '2',
    description: 'Pfandrueckgabe',
    paidBy: 'Ben',
    amount: 30,
        splitAmong: [], // auf alle aufteilen
    type: 'Einnahme',
    createdAt: '2024-01-16T12:00:00Z',
  },
];

console.log('   Transaktionen:');
console.log('   - Anna zahlt 60 EUR Ausgabe (alle 3)');
console.log('   - Ben bekommt 30 EUR Einnahme (auf alle 3 aufgeteilt)');
console.log();
console.log('   Erwartete Balancen:');
console.log('   - Anna:  +60 - 20 - 10 = +30 (bekommt Geld)');
console.log('   - Ben:   -20 + 30 - 10 = 0');
console.log('   - Clara: -20 - 10 = -30 (schuldet Geld)');
console.log();

const incomeParticipants = extractParticipants(transactionsWithIncome);
// Manuell Clara hinzufuegen da sie in keiner Transaktion vorkommt
const allParticipants = ['Anna', 'Ben', 'Clara'];
const incomeBalances = calculateBalances(transactionsWithIncome, allParticipants);
console.log('   Berechnete Balancen:');
for (const b of incomeBalances) {
  console.log(`   - ${b.name}: ${b.amount >= 0 ? '+' : ''}${b.amount} EUR`);
}

const incomeTransfers = optimizeTransfers(incomeBalances);
console.log('   Optimierte Transfers:');
for (const t of incomeTransfers) {
  console.log(`   - ${t.from} zahlt ${t.amount} EUR an ${t.to}`);
}
console.log();

// Test 7: Leere Transaktionen
console.log('7. Leere Transaktionen:');
const emptySummary = calculateDebtSummary([]);
console.log('   Teilnehmer:', emptySummary.participants.length);
console.log('   Transfers:', emptySummary.transfers.length);
console.log('   OK:', emptySummary.participants.length === 0 && emptySummary.transfers.length === 0);
console.log();

// Test 8: Einnahme nur fuer bestimmte Personen
console.log('8. Einnahme nur fuer bestimmte Personen:');
const partialIncomeTransactions: Transaction[] = [
  {
    id: '1',
    description: 'Konzertticket Rueckerstattung',
    paidBy: 'Anna',
    amount: 40,
        splitAmong: ['Anna', 'Ben'], // Nur Anna und Ben bekommen was
    type: 'Einnahme',
    createdAt: '2024-01-15T10:00:00Z',
  },
];
console.log('   Anna bekommt 40 EUR, aufgeteilt auf Anna+Ben');
console.log('   Erwartet: Anna +40-20=+20, Ben -20');

const partialBalances = calculateBalances(partialIncomeTransactions, ['Anna', 'Ben', 'Clara']);
for (const b of partialBalances) {
  console.log(`   - ${b.name}: ${b.amount >= 0 ? '+' : ''}${b.amount} EUR`);
}
console.log();

console.log('========================================');
console.log('TESTS ABGESCHLOSSEN');
console.log('========================================');
