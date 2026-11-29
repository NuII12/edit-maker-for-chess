export type Ply = {
  san: string; uci: string; fen: string; beforeFen: string; color: 'w'|'b'; moveNumber: number;
  evalBefore?: number; evalAfter?: number; loss?: number; bestMove?: string; classification?: string;
};
export type GameData = {
  white: string; black: string; whiteElo?: string; blackElo?: string; event?: string; site?: string;
  date?: string; result: string; opening: string; pgn: string; plies: Ply[];
};
export type Scene = { id: string; kind: 'intro'|'graph'|'move'|'checkmate'|'outro'; title: string; start: number; duration: number; plyIndex?: number };
export type EditSettings = { mode: 'full'|'brilliant'|'mate'|'short'|'custom'; duration: number; title: string; showNotation: boolean; showEval: boolean; monochrome: boolean; musicVolume: number };
