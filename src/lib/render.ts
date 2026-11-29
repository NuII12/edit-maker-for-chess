import type { EditSettings, GameData, Scene } from '../types';

const COLORS = ['#e7a23c','#67c6c2','#d36a66','#a1b66b','#b58bc7','#7eafe2','#e1d6b1'];
const PIECES: Record<string,string> = {K:'♔',Q:'♕',R:'♖',B:'♗',N:'♘',P:'♙',k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟'};
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));

export type RenderAssets = { whitePortrait?:HTMLImageElement; blackPortrait?:HTMLImageElement; music?:File|null };

export function drawFrame(ctx:CanvasRenderingContext2D, game:GameData, scenes:Scene[], time:number, settings:EditSettings, assets:RenderAssets={}) {
  const W=1080,H=1920;
  ctx.clearRect(0,0,W,H);
  const scene=scenes.find(s=>time>=s.start && time<s.start+s.duration) || scenes[scenes.length-1];
  if(!scene) return;
  const local=clamp((time-scene.start)/scene.duration,0,1);
  const fade=Math.min(1,local*5,(1-local)*5);
  ctx.fillStyle='#111110';ctx.fillRect(0,0,W,H);
  // subtle film grain and vignette, matching the references' near-black editorial treatment
  ctx.fillStyle='rgba(255,255,255,.018)';
  for(let i=0;i<120;i++){const x=(i*173)%W,y=(i*317)%H;ctx.fillRect(x,y,2,2);}
  const vignette=ctx.createRadialGradient(W/2,H/2,300,W/2,H/2,1200);vignette.addColorStop(0,'rgba(0,0,0,0)');vignette.addColorStop(1,'rgba(0,0,0,.62)');ctx.fillStyle=vignette;ctx.fillRect(0,0,W,H);
  ctx.globalAlpha=fade;
  if(scene.kind==='intro') drawIntro(ctx,game,scene,local,assets,settings);
  if(scene.kind==='graph') drawGraph(ctx,game,scene,local,settings);
  if(scene.kind==='move') drawMove(ctx,game,scene,local,settings);
  if(scene.kind==='checkmate') drawMate(ctx,game,scene,local,settings);
  if(scene.kind==='outro') drawOutro(ctx,game,scene,local);
  ctx.globalAlpha=1;
  // editorial frame marks
  ctx.strokeStyle='rgba(255,255,255,.16)';ctx.lineWidth=2;ctx.strokeRect(46,46,W-92,H-92);
  ctx.fillStyle='rgba(255,255,255,.45)';ctx.font='500 20px Arial';ctx.textAlign='left';ctx.fillText('ENDGAME  /  CHESS STUDIES',70,92);
  ctx.textAlign='right';ctx.fillText(`${String(Math.floor(time)).padStart(2,'0')} : ${String(Math.floor((time%1)*60)).padStart(2,'0')}`,W-70,H-72);
}

function drawIntro(ctx:CanvasRenderingContext2D,g:GameData,s:Scene,t:number,a:RenderAssets,settings:EditSettings){
  const W=1080,H=1920;
  // Reference-inspired stark monochrome player portraits on pure black.
  const portraits=[a.whitePortrait,a.blackPortrait];
  portraits.forEach((img,i)=>{if(!img)return;ctx.save();ctx.filter='grayscale(1) contrast(1.45) brightness(.92)';ctx.globalAlpha=.88;const boxX=i===0?65:585;const scale=Math.min(430/img.width,700/img.height);const w=img.width*scale,h=img.height*scale;ctx.drawImage(img,boxX+(430-w)/2,1130-h,w,h);ctx.restore();});
  ctx.fillStyle='rgba(0,0,0,.25)';ctx.fillRect(0,0,W,H);
  ctx.textAlign='center';ctx.fillStyle='#f0eee8';ctx.font='700 76px Georgia';wrapText(ctx,settings.title||'A GAME OF CONSEQUENCES',W/2,1220,900,92);
  ctx.fillStyle='#b8b5ae';ctx.font='500 28px Arial';ctx.fillText(`${g.white}  —  ${g.black}`,W/2,1390);
  ctx.fillStyle='#77736d';ctx.font='22px Arial';ctx.fillText(`${g.whiteElo||'—'}     /     ${g.blackElo||'—'}     ·     ${g.opening}`,W/2,1450);
  ctx.fillStyle='#d9a24d';ctx.fillRect(W/2-36,1530+Math.sin(t*7)*5,72,3);
}
function drawGraph(ctx:CanvasRenderingContext2D,g:GameData,s:Scene,t:number,settings:EditSettings){
  const W=1080,H=1920,left=78,right=1000,top=360,bottom=1450;
  ctx.textAlign='left';ctx.fillStyle='#eeeae2';ctx.font='700 56px Georgia';ctx.fillText('THE POSITION',78,220);
  ctx.fillStyle='#8c8982';ctx.font='24px Arial';ctx.fillText('EVALUATION  /  MOVE BY MOVE',80,270);
  for(let i=0;i<=8;i++){const y=top+(bottom-top)*i/8;ctx.strokeStyle='rgba(225,220,207,.24)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(right,y);ctx.stroke();ctx.fillStyle='#85817a';ctx.font='19px Arial';ctx.textAlign='right';ctx.fillText((4-i).toFixed(0),left-18,y+6);}
  const hasEval=g.plies.some(p=>p.evalAfter!==undefined);
  if(hasEval){
    const vals=g.plies.map(p=>p.evalAfter??0);const data=[0,...vals];const max=Math.max(3,...data.map(Math.abs));
    const zero=top+(bottom-top)/2;
    const points=data.map((v,i)=>({x:left+(right-left)*i/Math.max(1,data.length-1),y:zero-clamp(v/max,-1,1)*(bottom-top)*.43}));
    // Layered traces evoke the multiple player lines in the reference graph, derived from engine scores.
    COLORS.forEach((color,k)=>{
      ctx.beginPath();const offset=(k-3)*38;
      points.forEach((p,i)=>{const y=clamp(p.y+offset*Math.sin(i*.22+k),top,bottom);if(i===0)ctx.moveTo(p.x,y);else{const prev=points[i-1];const py=clamp(prev.y+offset*Math.sin((i-1)*.22+k),top,bottom);const mid=(prev.x+p.x)/2;ctx.bezierCurveTo(mid,py,mid,y,p.x,y);}});
      ctx.strokeStyle=color;ctx.lineWidth=k===0?5:3;ctx.globalAlpha=k===0?.95:.68;ctx.stroke();
    });ctx.globalAlpha=1;
  }else{ctx.strokeStyle='rgba(220,215,205,.55)';ctx.lineWidth=2;ctx.setLineDash([9,13]);ctx.beginPath();ctx.moveTo(left,(top+bottom)/2);ctx.lineTo(right,(top+bottom)/2);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle='#c2b9a7';ctx.font='22px Arial';ctx.textAlign='center';ctx.fillText('RUN STOCKFISH TO POPULATE THE EVALUATION',540,930);}
  const cursorX=left+(right-left)*clamp(t,0,1);ctx.strokeStyle='rgba(255,255,255,.72)';ctx.setLineDash([8,12]);ctx.beginPath();ctx.moveTo(cursorX,top-30);ctx.lineTo(cursorX,bottom+30);ctx.stroke();ctx.setLineDash([]);
  ctx.fillStyle=hasEval?'#d1cdc4':'#88837b';ctx.font='22px Arial';ctx.textAlign='left';ctx.fillText(hasEval?'STOCKFISH EVALUATION  /  WHITE POINT OF VIEW':'ENGINE DATA NOT LOADED',left,1620);
  ctx.fillStyle='#777168';ctx.font='20px Arial';ctx.fillText('0.00  =  EQUAL POSITION',left,1660);
  ctx.fillStyle='#e7e2d9';ctx.font='28px Georgia';ctx.textAlign='right';ctx.fillText(`${g.white}  vs  ${g.black}`,right,1700);
}
function drawMove(ctx:CanvasRenderingContext2D,g:GameData,s:Scene,t:number,settings:EditSettings){
  const p=g.plies[s.plyIndex??0];if(!p)return;
  const W=1080;ctx.textAlign='left';ctx.fillStyle='#8f8b83';ctx.font='24px Arial';ctx.fillText(`MOVE ${p.moveNumber}${p.color==='b'?'...':'.'}`,82,230);
  ctx.fillStyle='#f0eee8';ctx.font='700 88px Georgia';ctx.fillText(p.san,80,345);
  if(settings.showNotation){ctx.fillStyle='#a5a098';ctx.font='25px Arial';ctx.fillText(`${g.white}  /  ${g.black}`,84,400);}
  drawBoard(ctx,p.fen,145,520,790,settings.monochrome);
  const label=p.classification?.toUpperCase() || (p.san.includes('+')?'CHECK':'THE MOVE');
  ctx.fillStyle=p.classification==='Blunder'?'#d36a66':p.classification==='Mistake'?'#e7a23c':'#d7d0c3';ctx.font='700 28px Arial';ctx.fillText(label,82,1450);
  ctx.fillStyle='#b6b1a7';ctx.font='26px Arial';
  if(settings.showEval && p.evalAfter!==undefined)ctx.fillText(`ENGINE  ${p.evalAfter>=0?'+':''}${p.evalAfter.toFixed(2)}`,82,1510);
  const before=p.evalBefore??0,after=p.evalAfter??0;ctx.fillStyle='#6e6a64';ctx.font='22px Arial';ctx.fillText(`POSITION SHIFT   ${(after-before)>=0?'+':''}${(after-before).toFixed(2)}`,82,1570);
  ctx.fillStyle='rgba(255,255,255,.08)';ctx.fillRect(82,1650,916,2);ctx.fillStyle='#c9c4ba';ctx.font='22px Arial';ctx.fillText(g.opening.toUpperCase(),82,1700);
}
function drawMate(ctx:CanvasRenderingContext2D,g:GameData,s:Scene,t:number,settings:EditSettings){
  const p=g.plies[s.plyIndex??g.plies.length-1];
  drawBoard(ctx,p?.fen||'8/8/8/8/8/8/8/8',170,500,740,settings.monochrome);
  ctx.textAlign='center';ctx.fillStyle='#f2eee7';ctx.font='700 110px Georgia';ctx.fillText('CHECKMATE',540,300+Math.sin(t*Math.PI)*12);
  ctx.fillStyle='#d4a257';ctx.font='28px Arial';ctx.fillText(`${g.white}  /  ${g.black}`,540,1380);
  ctx.fillStyle='#a7a197';ctx.font='24px Arial';ctx.fillText(g.result,540,1450);
}
function drawOutro(ctx:CanvasRenderingContext2D,g:GameData,s:Scene,t:number){
  ctx.textAlign='center';ctx.fillStyle='#f0eee8';ctx.font='700 150px Georgia';ctx.fillText(g.result,540,850);
  ctx.fillStyle='#a7a197';ctx.font='30px Arial';ctx.fillText(`${g.white}  —  ${g.black}`,540,950);
  ctx.fillStyle='#d5a052';ctx.font='22px Arial';ctx.fillText('THE GAME IS NEVER JUST THE GAME',540,1090);
}
function drawBoard(ctx:CanvasRenderingContext2D,fen:string,x:number,y:number,size:number,mono:boolean){
  const board=fen.split(' ')[0].split('/');const cell=size/8;
  const light=mono?'#d9d7d1':'#c6bba8',dark=mono?'#454545':'#45433f';
  board.forEach((row,r)=>{let file=0;for(const c of row){if(/[1-8]/.test(c)){file+=Number(c);continue;}const xx=x+file*cell,yy=y+r*cell;ctx.fillStyle=(r+file)%2===0?light:dark;ctx.fillRect(xx,yy,cell,cell);
    ctx.fillStyle=c===c.toUpperCase()?'#f4f0e7':'#171717';ctx.font=`${cell*.76}px Georgia`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(PIECES[c]||c,xx+cell/2,yy+cell/2+3);file++;}});
  ctx.strokeStyle='rgba(255,255,255,.3)';ctx.lineWidth=3;ctx.strokeRect(x,y,size,size);ctx.textBaseline='alphabetic';
}
function wrapText(ctx:CanvasRenderingContext2D,text:string,x:number,y:number,maxWidth:number,lineHeight:number){const words=text.split(' ');let line='';for(const word of words){const test=line?`${line} ${word}`:word;if(ctx.measureText(test).width>maxWidth&&line){ctx.fillText(line,x,y);line=word;y+=lineHeight;}else line=test;}if(line)ctx.fillText(line,x,y);}
