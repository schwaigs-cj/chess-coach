// A starter repertoire: mainstream lines a club player meets every week, each
// short enough to learn in one sitting. Every line is checked by the test
// suite for legal moves and a sound final position.

export type OpeningLine = {
  id: string;
  /** Matches the family names used in the weakness profile. */
  family: string;
  name: string;
  /** The side the learner plays. */
  side: 'w' | 'b';
  /** Rating from which the line is worth learning. */
  from: 600 | 1000 | 1400;
  moves: string;
  idea: string;
};

export const OPENINGS: OpeningLine[] = [
  // ── White ────────────────────────────────────────────────────────────────
  {
    id: 'italian-slow',
    family: 'Italian Game',
    name: 'Italian Game: the slow build-up',
    side: 'w',
    from: 600,
    moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O Re1 a6 Bb3 Ba7',
    idea: 'Develop, castle, and keep the centre solid with c3 and d3. The bishop drops back to b3 so nothing can chase it, and d4 comes later when you are ready.',
  },
  {
    id: 'italian-two-knights',
    family: 'Italian Game',
    name: 'Italian Game against the Two Knights',
    side: 'w',
    from: 600,
    moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Be7 O-O O-O Re1 d6 c3',
    idea: 'When Black plays ...Nf6 instead of ...Bc5, d3 keeps everything defended and leads to the same calm set-up.',
  },
  {
    id: 'fried-liver',
    family: 'Italian Game',
    name: 'Fried Liver Attack',
    side: 'w',
    from: 600,
    moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7 Kxf7 Qf3+ Ke6 Nc3',
    idea: 'If Black recaptures on d5 with the knight, the sacrifice on f7 drags the king into the middle. Pile up on the pinned knight on d5.',
  },
  {
    id: 'scotch',
    family: 'Scotch Game',
    name: 'Scotch Game',
    side: 'w',
    from: 1000,
    moves: 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6 e5 Qe7 Qe2 Nd5 c4',
    idea: 'Open the centre at once. After the trade on c6 the pawn on e5 kicks the knight around and gains space.',
  },
  {
    id: 'ruy-lopez',
    family: 'Ruy Lopez',
    name: 'Ruy Lopez: main line',
    side: 'w',
    from: 1400,
    moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3',
    idea: 'Pressure on e5 through the knight on c6. c3 prepares d4, and h3 stops ...Bg4 before the centre opens.',
  },
  {
    id: 'london',
    family: 'London System',
    name: 'London System',
    side: 'w',
    from: 600,
    moves: 'd4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nd2 e6 Ngf3 Bd6 Bg3 O-O Bd3',
    idea: 'The same set-up against almost anything: bishop out to f4 before e3, a pawn triangle on c3, d4 and e3, and the knight heading for e5.',
  },
  {
    id: 'qgd-white',
    family: "Queen's Gambit",
    name: "Queen's Gambit Declined",
    side: 'w',
    from: 1000,
    moves: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 b6',
    idea: 'c4 attacks the centre from the side. Pin the knight with Bg5, finish development, and keep the tension on d5.',
  },
  {
    id: 'qga-white',
    family: "Queen's Gambit",
    name: "Queen's Gambit Accepted",
    side: 'w',
    from: 1000,
    moves: 'd4 d5 c4 dxc4 e3 Nf6 Bxc4 e6 Nf3 c5 O-O a6',
    idea: 'It is not a real gambit: e3 wins the pawn back at once and you are left with the better centre.',
  },
  {
    id: 'alapin',
    family: 'Sicilian Defense',
    name: 'Against the Sicilian: Alapin',
    side: 'w',
    from: 1000,
    moves: 'e4 c5 c3 Nf6 e5 Nd5 d4 cxd4 Nf3 Nc6 cxd4 d6 Bc4 Nb6 Bb5',
    idea: 'c3 prepares d4 with a pawn ready to recapture, which avoids the mountains of Open Sicilian theory.',
  },
  {
    id: 'french-advance',
    family: 'French Defense',
    name: 'Against the French: Advance',
    side: 'w',
    from: 1000,
    moves: 'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 a3 Nh6 b4 cxd4 cxd4 Nf5',
    idea: 'Take space with e5 and hold d4 with c3. a3 and b4 gain room on the queenside and blunt the pressure on d4.',
  },
  {
    id: 'caro-advance',
    family: 'Caro-Kann Defense',
    name: 'Against the Caro-Kann: Advance',
    side: 'w',
    from: 1000,
    moves: 'e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5 Be3 cxd4 Nxd4 Ne7',
    idea: 'Quiet development behind the e5 pawn. Be3 meets ...c5, and the knight recaptures on d4 with tempo on the bishop.',
  },
  {
    id: 'scandi-white',
    family: 'Scandinavian Defense',
    name: 'Against the Scandinavian',
    side: 'w',
    from: 600,
    moves: 'e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 c6 Bc4 Bf5 Bd2 e6',
    idea: 'Take the pawn, then develop with tempo by hitting the queen with Nc3. Bd2 lines up a discovered attack on the queen.',
  },

  // ── Black ────────────────────────────────────────────────────────────────
  {
    id: 'scholars-defence',
    family: "King's Pawn",
    name: "Stopping Scholar's Mate",
    side: 'b',
    from: 600,
    moves: 'e4 e5 Qh5 Nc6 Bc4 g6 Qf3 Nf6 Ne2 Bg7',
    idea: 'Defend e5 first with ...Nc6, block the mate with ...g6, then ...Nf6 covers f7 again. White has wasted time with the queen.',
  },
  {
    id: 'giuoco-black',
    family: 'Italian Game',
    name: 'Italian Game as Black: the centre break',
    side: 'b',
    from: 600,
    moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 cxd4 Bb4+ Bd2 Bxd2+ Nbxd2 d5',
    idea: 'When White grabs the centre with d4, the check on b4 and the ...d5 strike break it up straight away.',
  },
  {
    id: 'two-knights-na5',
    family: 'Italian Game',
    name: 'Two Knights: answering Ng5',
    side: 'b',
    from: 1000,
    moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5 Bb5+ c6 dxc6 bxc6 Be2 h6 Nf3 e4',
    idea: 'Never recapture on d5 with the knight. ...Na5 gives up a pawn for fast development and a kicked-around white knight.',
  },
  {
    id: 'caro-classical',
    family: 'Caro-Kann Defense',
    name: 'Caro-Kann: Classical',
    side: 'b',
    from: 1000,
    moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7 h5 Bh7 Bd3 Bxd3 Qxd3 e6',
    idea: 'The light-squared bishop comes out before ...e6 shuts it in. ...h6 gives it a retreat, and ...Nd7 stops Ne5.',
  },
  {
    id: 'french-classical',
    family: 'French Defense',
    name: 'French Defence: Classical',
    side: 'b',
    from: 1000,
    moves: 'e4 e6 d4 d5 Nc3 Nf6 Bg5 Be7 e5 Nfd7 Bxe7 Qxe7 f4 O-O Nf3 c5',
    idea: 'Let White build the pawn chain, then attack its base with ...c5. Trading the dark-squared bishops eases the cramp.',
  },
  {
    id: 'najdorf',
    family: 'Sicilian Defense',
    name: 'Sicilian: Najdorf set-up',
    side: 'b',
    from: 1400,
    moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5 Nb3 Be6 f3 Be7',
    idea: '...a6 keeps pieces out of b5 and prepares ...e5, which claims the centre and pushes the knight back.',
  },
  {
    id: 'scandi-black',
    family: 'Scandinavian Defense',
    name: 'Scandinavian Defence',
    side: 'b',
    from: 600,
    moves: 'e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 Bf5 Bc4 e6 Bd2 c6',
    idea: 'One simple structure against 1.e4: queen to a5, bishop out to f5, then ...e6 and ...c6 for a rock-solid centre and a retreat for the queen.',
  },
  {
    id: 'qgd-black',
    family: "Queen's Gambit",
    name: "Queen's Gambit Declined as Black",
    side: 'b',
    from: 1000,
    moves: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 Nbd7 Rc1 c6 Bd3 dxc4 Bxc4 Nd5',
    idea: 'Hold d5 with pawns, castle, and only take on c4 once the bishop has moved. ...Nd5 trades pieces to free your game.',
  },
  {
    id: 'slav',
    family: 'Slav Defense',
    name: 'Slav Defence',
    side: 'b',
    from: 1000,
    moves: 'd4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3 e6 Bxc4 Bb4 O-O O-O',
    idea: 'Support d5 with ...c6 so the bishop can still come out to f5. Take on c4 when White has to spend a move getting it back.',
  },
  {
    id: 'vs-london',
    family: 'London System',
    name: 'Against the London',
    side: 'b',
    from: 600,
    moves: 'd4 d5 Bf4 c5 e3 Nc6 c3 Nf6 Nd2 e6 Ngf3 Bd6 Bg3 O-O',
    idea: 'Hit the centre with ...c5 early and offer the bishop trade on d6, which takes the sting out of White\'s best piece.',
  },
  {
    id: 'kings-indian',
    family: "King's Indian Defense",
    name: "King's Indian Defence",
    side: 'b',
    from: 1400,
    moves: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7',
    idea: 'Let White take the centre, castle fast, then strike with ...e5. Once the centre locks, play for ...f5 and a kingside attack.',
  },
  {
    id: 'nimzo',
    family: 'Nimzo-Indian Defense',
    name: 'Nimzo-Indian Defence',
    side: 'b',
    from: 1400,
    moves: 'd4 Nf6 c4 e6 Nc3 Bb4 e3 O-O Bd3 d5 Nf3 c5 O-O Nc6',
    idea: 'The pin on c3 stops e4. Castle, then challenge the centre with both ...d5 and ...c5.',
  },
  {
    id: 'vs-english',
    family: 'English Opening',
    name: 'Against the English',
    side: 'b',
    from: 1000,
    moves: 'c4 e5 Nc3 Nf6 Nf3 Nc6 g3 d5 cxd5 Nxd5 Bg2 Nb6 O-O Be7',
    idea: 'Play it like a Sicilian with colours reversed: take the centre with ...e5 and ...d5, and retreat the knight to b6 out of the bishop\'s line.',
  },
];

const plain = (text: string) => text.toLowerCase().replace(/[^a-z ]/g, '').replace('defence', 'defense');

/** Lines that belong to an opening family from the player's own games, for the side they played. */
export function linesFor(family: string, side: 'w' | 'b') {
  const wanted = plain(family);
  return OPENINGS.filter((line) => line.side === side && (plain(line.family) === wanted || wanted.startsWith(plain(line.family))));
}

/**
 * The library in the order the openings screen shows it: lines from the
 * player's own openings first (weakest results first), then lines for their
 * level, then lines for later. Shared so the drill's Next button follows the list.
 */
export function openingOrder(
  played: { name: string; color: 'w' | 'b'; games: number; score: number }[],
  rating: number,
) {
  const personal: { line: OpeningLine; note: string }[] = [];
  for (const opening of played) {
    for (const line of linesFor(opening.name, opening.color)) {
      if (personal.some((p) => p.line.id === line.id)) continue;
      personal.push({ line, note: `${opening.games} of your games, scoring ${opening.score.toFixed(0)}%` });
    }
  }
  const mine = personal.slice(0, 5);
  const shown = new Set(mine.map((p) => p.line.id));
  const rest = OPENINGS.filter((line) => !shown.has(line.id));
  const now = rest.filter((line) => line.from <= rating);
  const later = rest.filter((line) => line.from > rating);
  return { personal: mine, now, later, all: [...mine.map((p) => p.line), ...now, ...later] };
}

/** The line after `id` in that order, or undefined at the end. */
export function nextOpening(order: OpeningLine[], id: string) {
  const at = order.findIndex((line) => line.id === id);
  return at >= 0 ? order[at + 1] : undefined;
}
