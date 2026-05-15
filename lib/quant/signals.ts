/**
 * Signal Detection Framework (Universal + NFL extensible)
 * Analyzes T1 -> T2 -> T3 movement to tag games with actionable intelligence.
 */

import { Snapshot, Signal, BookOdds } from '../types';
import { impliedProbability, americanToDecimal } from './odds';

interface Movement {
  homeDelta: number; // change in implied prob for home
  awayDelta: number;
  direction: 'home' | 'away' | 'stable';
  magnitude: number;
}

function calculateMovement(s1: Snapshot, s2: Snapshot): Movement {
  // Use average across books for robustness
  const avgProbHome1 = averageImpliedProb(s1.books, 'home');
  const avgProbHome2 = averageImpliedProb(s2.books, 'home');

  const homeDelta = avgProbHome2 - avgProbHome1;
  const awayDelta = -homeDelta; // zero sum approx

  let direction: 'home' | 'away' | 'stable' = 'stable';
  const mag = Math.abs(homeDelta);

  if (mag > 0.03) {
    direction = homeDelta > 0 ? 'home' : 'away';
  }

  return { homeDelta, awayDelta, direction, magnitude: mag };
}

function averageImpliedProb(books: BookOdds[], side: 'home' | 'away'): number {
  if (!books.length) return 0.5;
  const probs = books.map(b => {
    const ml = side === 'home' ? b.homeMoneyline : b.awayMoneyline;
    return impliedProbability(ml);
  });
  return probs.reduce((a, b) => a + b, 0) / probs.length;
}

export function detectSignals(gameId: string, snapshots: Snapshot[]): Signal[] {
  if (snapshots.length < 2) return [];

  const signals: Signal[] = [];
  const t1 = snapshots.find(s => s.label === 'T1') || snapshots[0];
  const t2 = snapshots.find(s => s.label === 'T2') || snapshots[1];
  const t3 = snapshots.find(s => s.label === 'T3') || snapshots[snapshots.length - 1];

  const moveT1T2 = calculateMovement(t1, t2);
  const moveT2T3 = calculateMovement(t2, t3);
  const moveT1T3 = calculateMovement(t1, t3);

  const latestBooks = t3.books;
  const homeFav = latestBooks[0].homeMoneyline < latestBooks[0].awayMoneyline;

  // === STEAM MOVE ===
  if (moveT2T3.magnitude > 0.06 && moveT1T3.magnitude > 0.08) {
    signals.push({
      type: 'Steam Move',
      description: `Heavy money forcing line ${moveT2T3.direction === 'home' ? 'toward home' : 'toward away'} in final window.`,
      impact: 'positive',
      magnitude: Math.min(1, moveT2T3.magnitude * 8),
    });
  }

  // === RESISTANCE ===
  if (moveT1T3.magnitude < 0.02 && Math.abs(moveT2T3.magnitude) < 0.015) {
    signals.push({
      type: 'Resistance',
      description: 'Line held firm despite significant public betting volume. Sharp money may be on other side.',
      impact: 'negative',
      magnitude: 0.6,
    });
  }

  // === ANCHOR FAVORITE ===
  const avgHomeProb = averageImpliedProb(latestBooks, 'home');
  if (homeFav && avgHomeProb > 0.72) {
    signals.push({
      type: 'Anchor Favorite',
      description: 'Strong multi-book consensus on heavy favorite. Public side but sharp supported.',
      impact: 'positive',
      magnitude: 0.75,
    });
  }

  // === UNDERDOG STRENGTHENING ===
  if (!homeFav && moveT1T3.direction === 'away' && moveT1T3.magnitude > 0.04) {
    signals.push({
      type: 'Underdog Strengthening',
      description: 'Dog money coming in late. Line moving toward underdog — potential value.',
      impact: 'positive',
      magnitude: Math.min(0.9, moveT1T3.magnitude * 10),
    });
  }

  // === MARKET COMPRESSION ===
  const spreadT1 = Math.abs(t1.books[0].homeMoneyline - t1.books[0].awayMoneyline);
  const spreadT3 = Math.abs(t3.books[0].homeMoneyline - t3.books[0].awayMoneyline);
  if (spreadT3 < spreadT1 * 0.7 && spreadT1 > 80) {
    signals.push({
      type: 'Market Compression',
      description: 'Odds tightening significantly. Market becoming more efficient or trap forming.',
      impact: 'neutral',
      magnitude: 0.5,
    });
  }

  // === REVERSE LINE MOVEMENT (simplified) ===
  if (moveT1T3.direction === (homeFav ? 'away' : 'home') && moveT1T3.magnitude > 0.035) {
    signals.push({
      type: 'Reverse Line Movement',
      description: 'Line moving against the favorite/public side. Classic sharp indicator.',
      impact: 'positive',
      magnitude: 0.8,
    });
  }

  // === TRAP RISK ===
  if (homeFav && moveT1T3.direction === 'home' && moveT1T3.magnitude > 0.05) {
    signals.push({
      type: 'Trap Risk',
      description: 'Heavy favorite being bet heavily. Classic trap game — consider the other side.',
      impact: 'negative',
      magnitude: 0.65,
    });
  }

  // === COIN FLIP / HIGH VARIANCE ===
  if (avgHomeProb > 0.48 && avgHomeProb < 0.52) {
    signals.push({
      type: 'Coin Flip',
      description: 'Near 50/50 game. High variance — avoid in parlays or size small.',
      impact: 'negative',
      magnitude: 0.4,
    });
  }

  // === LATE MOVEMENT ===
  if (moveT2T3.magnitude > 0.04) {
    signals.push({
      type: 'Late Movement',
      description: `Significant action in final hours. ${moveT2T3.direction.toUpperCase()} side getting late support.`,
      impact: moveT2T3.direction === (homeFav ? 'home' : 'away') ? 'positive' : 'neutral',
      magnitude: 0.55,
    });
  }

  return signals;
}
