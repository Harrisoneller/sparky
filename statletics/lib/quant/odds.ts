/**
 * Universal Odds Engine
 * Handles American <-> Decimal conversion, implied probability, vig adjustment.
 * Pure functions, no side effects. Used across all sports.
 */

export function americanToDecimal(american: number): number {
  if (american > 0) {
    return 1 + american / 100;
  }
  return 1 + 100 / Math.abs(american);
}

export function decimalToAmerican(decimal: number): number {
  if (decimal >= 2) {
    return Math.round((decimal - 1) * 100);
  }
  return Math.round(-100 / (decimal - 1));
}

export function impliedProbability(american: number): number {
  const decimal = americanToDecimal(american);
  return 1 / decimal;
}

/**
 * Simple vig adjustment. Assumes ~4.5% total vig across two sides.
 * More sophisticated would solve for true probs that sum to 1 - vig.
 */
export function vigAdjustedProbability(american: number, vig: number = 0.045): number {
  const rawProb = impliedProbability(american);
  // Rough normalization - in production use proper no-vig calc
  const otherSideProb = 1 - rawProb;
  const total = rawProb + otherSideProb;
  const fairProb = rawProb / total;
  return Math.max(0.01, Math.min(0.99, fairProb * (1 - vig)));
}

export function getFavorite( homeML: number, awayML: number ): 'home' | 'away' {
  return homeML < awayML ? 'home' : 'away';
}

export function calculateEdge(predictedProb: number, decimalOdds: number): number {
  const implied = 1 / decimalOdds;
  return predictedProb - implied;
}
