/**
 * Statletics Intelligence Layer
 * Single source of truth for all predictions, signals, and parlay ranking.
 * Universal engine ready for sport-specific modules (NFL first).
 */

import { Game, GamePrediction, Signal } from '../types';
import { detectSignals } from './signals';
import { calculateConfidence, generateExplanation } from './confidence';
import { impliedProbability, vigAdjustedProbability, getFavorite } from './odds';
import { getLatestSnapshot, getAverageMoneyline } from '../mockData';

export function generatePrediction(game: Game): GamePrediction {
  const latest = getLatestSnapshot(game);
  const avgHomeML = getAverageMoneyline(game, 'home');
  const avgAwayML = getAverageMoneyline(game, 'away');

  const homeProb = impliedProbability(avgHomeML);
  const awayProb = impliedProbability(avgAwayML);

  const signals: Signal[] = detectSignals(game.id, game.snapshots);

  // Determine predicted winner using model (favored + signal adjusted)
  const homeFav = getFavorite(avgHomeML, avgAwayML) === 'home';
  let predictedWinner: 'home' | 'away' = homeFav ? 'home' : 'away';

  // Simple signal override for demo (in prod more sophisticated)
  const steamOnAway = signals.some(s => s.type === 'Steam Move' && s.description.includes('away'));
  const underdogStrength = signals.some(s => s.type === 'Underdog Strengthening');
  if (underdogStrength && homeFav) predictedWinner = 'away';
  if (steamOnAway && homeFav) predictedWinner = 'away';

  const baseProb = predictedWinner === 'home' ? homeProb : awayProb;
  const vigAdj = vigAdjustedProbability(predictedWinner === 'home' ? avgHomeML : avgAwayML);

  const movementMag = Math.abs(
    impliedProbability(getAverageMoneyline(game, 'home')) - 
    impliedProbability(game.snapshots[0].books[0].homeMoneyline)
  );

  const confidence = calculateConfidence(baseProb, signals, predictedWinner === 'home', movementMag);

  const explanation = generateExplanation(predictedWinner, game.homeTeam, game.awayTeam, confidence, signals);

  const edge = (vigAdj - (predictedWinner === 'home' ? homeProb : awayProb)) * 100;

  return {
    gameId: game.id,
    predictedWinner,
    confidenceScore: confidence,
    signals,
    explanation,
    impliedProb: parseFloat(baseProb.toFixed(3)),
    vigAdjustedProb: parseFloat(vigAdj.toFixed(3)),
    edge: parseFloat(edge.toFixed(1)),
  };
}

export function generatePredictionsForGames(games: Game[]): Record<string, GamePrediction> {
  const preds: Record<string, GamePrediction> = {};
  games.forEach(g => {
    preds[g.id] = generatePrediction(g);
  });
  return preds;
}
