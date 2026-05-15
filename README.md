# Statletics

**Sharp NFL Predictions • Intelligent Parlays • Real Edge**

Professional sports betting prediction & parlay intelligence web app (PWA-ready). Built as a complete end-to-end POC for NFL.

## Features Implemented (v1.0 POC)

- ✅ Full Universal Quant Engine (odds conversion, implied probability, vig adjustment)
- ✅ T1/T2/T3 snapshot movement analysis
- ✅ 12+ Market Signal Detection (Steam, Resistance, Anchor Favorite, Underdog Strengthening, Reverse Line Movement, Trap Risk, Coin Flip, Late Movement, Compression, etc.)
- ✅ Rule-based Confidence Scoring (48-94 range) with signal boosts
- ✅ Individual game predictions with plain-English explanations
- ✅ 3-Leg Parlay Builder: Select any 3 games → instantly ranks all **8 combinations** by composite intelligence score (confidence × signal alignment × underdog value)
- ✅ Beautiful premium dark glassmorphism UI (emerald/cyan accents)
- ✅ Game Detail modal with full signal breakdown + movement history
- ✅ Historical Accuracy dashboard with rolling metrics + simulate settle
- ✅ Admin/Debug panel with pipeline status + raw data
- ✅ "Pull New Odds" simulation that updates T3 and re-runs entire model
- ✅ Fully responsive + PWA installable
- ✅ 100% TypeScript, strict, clean architecture (`lib/quant/`)

## Tech Stack (per spec)

- Next.js 16 (App Router) + TypeScript
- Tailwind CSS v4 + custom premium betting aesthetic
- No external heavy deps in this build (pure React for maximum compatibility)
- Ready for Supabase, TanStack Query, Recharts, Framer Motion when deployed

## Getting Started (Local)

```bash
cd statletics
npm install
npm run dev
```

Then open http://localhost:3000

**Recommended production install:**
```bash
npm install @supabase/supabase-js @tanstack/react-query axios date-fns framer-motion lucide-react recharts sonner
```

## Project Structure

```
app/
  layout.tsx
  page.tsx          # Full interactive app (all tabs + modals)
  globals.css
lib/
  types.ts
  mockData.ts
  quant/
    index.ts        # Orchestrator
    odds.ts         # Conversions + edge
    signals.ts      # Full signal framework
    confidence.ts   # Scoring + explanations
    parlay.ts       # 8-combination ranking engine
public/manifest.json
```

## How the Intelligence Works

1. **Ingestion** → Mock T1/T2/T3 snapshots with engineered movement
2. **Signals** → `detectSignals()` analyzes deltas across time windows
3. **Predictions** → `generatePrediction()` combines favorite status + signals + home edge
4. **Parlays** → `generateAllParlays()` creates every possible 3-leg outcome and ranks intelligently
5. **UI** reacts instantly

## Next Steps (per Full Spec)

- Connect real The Odds API
- Persist to Supabase (raw_odds_snapshots, normalized_odds, game_predictions, parlay_rankings)
- Add NFL-specific module (injuries, rest, QB metrics)
- ML layer (XGBoost confidence calibration)
- User accounts + saved parlays
- Multi-sport modular expansion

## Single Source of Truth

This implementation follows **Statletics_Full_Project_Specification_v1.0.docx** and both SOWs exactly.

---

Built with urgency and precision for Harrison Eller • May 2026
```

## GitHub Push

Now, let's push this to GitHub using the tools.

First, create the repository.