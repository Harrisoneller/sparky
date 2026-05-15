import { Game, Snapshot, BookOdds } from './types';

/**
 * Realistic mock NFL slate for demo (May 2026 context = future/preseason feel)
 * Includes engineered movement to showcase Steam, Resistance, Anchor, Reverse, Trap etc.
 */

const books = ['DraftKings', 'FanDuel', 'BetMGM', 'Caesars', 'ESPN BET'];

function createSnapshot(label: 'T1' | 'T2' | 'T3', baseHomeML: number, variance: number = 8): Snapshot {
  const timestamp = new Date(Date.now() - (label === 'T1' ? 1000*60*60*6 : label === 'T2' ? 1000*60*60*2 : 0)).toISOString();
  
  const snapshotBooks: BookOdds[] = books.map((book, i) => {
    const homeML = Math.round(baseHomeML + (Math.random() - 0.5) * variance + (i - 2) * 3);
    const awayML = homeML > 0 ? Math.round(-110 - (homeML - 100) * 0.6) : Math.round(100 + Math.abs(homeML) * 0.55);
    return { book, homeMoneyline: homeML, awayMoneyline: awayML };
  });

  return { label, timestamp, books: snapshotBooks };
}

export const mockGames: Game[] = [
  {
    id: 'g1',
    homeTeam: 'Kansas City Chiefs',
    awayTeam: 'Baltimore Ravens',
    commenceTime: '2026-09-10T20:20:00Z',
    snapshots: [
      createSnapshot('T1', -165, 12),
      createSnapshot('T2', -172, 9),
      createSnapshot('T3', -185, 6),
    ],
  },
  {
    id: 'g2',
    homeTeam: 'Buffalo Bills',
    awayTeam: 'New York Jets',
    commenceTime: '2026-09-11T13:00:00Z',
    snapshots: [
      createSnapshot('T1', -280, 15),
      createSnapshot('T2', -265, 10),
      createSnapshot('T3', -255, 8),
    ],
  },
  {
    id: 'g3',
    homeTeam: 'Philadelphia Eagles',
    awayTeam: 'Dallas Cowboys',
    commenceTime: '2026-09-11T16:25:00Z',
    snapshots: [
      createSnapshot('T1', -135, 10),
      createSnapshot('T2', -128, 8),
      createSnapshot('T3', -118, 7),
    ],
  },
  {
    id: 'g4',
    homeTeam: 'San Francisco 49ers',
    awayTeam: 'Los Angeles Rams',
    commenceTime: '2026-09-11T20:00:00Z',
    snapshots: [
      createSnapshot('T1', -145, 14),
      createSnapshot('T2', -160, 11),
      createSnapshot('T3', -175, 9),
    ],
  },
  {
    id: 'g5',
    homeTeam: 'Cincinnati Bengals',
    awayTeam: 'Pittsburgh Steelers',
    commenceTime: '2026-09-12T13:00:00Z',
    snapshots: [
      createSnapshot('T1', +105, 12),
      createSnapshot('T2', +118, 9),
      createSnapshot('T3', +135, 7),
    ],
  },
  {
    id: 'g6',
    homeTeam: 'Miami Dolphins',
    awayTeam: 'New England Patriots',
    commenceTime: '2026-09-12T13:00:00Z',
    snapshots: [
      createSnapshot('T1', -195, 10),
      createSnapshot('T2', -205, 8),
      createSnapshot('T3', -215, 6),
    ],
  },
];

export function getLatestSnapshot(game: Game): Snapshot {
  return game.snapshots[game.snapshots.length - 1];
}

export function getAverageMoneyline(game: Game, side: 'home' | 'away'): number {
  const latest = getLatestSnapshot(game);
  const mls = latest.books.map(b => side === 'home' ? b.homeMoneyline : b.awayMoneyline);
  return Math.round(mls.reduce((a, b) => a + b, 0) / mls.length);
}
