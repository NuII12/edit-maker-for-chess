import type { EditSettings, GameData, Scene } from '../types';

export function buildScenes(game: GameData, settings: EditSettings, customIndices: number[] = []): Scene[] {
  const all = game.plies;
  const selected = settings.mode === 'mate' ? all.map((p,i)=>({p,i})).filter(x=>x.p.san.includes('#')).map(x=>x.i)
    : settings.mode === 'brilliant' ? all.map((p,i)=>({p,i})).filter(x=>['Best move','Sacrifice candidate'].includes(x.p.classification || '')).map(x=>x.i)
    : settings.mode === 'short' ? all.map((_,i)=>i).filter(i=>i===0 || i===all.length-1 || ['Blunder','Mistake','Sacrifice candidate'].includes(all[i].classification || '')).slice(0,7)
    : settings.mode === 'custom' ? customIndices
    : all.map((_,i)=>i);
  const indices = selected.length ? selected : [Math.max(0, all.length-1)];
  const scenes: Scene[] = [];
  let cursor = 0;
  const add = (kind:Scene['kind'],title:string,duration:number,plyIndex?:number) => { scenes.push({id:`${kind}-${scenes.length}`,kind,title,start:cursor,duration,plyIndex});cursor+=duration; };
  add('intro', settings.title || 'A GAME OF CONSEQUENCES', 2.8);
  add('graph', 'THE EVALUATION', 3.2);
  const moveDuration = Math.max(1.6, (settings.duration - 9) / Math.max(1, indices.length));
  indices.forEach((index) => {
    const p = all[index];
    const noMateSelected = settings.mode==='mate' && !p.san.includes('#');
    add(p.san.includes('#') ? 'checkmate' : 'move', noMateSelected ? 'NO CHECKMATE IN PGN' : (p.classification?.toUpperCase() || p.san.toUpperCase()), moveDuration, index);
  });
  add('outro', game.result === '*' ? 'THE GAME CONTINUES' : game.result, 2.6);
  const raw = cursor;
  const factor = settings.duration / raw;
  let at=0;
  return scenes.map(s=>{const duration=s.duration*factor;const next={...s,start:at,duration};at+=duration;return next;});
}
