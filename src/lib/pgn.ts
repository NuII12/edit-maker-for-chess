import { Chess, type Move } from 'chess.js';
import type { GameData, Ply } from '../types';

export function parsePgn(pgn: string): GameData {
  const chess = new Chess();
  chess.loadPgn(pgn, { strict: false });
  const headers = chess.getHeaders();
  const history = chess.history({ verbose: true }) as Move[];
  const replay = new Chess();
  const plies: Ply[] = history.map((move, index) => {
    const beforeFen = replay.fen();
    const applied = replay.move(move.san);
    return { san: move.san, uci: `${move.from}${move.to}${move.promotion ?? ''}`, fen: replay.fen(), beforeFen, color: move.color,
      moveNumber: Math.floor(index / 2) + 1 };
  });
  const result = headers.Result || (replay.isCheckmate() ? (replay.turn() === 'w' ? '0-1' : '1-0') : '*');
  const opening = headers.Opening || headers.ECO || inferOpening(plies);
  return { white: headers.White || 'White', black: headers.Black || 'Black', whiteElo: headers.WhiteElo, blackElo: headers.BlackElo,
    event: headers.Event, site: headers.Site, date: headers.Date, result, opening, pgn, plies };
}

function inferOpening(plies: Ply[]) {
  const first = plies.slice(0, 6).map(p => p.san).join(' ');
  if (!first) return 'Opening not specified';
  return `Opening sequence · ${first}`;
}

export function getInterestingPlies(plies: Ply[]) {
  return plies.map((p, i) => ({...p, index:i})).filter(p => ['Blunder','Mistake','Best move','Sacrifice candidate'].includes(p.classification || '') || p.san.includes('#'));
}
