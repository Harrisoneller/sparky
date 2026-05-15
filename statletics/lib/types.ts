export interface BookOdds {
  book: string;
  homeMoneyline: number; // American, e.g. -150 or +120
  awayMoneyline: number;
}

export interface Snapshot {
  label: 'T1' | 'T2' | 'T3';
  timestamp: string;
  books: BookOdds[];
}

export interface Game {
  id: string;
  homeTeam: string;
  awayTeam: string;
  commenceTime: string; // ISO or display
  snapshots: Snapshot[];
  homeIsFavorite?: boolean;
}

export interface Signal {
  type: string;
  description: string;
  impact: 'positive' | 'negative' | 'neutral';
  magnitude: number; // 0-1
}

export interface GamePrediction {
  gameId: string;
  predictedWinner: 'home' | 'away';
  confidenceScore: number; // 45-95
  signals: Signal[];
  explanation: string;
  impliedProb: number;
  vigAdjustedProb: number;
  edge: number;
}

export interface ParlayLeg {
  gameId: string;
  team: string; // the picked team name
  side: 'home' | 'away';
  americanOdds: number;
  decimalOdds: number;
  impliedProb: number;
}

export interface RankedParlay {
  rank: number;
  legs: ParlayLeg[];
  parlayAmericanOdds: number;
  parlayDecimalOdds: number;
  parlayImpliedProb: number;
  underdogCount: number;
  confidenceScore: number; // composite
  signalAlignment: number; // 0-100
  explanation: string;
}

export interface HistoricalRecord {
  date: string;
  gameId: string;
  predictedWinner: string;
  actualWinner: string;
  correct: boolean;
  confidence: number;
  parlayRank?: number;
}

// For UI state
export type Tab = 'dashboard' | 'parlay' | 'history' | 'admin';
