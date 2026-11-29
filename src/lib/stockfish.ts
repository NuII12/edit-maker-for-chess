import type { Ply } from '../types';

type EngineInfo = { cp?: number; mate?: number; bestMove?: string };

/** Stockfish runs in a real Web Worker. The official lite single-thread build is fetched from jsDelivr. */
export class StockfishAnalyzer {
  private worker: Worker | null = null;
  private ready = false;
  private queue: Array<{fen:string; resolve:(v:EngineInfo)=>void}> = [];
  private active: ((v:EngineInfo)=>void) | null = null;
  private lastInfo: EngineInfo = {};
  private readyPromise: Promise<void>;
  private workerBlobUrl?: string;

  constructor() {
    this.readyPromise = new Promise((resolve, reject) => {
      try {
        const base = 'https://cdn.jsdelivr.net/npm/stockfish@17.1.0/src/';
        const engineUrl = `${base}stockfish-17.1-lite-single-03e3232.js`;
        // A same-origin Blob worker imports the pinned CDN build and points its WASM fetch back to jsDelivr.
        const wrapper = `var Module = { locateFile: function(path) { return '${base}' + path; } }; importScripts('${engineUrl}');`;
        this.workerBlobUrl = URL.createObjectURL(new Blob([wrapper], {type:'text/javascript'}));
        this.worker = new Worker(this.workerBlobUrl);
        const timeout = window.setTimeout(() => reject(new Error('Stockfish did not initialize. Check your connection or browser worker support.')), 20000);
        this.worker.onmessage = (event: MessageEvent<string>) => {
          const line = String(event.data || '');
          if (line === 'uciok') this.worker?.postMessage('isready');
          if (line === 'readyok') { this.ready = true; clearTimeout(timeout); if(this.workerBlobUrl)URL.revokeObjectURL(this.workerBlobUrl); resolve(); this.runNext(); }
          if (line.startsWith('info ')) {
            const cp = line.match(/score cp (-?\d+)/); const mate = line.match(/score mate (-?\d+)/);
            if (cp) { this.lastInfo.cp = Number(cp[1]); delete this.lastInfo.mate; }
            if (mate) { this.lastInfo.mate = Number(mate[1]); delete this.lastInfo.cp; }
          }
          if (line.startsWith('bestmove ')) {
            this.lastInfo.bestMove = line.split(/\s+/)[1];
            this.active?.({...this.lastInfo}); this.active = null; this.runNext();
          }
        };
        this.worker.onerror = () => reject(new Error('Stockfish worker failed to load.'));
        this.worker.postMessage('uci');
      } catch (error) { reject(error); }
    });
  }

  async analyze(fen: string, depth = 11): Promise<EngineInfo> {
    await this.readyPromise;
    return new Promise(resolve => {
      this.queue.push({fen, depth, resolve});
      if (this.ready) this.runNext();
    });
  }

  private runNext() {
    if (!this.ready || this.active || !this.queue.length || !this.worker) return;
    const job = this.queue.shift()!;
    this.lastInfo = {};
    this.active = job.resolve;
    this.worker.postMessage(`position fen ${job.fen}`);
    this.worker.postMessage(`go depth ${job.depth}`);
  }
  stop() { this.worker?.postMessage('stop'); }
  dispose() { this.worker?.terminate(); this.worker = null; this.ready = false; if(this.workerBlobUrl)URL.revokeObjectURL(this.workerBlobUrl); }
}

export async function analyzeGame(plies: Ply[], onProgress: (done:number,total:number)=>void, depth=10) {
  const engine = new StockfishAnalyzer();
  const positions = [{fen: plies[0]?.beforeFen || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'}, ...plies.map(p=>({fen:p.fen}))];
  const scores: number[] = [];
  const bestMoves: string[] = [];
  try {
    for (let i=0;i<positions.length;i++) {
      const fen = positions[i].fen;
      const info = await engine.analyze(fen, depth);
      // UCI scores are from the side-to-move perspective; convert to White's perspective.
      const sideToMove = fen.split(' ')[1] || 'w';
      let score = info.cp !== undefined ? info.cp / 100 : info.mate !== undefined ? (info.mate > 0 ? 10 : -10) : 0;
      if (sideToMove === 'b') score *= -1;
      scores.push(score);
      bestMoves.push(info.bestMove || '');
      onProgress(i+1, positions.length);
    }
  } finally { engine.dispose(); }
  plies.forEach((ply,i) => {
    const before = scores[i] ?? 0; const after = scores[i+1] ?? before;
    const moverGain = ply.color === 'w' ? after-before : before-after;
    const loss = Math.max(0, -moverGain);
    ply.evalBefore = before; ply.evalAfter = after; ply.loss = loss; ply.bestMove = bestMoves[i];
    // Only call a move a best move when it matches Stockfish's actual top move at this depth.
    if (ply.uci === ply.bestMove && loss < 0.35) ply.classification = 'Best move';
    else if (loss >= 2.0) ply.classification = 'Blunder';
    else if (loss >= 0.9) ply.classification = 'Mistake';
    else if (loss <= 0.15 && isSacrificeCandidate(ply, bestMoves[i+1] || '')) ply.classification = 'Sacrifice candidate';
    else ply.classification = undefined;
  });
  return plies;
}

function isSacrificeCandidate(ply: Ply, opponentBestMove: string) {
  // Mark only when Stockfish's best reply captures the piece just moved and the evaluation remains sound.
  if (!opponentBestMove || opponentBestMove.length < 4) return false;
  const destination = ply.uci.slice(2,4);
  if (opponentBestMove.slice(2,4) !== destination) return false;
  const board = ply.fen.split(' ')[0].split('/');
  const file = destination.charCodeAt(0)-97; const rank = 8-Number(destination[1]);
  if (rank<0 || rank>7 || file<0 || file>7) return false;
  let row=board[rank], col=0, piece='';
  for(const token of row){if(/[1-8]/.test(token)){col+=Number(token);}else{if(col===file){piece=token;break;}col++;}}
  return Boolean(piece && (ply.color==='w' ? piece===piece.toUpperCase() : piece===piece.toLowerCase()));
}
