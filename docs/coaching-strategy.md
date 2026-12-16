# Coaching strategy

How the app decides what a player should work on. This is the brief for the weakness
profile (phase 5) and the study plan (phase 6).

## Where this comes from

- **Read in full:** Chess.com's coach-written study guides for each rating band
  (0–600, 600–1000, 1000–1400, 1400–1800, 1800+) and FM Nate Solon's 1-1-1 plan.
- **Search summaries only:** Chess.com and Lichess forum threads and blogs where players
  describe what moved their rating.
- **Not read:** Reddit. It could not be accessed while researching this, so nothing
  here is quoted from r/chess or r/chessbeginners. The named resources below are the
  ones those communities are widely known to recommend; confirm links before the app
  points users at them.

## What the sources agree on

1. **Below about 1500, games are decided by blunders and missed tactics**, not openings.
   Every guide puts tactics first and tells players not to memorise opening lines.
2. **Puzzles daily, solved for accuracy, not speed.** Slow solving carries over into games.
3. **Play longer games and review every one.** Rapid (15+10 or slower) is the recurring
   advice; bullet is repeatedly called "not training".
4. **Study in proportion to where you lose.** Players who kept a "why I'm losing" log and
   re-planned monthly from it report the clearest gains. This is the step the app automates.
5. **Endgames pay off earlier than people expect**, particularly king-and-pawn and rook endings.
6. **One resource per area at a time.** Collecting courses is a common way to stall.

## The loop

1. **Measure** – analyse every imported game with the engine.
2. **Diagnose** – turn that into the signals below and rank them by rating points lost.
3. **Prescribe** – split weekly training time in proportion to those losses, using the
   band's default split as the starting point.
4. **Drill** – puzzles built from the player's own mistakes, spaced-repetition opening
   lines, endgame positions against the engine.
5. **Re-measure** – re-rank every two weeks or 30 games; show what improved.

## Signals the coach reads from games

| Signal | How it is detected | Points to |
|---|---|---|
| Hung pieces | A move after which a piece can be taken for free | Blunder check habit |
| Missed free material | Opponent left a piece hanging and it wasn't taken | Board vision |
| Missed tactics, by motif | Engine's best move wins material or mates; classify fork, pin, skewer, discovery, back rank | Themed puzzles |
| Opening damage | Evaluation by move 10–12, grouped by opening and colour | Repertoire fixes |
| Leaving known lines early | First move that departs from the player's own usual line or main theory | Opening drills |
| Accuracy by phase | Average loss per move in opening, middlegame, endgame | Where to spend time |
| Failed conversions | Winning positions (about +3) not won | Technique, endgames |
| Endgame type losses | Results by ending: pawn, rook, minor piece | Specific endgame study |
| Time trouble | Clock data in the game record: blunders with little time left, or instant moves in critical positions | Time management |
| Tilt | Results in games played straight after a loss | Session limits |

## By level

Each band lists what decides games, a default weekly split, what to skip, and what the
coach watches most closely. Time splits assume about 5 hours a week; scale to fit.

### Under 600 – stop giving pieces away

- **Decides games:** pieces left hanging, missed one-move captures, not knowing basic mates.
- **Weekly split:** 50% playing slow games, 30% one-move puzzles (hanging pieces, mate in 1),
  20% basic checkmates (queen, two rooks, rook).
- **Openings:** principles only: centre, develop, castle. No lines.
- **Skip:** opening memorisation, bullet, worrying about the rating number.
- **Coach watches:** hung pieces per game and missed free material. The single goal is
  getting both under one per game.
- **Free material:** Lichess Learn and Practice; Chessbrah's "Building Habits" series
  (early episodes); puzzles filtered to "hanging piece" and "mate in 1".

### 600–1000 – see the basic tactics

- **Decides games:** forks, pins, skewers and discovered attacks; mates in one or two;
  failing to convert an extra piece.
- **Weekly split:** 45% tactics puzzles, 30% playing (one longer game day), 15% king-and-pawn
  endgames, 10% basic strategy.
- **Openings:** one system for White, one reply each to e4 and d4, about five moves deep,
  understood rather than memorised.
- **Skip:** bullet; opening review beyond fixing what just went wrong.
- **Coach watches:** missed tactics by motif, failed conversions.
- **Free material:** Lichess puzzle themes; John Bartholomew's "Chess Fundamentals";
  Building Habits (mid episodes).

### 1000–1400 – build a thinking routine

- **Decides games:** two- and three-move tactics, missed opponent threats, no plan after
  the opening, basic endgame technique.
- **Weekly split:** 35% tactics, 30% playing rapid and reviewing every game, 15% endgames
  (active king, passed pawns), 10% positional ideas (outposts, open files, weak squares),
  10% openings.
- **Openings:** a small repertoire of open, classical lines, drilled with spaced repetition
  to about move 8. Fix the lines the coach flags, nothing more.
- **Skip:** memorising variations; closed and offbeat defences until about 1500.
- **Coach watches:** opening damage by line, missed opponent threats, accuracy by phase.
- **Free material:** Daniel Naroditsky's speedrun series; Lichess studies; free
  "Short & Sweet" opening courses on Chessable; Listudy for opening repetition.

### 1400–1800 – calculate and convert

- **Decides games:** calculation depth, strategic misjudgements, rook endings, time trouble.
- **Weekly split (about 8 hours):** 25% one slow game with deep review, 20% calculation and
  harder puzzles, 15% strategy, 15% endgames (rook endings first), 15% openings by plan,
  10% blitz to test openings.
- **Openings:** a full repertoire learned by typical plans and pawn structures.
- **Skip:** more than one book or course per area at once; unlimited blitz.
- **Coach watches:** failed conversions, endgame type losses, time trouble, where the
  player leaves their own repertoire.
- **Commonly recommended (paid):** Silman's Complete Endgame Course; the Woodpecker Method
  for tactics; Simple Chess or How to Reassess Your Chess for strategy.

### 1800 and above – targeted repair

- **Decides games:** opening preparation fitted to style, pawn-structure understanding,
  prophylaxis, technical endgames, hard calculation.
- **Weekly split:** driven almost entirely by the diagnosis rather than a default. Roughly
  30% serious games and analysis, 25% calculation (15–20 minutes per hard position),
  20% middlegame themes, 15% endgames, 10% openings.
- **Skip:** timed puzzle modes as training; bullet.
- **Coach watches:** everything above at finer grain: specific structures, specific
  opening lines, specific endgame types.
- **Commonly recommended (paid):** 100 Endgames You Must Know; Dvoretsky's Endgame Manual;
  the Yusupov series.

## Minimum plan

For players with little time, the fallback is Solon's 1-1-1: one puzzle a day, one
serious slow game a week (reviewed), one new concept a month. The coach picks the
concept from the top-ranked signal.

## Sources

- https://www.chess.com/article/study-plan-directory
- https://www.chess.com/article/view/coach-danes-beginner-improvement-guide
- https://www.chess.com/article/view/nm-robert-ramirezs-beginner-study-guide-600-1000-elo
- https://www.chess.com/article/view/wgm-dina-belenkayas-beginner-intermediate-study-guide-1000-1400-elo
- https://www.chess.com/article/view/cm-can-kabadayis-intermediate-advanced-study-guide-1400-1800-elo
- https://www.chess.com/article/view/gm-arturs-neiksans-advanced-study-guide-1800-elo
- https://www.chess.com/article/view/chess-1-1-1-study-plan
- https://www.chess.com/blog/KingsideCastleNotation/how-i-got-2000-a-guide-for-you
- https://www.chess.com/blog/Hub1255/how-to-go-from-1000-to-2000-elo-in-chess
- https://www.chess.com/blog/YassinePlays/guide-to-1500-elo
- https://lichess.org/forum/general-chess-discussion/how-did-you-improve-beyond-1500
