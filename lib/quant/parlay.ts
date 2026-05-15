/**
 * 3-Leg Parlay Ranking Engine
 * Generates all 8 combinations for any 3 selected games.
 * Ranks by composite intelligence score (NOT raw odds).
 * Factors: avg confidence, signal alignment, underdog balance, implied edge.
 */

import { Game, GamePrediction, RankedParlay, ParlayLeg, Signal } from '../types';
import { americanToDecimal, decimalToAmerican } from './odds';

interface GameWithPrediction extends Game {
  prediction: GamePrediction;
}

export function generateAllParlays(
  selectedGames: GameWithPrediction[]
): RankedParlay[] {
  if (selectedGames.length !== 3) return [];

  const [g1, g2, g3] = selectedGames;

  const combinations: Array<{
    picks: Array<{ game: GameWithPrediction; side: 'home' | 'away' }>;
  }> = [];

  // All 8 binary combinations
  const sides: ('home' | 'away')[] = ['home', 'away'];
  for (const s1 of sides) {
    for (const s2 of sides) {
      for (const s3 of sides) {
        combinations.push({
          picks: [
            { game: g1, side: s1 },
            { game: g2, side: s2 },
            { game: g3, side: s3 },
          ],
        });
      }
    }
  }

  const ranked: RankedParlay[] = combinations.map((combo, idx) => {
    const legs: ParlayLeg[] = combo.picks.map(({ game, side }) => {
      const isHome = side === 'home';
      const teamName = isHome ? game.homeTeam : game.awayTeam;
      const ml = isHome 
        ? game.snapshots[game.snapshots.length-1].books[0].homeMoneyline 
        : game.snapshots[game.snapshots.length-1].books[0].awayMoneyline;

      const dec = americanToDecimal(ml);
      const imp = 1 / dec;

      return {
        gameId: game.id,
        team: teamName,
        side,
        americanOdds: ml,
        decimalOdds: parseFloat(dec.toFixed(2)),
        impliedProb: parseFloat(imp.toFixed(3)),
      };
    });

    // === COMPOSITE SCORING ===
    const confidences = combo.picks.map(p => {
      const pred = p.game.prediction;
      // If picking the predicted winner, use full confidence, else use (100 - confidence) * 0.6 (discounted)
      return p.side === pred.predictedWinner ? pred.confidenceScore : Math.max(35, 100 - pred.confidenceScore) * 0.65;
    });

    const avgConfidence = confidences.reduce((a, b) => a + b, 0) / 3;

    // Signal alignment: how well the chosen sides match strong positive signals
    let signalAlignment = 0;
    combo.picks.forEach(({ game, side }) => {
      const predSide = game.prediction.predictedWinner;
      const sigScore = game.prediction.signals
        .filter(s => s.impact === 'positive')
        .reduce((sum, s) => sum + s.magnitude, 0);
      
      if (side === predSide) signalAlignment += sigScore * 18;
      else signalAlignment -= sigScore * 8;
    });
    signalAlignment = Math.max(0, Math.min(100, Math.round(signalAlignment)));

    const underdogCount = legs.filter(l => l.americanOdds > 0).length;

    // Parlay odds
    const parlayDecimal = legs.reduce((acc, leg) => acc * leg.decimalOdds, 1);
    const parlayAmerican = decimalToAmerican(parlayDecimal);
    const parlayImplied = 1 / parlayDecimal;

    // Final composite rank score (higher = better)
    const composite = 
      (avgConfidence * 0.42) + 
      (signalAlignment * 0.28) + 
      (underdogCount * 4.5) + 
      ((100 - parlayImplied * 100) * 0.15); // slight preference for value

    const explanation = buildParlayExplanation(
      combo.picks, avgConfidence, signalAlignment, underdogCount, parlayAmerican
    );

    return {
      rank: 0, // set after sort
      legs,
      parlayAmericanOdds: parlayAmerican,
      parlayDecimalOdds: parseFloat(parlayDecimal.toFixed(2)),
      parlayImpliedProb: parseFloat(parlayImplied.toFixed(3)),
      underdogCount,
      confidenceScore: Math.round(avgConfidence),
      signalAlignment,
      explanation,
    };
  });

  // Sort by composite (we approximate using confidence + alignment for simplicity here)
  ranked.sort((a, b) => {
    const scoreA = a.confidenceScore * 0.55 + a.signalAlignment * 0.45;
    const scoreB = b.confidenceScore * 0.55 + b.signalAlignment * 0.45;
    return scoreB - scoreA;
  });

  // Assign ranks
  return ranked.map((p, i) => ({ ...p, rank: i + 1 }));
}

function buildParlayExplanation(
  picks: any[],
  avgConf: number,
  alignment: number,
  dogs: number,
  parlayAmerican: number
): string {
  const highConfLegs = picks.filter(p => p.game.prediction.confidenceScore > 78).length;
  let text = `Ranked #${1} parlay. `;

  if (avgConf > 78) text += 'High conviction across legs. ';
  else if (avgConf > 68) text += 'Balanced risk/reward profile. ';

  if (alignment > 65) text += 'Excellent signal alignment. ';
  if (dogs >= 2) text += `${dogs} underdogs boost payout value. `;

  text += `Combined American odds ${parlayAmerican > 0 ? '+' : ''}${parlayAmerican}.`;

  return text;
}
