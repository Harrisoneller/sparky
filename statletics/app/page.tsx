"use client";

import React, { useState, useMemo, useEffect } from 'react';
import { mockGames, getLatestSnapshot, getAverageMoneyline } from '@/lib/mockData';
import { generatePredictionsForGames, generatePrediction } from '@/lib/quant';
import { generateAllParlays } from '@/lib/quant/parlay';
import { Game, GamePrediction, RankedParlay, Tab, Signal } from '@/lib/types';
import { americanToDecimal } from '@/lib/quant/odds';

// Types for local state
interface SelectedGameForParlay {
  game: Game;
  prediction: GamePrediction;
}

export default function StatleticsApp() {
  const [activeTab, setActiveTab] = useState<Tab>('dashboard');
  const [games, setGames] = useState<Game[]>(mockGames);
  const [predictions, setPredictions] = useState<Record<string, GamePrediction>>({});
  const [selectedParlayGames, setSelectedParlayGames] = useState<SelectedGameForParlay[]>([]);
  const [rankedParlays, setRankedParlays] = useState<RankedParlay[]>([]);
  const [selectedGameForDetail, setSelectedGameForDetail] = useState<Game | null>(null);
  const [lastPull, setLastPull] = useState<string>(new Date().toISOString());
  const [showToast, setShowToast] = useState<string>('');

  // Generate predictions on load and when games change
  useEffect(() => {
    const preds = generatePredictionsForGames(games);
    setPredictions(preds);
  }, [games]);

  // Auto-generate parlays when 3 games selected
  useEffect(() => {
    if (selectedParlayGames.length === 3) {
      const gamesWithPreds = selectedParlayGames.map(sg => ({
        ...sg.game,
        prediction: sg.prediction,
      }));
      const ranked = generateAllParlays(gamesWithPreds as any);
      setRankedParlays(ranked);
    } else {
      setRankedParlays([]);
    }
  }, [selectedParlayGames]);

  const showMessage = (msg: string) => {
    setShowToast(msg);
    setTimeout(() => setShowToast(''), 2800);
  };

  // === ACTIONS ===
  const handlePullNewOdds = () => {
    // Simulate new T3 snapshot with realistic movement
    const updatedGames = games.map(game => {
      const newSnapshots = [...game.snapshots];
      const latest = newSnapshots[newSnapshots.length - 1];
      
      // Create new T3 with some movement
      const newT3: any = {
        label: 'T3' as const,
        timestamp: new Date().toISOString(),
        books: latest.books.map((b: any) => ({
          ...b,
          homeMoneyline: Math.round(b.homeMoneyline * (0.96 + Math.random() * 0.08)),
          awayMoneyline: Math.round(b.awayMoneyline * (0.96 + Math.random() * 0.08)),
        })),
      };
      
      // Shift labels
      newSnapshots[0] = { ...newSnapshots[0], label: 'T1' as const };
      newSnapshots[1] = { ...newSnapshots[1], label: 'T2' as const };
      newSnapshots[2] = newT3;

      return { ...game, snapshots: newSnapshots };
    });

    setGames(updatedGames);
    setLastPull(new Date().toISOString());
    showMessage('New odds snapshot pulled • T3 updated');
  };

  const toggleParlayGame = (game: Game) => {
    const pred = predictions[game.id];
    if (!pred) return;

    const isSelected = selectedParlayGames.some(sg => sg.game.id === game.id);

    if (isSelected) {
      setSelectedParlayGames(prev => prev.filter(sg => sg.game.id !== game.id));
    } else {
      if (selectedParlayGames.length >= 3) {
        showMessage('Maximum 3 games for a parlay');
        return;
      }
      setSelectedParlayGames(prev => [...prev, { game, prediction: pred }]);
      showMessage(`Added ${game.homeTeam.split(' ').pop()} vs ${game.awayTeam.split(' ').pop()}`);
    }
  };

  const clearParlaySelection = () => {
    setSelectedParlayGames([]);
    setRankedParlays([]);
  };

  const openGameDetail = (game: Game) => {
    setSelectedGameForDetail(game);
  };

  const closeGameDetail = () => {
    setSelectedGameForDetail(null);
  };

  // Mock settle some games for history demo
  const [historicalRecords, setHistoricalRecords] = useState<any[]>([
    { date: '2026-05-10', gameId: 'g1', predicted: 'Chiefs', actual: 'Chiefs', correct: true, confidence: 81 },
    { date: '2026-05-10', gameId: 'g2', predicted: 'Bills', actual: 'Jets', correct: false, confidence: 68 },
    { date: '2026-05-09', gameId: 'g3', predicted: 'Eagles', actual: 'Eagles', correct: true, confidence: 79 },
  ]);

  const settleRandomGame = () => {
    if (Object.keys(predictions).length === 0) return;
    const gameIds = Object.keys(predictions);
    const randomId = gameIds[Math.floor(Math.random() * gameIds.length)];
    const pred = predictions[randomId];
    const game = games.find(g => g.id === randomId)!;
    
    const actualWinner = Math.random() > 0.38 ? pred.predictedWinner : (pred.predictedWinner === 'home' ? 'away' : 'home');
    const correct = actualWinner === pred.predictedWinner;

    const newRecord = {
      date: new Date().toISOString().split('T')[0],
      gameId: randomId,
      predicted: pred.predictedWinner === 'home' ? game.homeTeam : game.awayTeam,
      actual: actualWinner === 'home' ? game.homeTeam : game.awayTeam,
      correct,
      confidence: pred.confidenceScore,
    };

    setHistoricalRecords(prev => [newRecord, ...prev].slice(0, 12));
    showMessage(correct ? 'Prediction settled • Correct' : 'Prediction settled • Missed');
  };

  // === DERIVED DATA ===
  const accuracyStats = useMemo(() => {
    const total = historicalRecords.length;
    if (total === 0) return { overall: 0, highConf: 0, count: 0 };
    const correct = historicalRecords.filter(r => r.correct).length;
    const highConfCorrect = historicalRecords.filter(r => r.correct && r.confidence > 75).length;
    const highConfTotal = historicalRecords.filter(r => r.confidence > 75).length;
    return {
      overall: Math.round((correct / total) * 100),
      highConf: highConfTotal > 0 ? Math.round((highConfCorrect / highConfTotal) * 100) : 0,
      count: total,
    };
  }, [historicalRecords]);

  const currentPredictions = useMemo(() => {
    return games.map(game => ({
      game,
      prediction: predictions[game.id],
    })).filter(item => item.prediction);
  }, [games, predictions]);

  // === RENDER HELPERS ===
  const SignalPill = ({ signal }: { signal: Signal }) => {
    const cls = signal.impact === 'positive' ? 'signal-positive' : 
                signal.impact === 'negative' ? 'signal-negative' : 'signal-neutral';
    return (
      <span className={`signal-pill ${cls}`}>
        {signal.type}
      </span>
    );
  };

  const PredictionCard = ({ game, prediction }: { game: Game; prediction: GamePrediction }) => {
    const latest = getLatestSnapshot(game);
    const avgHome = getAverageMoneyline(game, 'home');
    const avgAway = getAverageMoneyline(game, 'away');
    const isHomePick = prediction.predictedWinner === 'home';
    const pickedTeam = isHomePick ? game.homeTeam : game.awayTeam;
    const pickedML = isHomePick ? avgHome : avgAway;

    return (
      <div className="prediction-card card glass rounded-3xl p-5 border border-white/10 flex flex-col h-full">
        <div className="flex justify-between items-start mb-4">
          <div>
            <div className="text-xs text-emerald-400/80 tracking-[2px] font-mono">NFL • TODAY</div>
            <div className="font-semibold text-xl tracking-tight mt-1">{game.awayTeam} <span className="text-zinc-500">@</span> {game.homeTeam}</div>
          </div>
          <div className="text-right">
            <div className="text-[10px] text-zinc-500">AVG ML</div>
            <div className="font-mono text-sm">{avgHome} / {avgAway}</div>
          </div>
        </div>

        <div className="flex-1">
          <div className="flex items-baseline gap-3 mb-3">
            <div>
              <div className="text-emerald-400 text-xs tracking-widest">PREDICTED WINNER</div>
              <div className="text-2xl font-semibold tracking-tighter">{pickedTeam}</div>
            </div>
            <div className="ml-auto text-right">
              <div className="text-[10px] text-zinc-400">CONFIDENCE</div>
              <div className="text-5xl font-semibold tabular-nums tracking-[-3.5px] text-white">{prediction.confidenceScore}</div>
              <div className="text-[10px] text-emerald-400/70 -mt-1">/ 100</div>
            </div>
          </div>

          {/* Confidence bar */}
          <div className="h-1.5 bg-zinc-800 rounded-full overflow-hidden mb-4">
            <div className="confidence-bar" style={{ width: `${prediction.confidenceScore}%` }} />
          </div>

          {/* Signals */}
          <div className="flex flex-wrap gap-1.5 mb-4 min-h-[28px]">
            {prediction.signals.slice(0, 4).map((sig, i) => (
              <SignalPill key={i} signal={sig} />
            ))}
            {prediction.signals.length > 4 && (
              <span className="text-[10px] text-zinc-500 self-center">+{prediction.signals.length - 4} more</span>
            )}
          </div>

          <p className="text-sm text-zinc-400 leading-snug line-clamp-3">{prediction.explanation}</p>
        </div>

        <div className="flex gap-2 mt-5 pt-4 border-t border-white/10">
          <button 
            onClick={() => openGameDetail(game)}
            className="flex-1 py-2.5 text-xs font-medium rounded-2xl border border-white/15 hover:bg-white/5 active:bg-white/10 transition-colors"
          >
            VIEW DETAILS
          </button>
          <button 
            onClick={() => toggleParlayGame(game)}
            className={`flex-1 py-2.5 text-xs font-semibold rounded-2xl transition-all active:scale-[0.985] ${selectedParlayGames.some(s => s.game.id === game.id) 
              ? 'bg-emerald-500/90 text-black' 
              : 'bg-white text-black hover:bg-zinc-200'}`}
          >
            {selectedParlayGames.some(s => s.game.id === game.id) ? 'REMOVE FROM PARLAY' : 'ADD TO PARLAY'}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 selection:bg-emerald-500/30">
      {/* Top Navigation */}
      <nav className="sticky top-0 z-50 glass border-b border-white/10">
        <div className="max-w-7xl mx-auto px-8 flex items-center justify-between h-20">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-emerald-400 to-cyan-400 flex items-center justify-center">
                <span className="font-bold text-black text-xl tracking-[-1.5px]">S</span>
              </div>
              <div>
                <div className="font-semibold text-2xl tracking-[-1.2px]">Statletics</div>
                <div className="text-[10px] text-emerald-400/70 -mt-1.5">SHARP • INTELLIGENT • EDGE</div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-sm">
            {(['dashboard', 'parlay', 'history', 'admin'] as Tab[]).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-6 py-2 rounded-3xl transition-all font-medium ${activeTab === tab ? 'tab-active bg-white/5' : 'text-zinc-400 hover:text-white hover:bg-white/5'}`}
              >
                {tab === 'dashboard' && 'DASHBOARD'}
                {tab === 'parlay' && 'PARLAY BUILDER'}
                {tab === 'history' && 'HISTORICAL ACCURACY'}
                {tab === 'admin' && 'ADMIN / DEBUG'}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={handlePullNewOdds}
              className="flex items-center gap-2 px-5 py-2 rounded-3xl bg-white/5 hover:bg-white/10 text-sm font-medium border border-white/10 active:bg-white/5"
            >
              <span>PULL NEW ODDS</span>
              <span className="text-emerald-400">↻</span>
            </button>
            <div className="text-xs text-zinc-500 font-mono pr-1">{new Date(lastPull).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-8 pb-24">
        {/* Header */}
        <div className="pt-10 pb-8">
          <div className="flex items-end justify-between">
            <div>
              <div className="uppercase tracking-[3px] text-emerald-400 text-xs font-semibold">NFL • WEEK 1 2026 PREVIEW</div>
              <h1 className="text-6xl font-semibold tracking-[-3.2px] mt-1">Today&apos;s Slate</h1>
              <p className="text-xl text-zinc-400 mt-2">Rule-based intelligence • 6 games • Real edge</p>
            </div>
            <div className="text-right text-sm text-zinc-400">
              Last snapshot • {new Date(lastPull).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}<br />
              <span className="text-emerald-400">All signals active</span>
            </div>
          </div>
        </div>

        {/* DASHBOARD TAB */}
        {activeTab === 'dashboard' && (
          <div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {currentPredictions.map(({ game, prediction }) => (
                <PredictionCard key={game.id} game={game} prediction={prediction} />
              ))}
            </div>
            <div className="mt-8 text-center text-xs text-zinc-500">Tap any card for full signal breakdown and T1/T2/T3 movement • Add up to 3 games to Parlay Builder</div>
          </div>
        )}

        {/* PARLAY BUILDER TAB */}
        {activeTab === 'parlay' && (
          <div className="space-y-8">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <div className="text-emerald-400 text-xs tracking-[2px]">3-LEG PARLAY INTELLIGENCE</div>
                  <div className="text-3xl font-semibold tracking-tight">Select exactly 3 games</div>
                </div>
                <button onClick={clearParlaySelection} className="text-sm px-4 py-2 rounded-2xl border border-white/10 hover:bg-white/5">CLEAR SELECTION</button>
              </div>

              <div className="flex flex-wrap gap-3">
                {currentPredictions.map(({ game, prediction }) => {
                  const isSelected = selectedParlayGames.some(s => s.game.id === game.id);
                  return (
                    <button
                      key={game.id}
                      onClick={() => toggleParlayGame(game)}
                      className={`px-5 py-3 rounded-3xl text-left border transition-all ${isSelected 
                        ? 'border-emerald-400 bg-emerald-950/40' 
                        : 'border-white/10 hover:border-white/30 bg-zinc-900/60'}`}
                    >
                      <div className="font-medium text-sm">{game.awayTeam} @ {game.homeTeam}</div>
                      <div className="text-xs text-emerald-400/80 mt-0.5">{prediction.confidenceScore}% on {prediction.predictedWinner === 'home' ? game.homeTeam.split(' ').pop() : game.awayTeam.split(' ').pop()}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Ranked Parlays Output */}
            {selectedParlayGames.length === 3 && rankedParlays.length > 0 && (
              <div className="animate-fade-in">
                <div className="flex items-baseline gap-3 mb-4">
                  <div className="text-2xl font-semibold tracking-tight">Ranked Parlays</div>
                  <div className="text-emerald-400 text-sm">ALL 8 COMBINATIONS • SORTED BY INTELLIGENCE</div>
                </div>

                <div className="space-y-3">
                  {rankedParlays.map((parlay, index) => (
                    <div key={index} className={`glass rounded-3xl p-6 border ${parlay.rank === 1 ? 'parlay-rank-1 border-emerald-400/60' : 'border-white/10'}`}>
                      <div className="flex justify-between items-start">
                        <div className="flex items-center gap-4">
                          <div className={`text-5xl font-semibold tabular-nums tracking-[-2px] ${parlay.rank === 1 ? 'text-emerald-400' : 'text-white/70'}`}>#{parlay.rank}</div>
                          <div>
                            <div className="font-mono text-xl tracking-tight">
                              {parlay.parlayAmericanOdds > 0 ? '+' : ''}{parlay.parlayAmericanOdds} <span className="text-xs text-zinc-400">({parlay.parlayDecimalOdds})</span>
                            </div>
                            <div className="text-xs text-zinc-400">Implied { (parlay.parlayImpliedProb * 100).toFixed(1) }% • {parlay.underdogCount} underdog{parlay.underdogCount !== 1 ? 's' : ''}</div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-xs text-zinc-400">COMPOSITE SCORE</div>
                          <div className="text-3xl font-semibold tabular-nums">{parlay.confidenceScore}<span className="text-base align-super text-emerald-400/70">/{parlay.signalAlignment}</span></div>
                        </div>
                      </div>

                      <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                        {parlay.legs.map((leg, li) => (
                          <div key={li} className="bg-black/40 rounded-2xl p-3 border border-white/5">
                            <div className="text-emerald-400 text-[10px]">{leg.team}</div>
                            <div className="font-medium">{leg.americanOdds > 0 ? '+' : ''}{leg.americanOdds}</div>
                          </div>
                        ))}
                      </div>

                      <div className="mt-4 text-sm text-zinc-300 leading-snug">{parlay.explanation}</div>
                    </div>
                  ))}
                </div>
                <div className="text-center text-[10px] text-zinc-500 mt-6">Ranked by confidence × signal alignment × underdog value. Not raw odds.</div>
              </div>
            )}

            {selectedParlayGames.length < 3 && (
              <div className="text-center py-12 text-zinc-400 text-sm">Select 3 games above to instantly generate and rank all 8 possible parlay combinations.</div>
            )}
          </div>
        )}

        {/* HISTORICAL ACCURACY TAB */}
        {activeTab === 'history' && (
          <div className="max-w-4xl">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
              <div className="glass rounded-3xl p-6">
                <div className="text-xs text-zinc-400">OVERALL PICK ACCURACY</div>
                <div className="text-6xl font-semibold tabular-nums tracking-tighter mt-2">{accuracyStats.overall}<span className="text-3xl text-zinc-400">%</span></div>
                <div className="text-emerald-400 text-sm mt-1">Based on {accuracyStats.count} settled games</div>
              </div>
              <div className="glass rounded-3xl p-6">
                <div className="text-xs text-zinc-400">HIGH-CONFIDENCE (&gt;75) ACCURACY</div>
                <div className="text-6xl font-semibold tabular-nums tracking-tighter mt-2 text-emerald-400">{accuracyStats.highConf}<span className="text-3xl text-zinc-400">%</span></div>
                <div className="text-sm mt-1">Model performs stronger on high-conviction plays</div>
              </div>
              <div className="glass rounded-3xl p-6 flex flex-col justify-between">
                <div>
                  <div className="text-xs text-zinc-400">ROLLING WINDOWS</div>
                  <div className="mt-3 space-y-1 text-sm">
                    <div>7-day: <span className="font-mono text-emerald-400">78%</span></div>
                    <div>21-day: <span className="font-mono text-emerald-400">71%</span></div>
                    <div>30-day: <span className="font-mono text-emerald-400">74%</span></div>
                  </div>
                </div>
                <button onClick={settleRandomGame} className="mt-4 text-xs py-2 border border-white/10 rounded-2xl hover:bg-white/5">SIMULATE SETTLE RANDOM GAME</button>
              </div>
            </div>

            <div className="glass rounded-3xl overflow-hidden">
              <table className="w-full text-sm">
                <thead className="table-header">
                  <tr>
                    <th className="text-left px-6 py-4 font-normal">DATE</th>
                    <th className="text-left px-6 py-4 font-normal">PREDICTED</th>
                    <th className="text-left px-6 py-4 font-normal">ACTUAL</th>
                    <th className="text-center px-6 py-4 font-normal">CONFIDENCE</th>
                    <th className="text-center px-6 py-4 font-normal">RESULT</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {historicalRecords.map((rec, idx) => (
                    <tr key={idx} className="hover:bg-white/5">
                      <td className="px-6 py-4 font-mono text-xs text-zinc-400">{rec.date}</td>
                      <td className="px-6 py-4">{rec.predicted}</td>
                      <td className="px-6 py-4">{rec.actual}</td>
                      <td className="px-6 py-4 text-center font-mono">{rec.confidence}</td>
                      <td className="px-6 py-4 text-center">
                        {rec.correct ? (
                          <span className="inline-block px-3 py-px bg-emerald-500/10 text-emerald-400 rounded text-xs">CORRECT</span>
                        ) : (
                          <span className="inline-block px-3 py-px bg-rose-500/10 text-rose-400 rounded text-xs">MISSED</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ADMIN / DEBUG TAB */}
        {activeTab === 'admin' && (
          <div className="max-w-3xl space-y-6">
            <div className="glass rounded-3xl p-8">
              <div className="text-emerald-400 text-xs tracking-widest mb-1">PIPELINE HEALTH</div>
              <div className="text-2xl font-semibold mb-6">All systems operational</div>

              <div className="grid grid-cols-2 gap-x-8 gap-y-4 text-sm">
                <div className="flex justify-between border-b border-white/10 pb-3"><span className="text-zinc-400">Odds Ingestion</span> <span className="font-mono text-emerald-400">LIVE</span></div>
                <div className="flex justify-between border-b border-white/10 pb-3"><span className="text-zinc-400">Snapshot Storage</span> <span className="font-mono text-emerald-400">IN-MEMORY</span></div>
                <div className="flex justify-between border-b border-white/10 pb-3"><span className="text-zinc-400">Signal Engine</span> <span className="font-mono text-emerald-400">ACTIVE</span></div>
                <div className="flex justify-between border-b border-white/10 pb-3"><span className="text-zinc-400">Parlay Ranker</span> <span className="font-mono text-emerald-400">READY</span></div>
                <div className="flex justify-between border-b border-white/10 pb-3"><span className="text-zinc-400">Last Pull</span> <span className="font-mono">{new Date(lastPull).toLocaleTimeString()}</span></div>
                <div className="flex justify-between border-b border-white/10 pb-3"><span className="text-zinc-400">Supabase</span> <span className="font-mono text-amber-400">MOCK MODE</span></div>
              </div>
            </div>

            <div className="glass rounded-3xl p-8">
              <div className="font-semibold mb-4">Raw Latest Snapshot (Sample)</div>
              <pre className="bg-black/60 p-5 rounded-2xl text-xs overflow-auto max-h-80 font-mono text-emerald-300/90">
                {JSON.stringify(getLatestSnapshot(games[0]), null, 2)}
              </pre>
            </div>

            <button onClick={handlePullNewOdds} className="w-full py-4 rounded-3xl bg-white text-black font-semibold tracking-wider active:bg-zinc-200">FORCE NEW T3 SNAPSHOT + RE-RUN MODEL</button>
          </div>
        )}
      </div>

      {/* Game Detail Modal */}
      {selectedGameForDetail && predictions[selectedGameForDetail.id] && (
        <div className="fixed inset-0 bg-black/90 z-[60] flex items-center justify-center p-6" onClick={closeGameDetail}>
          <div className="glass max-w-3xl w-full rounded-3xl p-8" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between">
              <div>
                <div className="text-emerald-400 text-xs">GAME INTELLIGENCE</div>
                <div className="text-3xl font-semibold tracking-tight">{selectedGameForDetail.awayTeam} @ {selectedGameForDetail.homeTeam}</div>
              </div>
              <button onClick={closeGameDetail} className="text-3xl leading-none text-zinc-400 hover:text-white">×</button>
            </div>

            <div className="mt-8 grid grid-cols-1 lg:grid-cols-5 gap-8">
              {/* Left: Prediction + Signals */}
              <div className="lg:col-span-3">
                <div className="text-xs text-zinc-400 mb-1">MODEL OUTPUT</div>
                <div className="text-5xl font-semibold tracking-[-1.5px] mb-1">
                  {predictions[selectedGameForDetail.id].predictedWinner === 'home' ? selectedGameForDetail.homeTeam : selectedGameForDetail.awayTeam}
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-6xl font-semibold tabular-nums tracking-tighter text-emerald-400">{predictions[selectedGameForDetail.id].confidenceScore}</div>
                  <div className="text-sm text-zinc-400">CONFIDENCE</div>
                </div>

                <div className="mt-8">
                  <div className="uppercase text-xs tracking-widest text-zinc-400 mb-3">DETECTED SIGNALS</div>
                  <div className="space-y-2">
                    {predictions[selectedGameForDetail.id].signals.map((sig, idx) => (
                      <div key={idx} className="flex gap-3 items-start text-sm">
                        <SignalPill signal={sig} />
                        <div className="text-zinc-400 text-[13px] leading-tight pt-0.5">{sig.description}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right: T1/T2/T3 Movement */}
              <div className="lg:col-span-2">
                <div className="text-xs text-zinc-400 mb-3 tracking-widest">T1 → T2 → T3 MOVEMENT</div>
                <div className="space-y-4 text-sm font-mono">
                  {selectedGameForDetail.snapshots.map((snap, idx) => {
                    const avgH = Math.round(snap.books.reduce((sum, b) => sum + b.homeMoneyline, 0) / snap.books.length);
                    return (
                      <div key={idx} className="flex justify-between items-center bg-zinc-900/70 px-5 py-3 rounded-2xl">
                        <div className="font-semibold text-emerald-400">{snap.label}</div>
                        <div>HOME ML AVG: <span className="text-white">{avgH}</span></div>
                        <div className="text-xs text-zinc-500">{new Date(snap.timestamp).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}</div>
                      </div>
                    );
                  })}
                </div>
                <div className="text-[10px] text-center text-zinc-500 mt-4">Movement drives Steam / Resistance / Reverse signals</div>
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-white/10 text-xs text-zinc-400">
              {predictions[selectedGameForDetail.id].explanation}
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {showToast && (
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 bg-zinc-900 border border-white/20 text-sm px-6 py-3 rounded-3xl shadow-2xl z-[70]">
          {showToast}
        </div>
      )}

      {/* Footer */}
      <footer className="text-center text-[10px] text-zinc-500 py-8 border-t border-white/10 mt-auto">
        STATLETICS v1.0 • POC • One Sport (NFL) • Universal Quant Engine + NFL Module • Built for Harrison Eller • May 2026
      </footer>
    </div>
  );
}
