/**
 * Confidence Scoring Engine
 * Rule-based core (45-95) + feature boosts from signals, movement, consensus, home advantage.
 * Designed to be transparent and tunable. NFL module can add player/injury factors later.
 */

import { Signal } from '../types';
import { vigAdjustedProbability } from './odds';

export function calculateConfidence(
  baseImpliedProb: number,
  signals: Signal[],
  isHome: boolean,
  movementMagnitude: number = 0
): number {
  // Start with conservative base
  let score = 52 + (baseImpliedProb - 0.5) * 60; // map 0.5 -> ~52, 0.75 -> ~67 etc.

  // Signal boosts / penalties
  signals.forEach(sig => {
    const weight = sig.magnitude * 12;
    if (sig.impact === 'positive') score += weight;
    else if (sig.impact === 'negative') score -= weight * 0.7;
  });

  // Home advantage (small but real in NFL)
  if (isHome) score += 4;

  // Movement conviction
  if (movementMagnitude > 0.05) score += 6;
  if (movementMagnitude > 0.08) score += 4;

  // Clamp to professional range
  score = Math.max(48, Math.min(94, Math.round(score)));

  return score;
}

export function generateExplanation(
  predictedSide: 'home' | 'away',
  homeTeam: string,
  awayTeam: string,
  confidence: number,
  signals: Signal[]
): string {
  const winner = predictedSide === 'home' ? homeTeam : awayTeam;
  const opp = predictedSide === 'home' ? awayTeam : homeTeam;

  let expl = `${winner} is our pick with ${confidence}% confidence. `;

  const positive = signals.filter(s => s.impact === 'positive');
  const negative = signals.filter(s => s.impact === 'negative');

  if (positive.length > 0) {
    expl += `Key supports: ${positive.map(s => s.type).join(', ')}. `;
  }
  if (negative.length > 0 && confidence < 75) {
    expl += `Caution flags: ${negative.map(s => s.type).join(', ')}. `;
  }

  if (confidence > 82) {
    expl += 'Strong edge detected across multiple indicators.';
  } else if (confidence > 68) {
    expl += 'Solid model conviction with good signal alignment.';
  } else {
    expl += 'Lean play — monitor late movement before committing.';
  }

  return expl;
}
