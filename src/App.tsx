import { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, AudioLines, Check, ChevronLeft, ChevronRight, Clapperboard, Download, FileUp, Film, ImagePlus, Music2, Pause, Play, RotateCcw, Settings2, Sparkles, Upload, WandSparkles, X } from 'lucide-react';
import { parsePgn, getInterestingPlies } from './lib/pgn';
import { analyzeGame } from './lib/stockfish';
import { buildScenes } from './lib/edit';
import { drawFrame, type RenderAssets } from './lib/render';
import type { EditSettings, GameData, Scene } from './types';

const SAMPLE_PGN = `[Event "Casual Game"]\n[Site "ENDGAME Studio"]\n[Date "2026.11.29"]\n[White "White Player"]\n[Black "Black Player"]\n[Result "0-1"]\n\n1. f3 e5 2. g4 Qh4# 0-1`;
const initialSettings: EditSettings = { mode:'full', duration:24, title:'A GAME OF CONSEQUENCES', showNotation:true, showEval:true, monochrome:false, musicVolume:72 };

function App(){
  const [pgnText,setPgnText]=useState('');
  const [game,setGame]=useState<GameData|null>(null);
  const [settings,setSettings]=useState<EditSettings>(initialSettings);
  const [scenes,setScenes]=useState<Scene[]>([]);
  const [time,setTime]=useState(0);
  const [playing,setPlaying]=useState(false);
  const [analyzing,setAnalyzing]=useState(false);
  const [progress,setProgress]=useState(0);
  const [engineStatus,setEngineStatus]=useState<'idle'|'ready'|'error'>('idle');
  const [selectedMoments,setSelectedMoments]=useState<number[]>([]);
  const [error,setError]=useState('');
  const [whitePortrait,setWhitePortrait]=useState<HTMLImageElement>();
  const [blackPortrait,setBlackPortrait]=useState<HTMLImageElement>();
  const [music,setMusic]=useState<File|null>(null);
  const [musicUrl,setMusicUrl]=useState<string>();
  const audioRef=useRef<HTMLAudioElement>(null);
  const [exporting,setExporting]=useState(false);
  const [exportProgress,setExportProgress]=useState(0);
  const [activeTab,setActiveTab]=useState<'game'|'style'|'sound'>('game');
  const [showImport,setShowImport]=useState(true);
  const canvasRef=useRef<HTMLCanvasElement>(null);
  const rafRef=useRef<number>(0);
  const timeRef=useRef(0);
  const playingRef=useRef(false);
  const scenesRef=useRef<Scene[]>([]);
  const gameRef=useRef<GameData|null>(null);
  const settingsRef=useRef(settings);
  const assetsRef=useRef<RenderAssets>({});
  const startRef=useRef(0);

  const duration=scenes.length?scenes[scenes.length-1].start+scenes[scenes.length-1].duration:settings.duration;
  const currentScene=useMemo(()=>scenes.find(s=>time>=s.start&&time<s.start+s.duration)||scenes[scenes.length-1],[scenes,time]);
  const interesting=useMemo(()=>game?getInterestingPlies(game.plies):[],[game]);

  useEffect(()=>{
    const a=new Image();a.onload=()=>setWhitePortrait(current=>current||a);a.src=`${import.meta.env.BASE_URL}reference/figure-a.png`;
    const b=new Image();b.onload=()=>setBlackPortrait(current=>current||b);b.src=`${import.meta.env.BASE_URL}reference/figure-b.png`;
  },[]);
  useEffect(()=>{settingsRef.current=settings;assetsRef.current={whitePortrait,blackPortrait,music};},[settings,whitePortrait,blackPortrait,music]);
  useEffect(()=>{if(!music){setMusicUrl(undefined);return;}const url=URL.createObjectURL(music);setMusicUrl(url);return()=>URL.revokeObjectURL(url);},[music]);
  useEffect(()=>{const audio=audioRef.current;if(!audio)return;if(!playing){audio.pause();audio.currentTime=Math.min(time,audio.duration||time);}else{audio.play().catch(()=>{});}},[playing,musicUrl]);
  useEffect(()=>{if(audioRef.current)audioRef.current.volume=settings.musicVolume/100;},[settings.musicVolume,musicUrl]);
  useEffect(()=>{const audio=audioRef.current;if(audio&&!playing)audio.currentTime=Math.min(time,audio.duration||time);},[time,playing]);
  useEffect(()=>{gameRef.current=game;scenesRef.current=scenes;},[game,scenes]);

  useEffect(()=>{
    const canvas=canvasRef.current;if(!canvas)return;
    const ctx=canvas.getContext('2d');if(!ctx)return;
    let last=performance.now();let lastUi=0;
    const tick=(now:number)=>{
      const dt=Math.min(.05,(now-last)/1000);last=now;
      if(playingRef.current){const next=timeRef.current+dt;if(next>=duration){timeRef.current=duration;playingRef.current=false;setPlaying(false);}else timeRef.current=next;}
      if(gameRef.current&&scenesRef.current.length)drawFrame(ctx,gameRef.current,scenesRef.current,timeRef.current,settingsRef.current,assetsRef.current);
      if(now-lastUi>65){setTime(timeRef.current);lastUi=now;}
      rafRef.current=requestAnimationFrame(tick);
    };
    rafRef.current=requestAnimationFrame(tick);return()=>cancelAnimationFrame(rafRef.current);
  },[duration]);

  useEffect(()=>{playingRef.current=playing;},[playing]);
  useEffect(()=>{if(!game)return;const next=buildScenes(game,settings,selectedMoments);setScenes(next);timeRef.current=0;setTime(0);setPlaying(false);},[game,settings.mode,settings.duration,settings.title,selectedMoments]);

  function importPgn(text=pgnText){
    try{const parsed=parsePgn(text);if(!parsed.plies.length)throw new Error('No moves were found in this PGN.');setGame(parsed);setSelectedMoments([]);setPgnText(text);setError('');setShowImport(false);setEngineStatus('idle');}
    catch(e){setError(e instanceof Error?e.message:'Could not read this PGN. Check its format.');}
  }
  async function runAnalysis(){
    if(!game)return;setAnalyzing(true);setError('');setProgress(0);setEngineStatus('idle');
    try{
      const analyzed=await analyzeGame(game.plies,(done,total)=>setProgress(done/total),10);
      setSelectedMoments(analyzed.map((p,i)=>p.classification?i:-1).filter(i=>i>=0));
      setGame({...game,plies:analyzed});setEngineStatus('ready');
    }catch(e){setEngineStatus('error');setError(e instanceof Error?e.message:'Stockfish analysis failed.');}
    finally{setAnalyzing(false);}
  }
  function updateSetting<K extends keyof EditSettings>(key:K,value:EditSettings[K]){setSettings(s=>({...s,[key]:value}));}
  function jumpToScene(scene:Scene){timeRef.current=scene.start;setTime(scene.start);setPlaying(false);}
  function moveToPly(index:number){const scene=scenes.find(s=>s.plyIndex===index);if(scene)jumpToScene(scene);}
  function loadImage(file:File,which:'white'|'black'){
    const url=URL.createObjectURL(file);const img=new Image();img.onload=()=>which==='white'?setWhitePortrait(img):setBlackPortrait(img);img.src=url;
  }
  async function exportVideo(){
    const canvas=canvasRef.current;if(!canvas||!game||!scenes.length)return;
    if(!('MediaRecorder'in window)||!canvas.captureStream){setError('Video export is not supported in this browser. Try the latest Chrome or Edge.');return;}
    setExporting(true);setExportProgress(0);setPlaying(false);
    try{
      const stream=canvas.captureStream(60);let audioContext:AudioContext|undefined;let source:AudioBufferSourceNode|undefined;
      if(music){
        audioContext=new AudioContext();const buffer=await audioContext.decodeAudioData(await music.arrayBuffer());source=audioContext.createBufferSource();source.buffer=buffer;const gain=audioContext.createGain();gain.gain.value=settings.musicVolume/100;const dest=audioContext.createMediaStreamDestination();source.connect(gain);gain.connect(dest);dest.stream.getAudioTracks().forEach(track=>stream.addTrack(track));
      }
      const mime=['video/mp4;codecs=h264','video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(t=>MediaRecorder.isTypeSupported(t));
      if(!mime)throw new Error('This browser does not offer a supported MP4/WebM encoder.');
      const recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:12_000_000});const chunks:BlobPart[]=[];
      const done=new Promise<Blob>((resolve,reject)=>{recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};recorder.onerror=()=>reject(new Error('The video recorder encountered an error.'));recorder.onstop=()=>resolve(new Blob(chunks,{type:mime}));});
      recorder.start(250);if(source)source.start();
      const total=duration;const started=performance.now();
      await new Promise<void>(resolve=>{
        const frame=()=>{const elapsed=(performance.now()-started)/1000;const at=Math.min(total,elapsed);timeRef.current=at;const ctx=canvas.getContext('2d');if(ctx)drawFrame(ctx,game,scenes,at,settings,assetsRef.current);setExportProgress(at/total);if(at>=total)resolve();else requestAnimationFrame(frame);};requestAnimationFrame(frame);
      });
      recorder.stop();const blob=await done;stream.getTracks().forEach(t=>t.stop());source?.stop();await audioContext?.close();
      const ext=mime.includes('mp4')?'mp4':'webm';const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`endgame-${game.white.replace(/\W+/g,'-').toLowerCase()}-vs-${game.black.replace(/\W+/g,'-').toLowerCase()}.${ext}`;a.click();URL.revokeObjectURL(url);setTime(0);timeRef.current=0;
    }catch(e){setError(e instanceof Error?e.message:'Export failed.');}
    finally{setExporting(false);setExportProgress(0);}
  }

  return <main className="app-shell"><audio ref={audioRef} src={musicUrl} preload="auto" />
    <header className="topbar"><div className="brand"><div className="brand-mark">E</div><span>ENDGAME</span><i>STUDIO</i></div><div className="top-center"><span className="live-dot"/> CREATIVE WORKSPACE <span className="top-divider">/</span> 9:16 VERTICAL</div><div className="top-actions"><span className="autosave"><Check size={13}/> LOCAL PROJECT</span><button className="export-btn" onClick={exportVideo} disabled={!game||exporting||!scenes.length}>{exporting?<><Activity size={15}/> EXPORTING {Math.round(exportProgress*100)}%</>:<><Download size={15}/> EXPORT EDIT</>}</button></div></header>
    <div className="workspace">
      <aside className="left-rail"><button className="rail-icon active" title="Edit"><Clapperboard/></button><button className="rail-icon" title="Analysis" onClick={()=>setActiveTab('game')}><Activity/></button><button className="rail-icon" title="Style" onClick={()=>setActiveTab('style')}><Sparkles/></button><div className="rail-spacer"/><span className="rail-version">v1.0</span></aside>
      <section className="editor-column">
        <div className="section-heading"><div><div className="eyebrow">PROJECT / 001</div><h1>{game?<>{game.white} <span>vs</span> {game.black}</>:'Untitled chess edit'}</h1></div><div className="heading-right"><span className="format-chip"><Film size={13}/> 1080 × 1920</span><span className="format-chip">60 FPS</span></div></div>
        <div className="preview-layout">
          <div className="preview-wrap"><div className="preview-frame"><canvas ref={canvasRef} width={1080} height={1920}/>{!game&&<div className="empty-preview"><div className="empty-symbol">♞</div><span>YOUR NEXT EDIT STARTS HERE</span><small>Import a PGN to build the sequence</small></div>}<div className="preview-overlay-top"><span>PREVIEW</span><span>9:16</span></div></div>
            <div className="transport"><button className="transport-play" onClick={()=>{if(!game)return;if(time>=duration){timeRef.current=0;setTime(0);}setPlaying(!playing);}} disabled={!game}>{playing?<Pause size={17} fill="currentColor"/>:<Play size={17} fill="currentColor"/>}</button><span className="timecode">{formatTime(time)} <i>/</i> {formatTime(duration)}</span><div className="transport-track" onClick={e=>{const r=e.currentTarget.getBoundingClientRect();const v=clamp01((e.clientX-r.left)/r.width)*duration;timeRef.current=v;setTime(v);setPlaying(false);}}><div className="transport-fill" style={{width:`${duration?time/duration*100:0}%`}}/></div><button className="subtle-icon" onClick={()=>{timeRef.current=0;setTime(0);setPlaying(false);}}><RotateCcw size={15}/></button></div>
          </div>
          <div className="scene-info"><div className="scene-kicker">NOW PLAYING</div><h3>{currentScene?.title||'Awaiting game'}</h3><p>{currentScene?sceneDescription(currentScene.kind):'Your edit preview will appear here.'}</p><div className="scene-stats"><div><span>SCENE</span><b>{currentScene?String(scenes.indexOf(currentScene)+1).padStart(2,'0'):'—'} <i>/ {String(scenes.length).padStart(2,'0')}</i></b></div><div><span>DURATION</span><b>{currentScene?`${currentScene.duration.toFixed(1)}s`:'—'}</b></div></div><div className="scene-nav"><button onClick={()=>{const i=Math.max(0,scenes.indexOf(currentScene!)-1);if(scenes[i])jumpToScene(scenes[i]);}} disabled={!scenes.length}><ChevronLeft size={16}/> PREVIOUS</button><button onClick={()=>{const i=Math.min(scenes.length-1,scenes.indexOf(currentScene!)+1);if(scenes[i])jumpToScene(scenes[i]);}} disabled={!scenes.length}>NEXT <ChevronRight size={16}/></button></div></div>
        </div>
        <div className="timeline-head"><div><div className="eyebrow">SEQUENCE</div><h2>Timeline <span>{scenes.length} scenes</span></h2></div><button className="text-action" onClick={()=>setSettings(initialSettings)}><RotateCcw size={13}/> RESET EDIT</button></div>
        <div className="timeline"><div className="timeline-ruler"><span>00:00</span><span>{formatTime(duration/2)}</span><span>{formatTime(duration)}</span></div><div className="timeline-track">{scenes.map((s,i)=><button key={s.id} className={`timeline-scene ${currentScene?.id===s.id?'selected':''} ${s.kind}`} style={{flex:s.duration}} onClick={()=>jumpToScene(s)}><span>{String(i+1).padStart(2,'0')}</span><b>{s.title.length>15?s.title.slice(0,14)+'…':s.title}</b></button>)}{!scenes.length&&<div className="timeline-empty">IMPORT A GAME TO GENERATE YOUR CUT</div>}</div><div className="timeline-caption"><span><i className="legend-dot graph-dot"/> ANALYSIS</span><span><i className="legend-dot move-dot"/> GAME MOMENTS</span><span><i className="legend-dot title-dot"/> TITLES / OUTRO</span></div></div>
      </section>
      <aside className="settings-panel"><div className="panel-top"><div><div className="eyebrow">CONTROL ROOM</div><h2>Studio settings</h2></div><Settings2 size={18}/></div>
        <div className="tabs"><button className={activeTab==='game'?'active':''} onClick={()=>setActiveTab('game')}>GAME</button><button className={activeTab==='style'?'active':''} onClick={()=>setActiveTab('style')}>EDIT</button><button className={activeTab==='sound'?'active':''} onClick={()=>setActiveTab('sound')}>AUDIO</button></div>
        {activeTab==='game'&&<div className="panel-content">
          <div className="setting-block"><div className="setting-title"><span>01 / SOURCE GAME</span><button className="tiny-link" onClick={()=>setShowImport(!showImport)}>{showImport?'CLOSE':'CHANGE'}</button></div>
            {showImport||!game?<><label className="dropzone" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const f=e.dataTransfer.files[0];if(f)f.text().then(t=>importPgn(t));}}><FileUp size={22}/><b>Drop a PGN file here</b><span>or click to browse · .pgn</span><input type="file" accept=".pgn,text/plain" onChange={e=>{const f=e.target.files?.[0];if(f)f.text().then(t=>importPgn(t));}}/></label><div className="or-line"><span>OR PASTE PGN</span></div><textarea className="pgn-input" value={pgnText} onChange={e=>setPgnText(e.target.value)} placeholder={'[White "Player 1"]\n[Black "Player 2"]\n\n1. e4 e5 ...'}/><button className="primary-wide" onClick={()=>importPgn()} disabled={!pgnText.trim()}><Upload size={15}/> LOAD CHESS GAME</button><button className="sample-link" onClick={()=>{setPgnText(SAMPLE_PGN);importPgn(SAMPLE_PGN);}}>LOAD A SAMPLE GAME ↗</button></>:<div className="game-card"><div className="player-line"><div className="player-avatar">W</div><div><b>{game.white}</b><small>WHITE · {game.whiteElo||'RATING N/A'}</small></div><span>{game.result==='1-0'?'WIN':game.result==='0-1'?'LOSS':'—'}</span></div><div className="player-line"><div className="player-avatar black">B</div><div><b>{game.black}</b><small>BLACK · {game.blackElo||'RATING N/A'}</small></div><span>{game.result==='0-1'?'WIN':game.result==='1-0'?'LOSS':'—'}</span></div><div className="game-meta"><span>{game.plies.length} PLY</span><span>{game.opening}</span></div></div>}
          </div>
          {game&&<><div className="setting-block"><div className="setting-title"><span>02 / ENGINE ANALYSIS</span><span className={`status-pill ${engineStatus}`}>{engineStatus==='ready'?'ANALYZED':engineStatus==='error'?'ENGINE ERROR':'NOT ANALYZED'}</span></div><button className="engine-button" onClick={runAnalysis} disabled={analyzing}>{analyzing?<><Activity size={15}/> ANALYZING {Math.round(progress*100)}%</>:<><WandSparkles size={15}/> {engineStatus==='ready'?'RE-RUN STOCKFISH':'ANALYZE WITH STOCKFISH'}</>}</button>{analyzing&&<div className="progress-line"><span style={{width:`${progress*100}%`}}/></div>}<p className="microcopy">Stockfish 17 · Browser Web Worker · Depth 10. Analysis requires an internet connection on first load.</p></div>
          <div className="setting-block"><div className="setting-title"><span>03 / DETECTED MOMENTS</span><span>{interesting.length} FOUND</span></div><div className="moment-list">{interesting.length?interesting.map((p:any)=><div className="moment-row" key={p.index}><button className="moment-jump" onClick={()=>moveToPly(p.index)}><span className={`moment-tag ${p.classification?.toLowerCase().replaceAll(' ','-')}`}>{p.classification}</span><b>{p.san}</b><small>{p.moveNumber}{p.color==='w'?'.':'...'}</small></button><input aria-label={`Include ${p.san} in custom edit`} type="checkbox" checked={selectedMoments.includes(p.index)} onChange={e=>setSelectedMoments(current=>e.target.checked?[...current,p.index]:current.filter(i=>i!==p.index))}/></div>):<div className="empty-moments">Run Stockfish to detect engine-evaluation moments.</div>}</div><p className="microcopy">Positive labels are conservative engine heuristics, not official Chess.com/Lichess badges.</p></div></>}
        </div>}
        {activeTab==='style'&&<div className="panel-content">
          <div className="setting-block"><div className="setting-title"><span>01 / EDIT STRUCTURE</span></div><div className="mode-grid">{([['full','Full game'],['brilliant','Brilliant moments'],['mate','Checkmate'],['short','Short edit'],['custom','Custom']] as const).map(([v,label])=><button key={v} className={settings.mode===v?'chosen':''} onClick={()=>updateSetting('mode',v)}>{label}</button>)}</div></div>
          <div className="setting-block"><div className="setting-title"><span>02 / DURATION</span><b>{settings.duration}s</b></div><input className="range" type="range" min="10" max="60" step="1" value={settings.duration} onChange={e=>updateSetting('duration',Number(e.target.value))}/><div className="range-labels"><span>10 SEC</span><span>60 SEC</span></div></div>
          <div className="setting-block"><div className="setting-title"><span>03 / TITLE CARD</span></div><input className="text-input" value={settings.title} onChange={e=>updateSetting('title',e.target.value)} maxLength={48}/></div>
          <div className="setting-block"><div className="setting-title"><span>04 / VISUAL ASSETS</span><span>OPTIONAL</span></div><div className="asset-upload-row"><label className="asset-upload"><ImagePlus size={17}/><span>WHITE PORTRAIT</span><input type="file" accept="image/*" onChange={e=>{const f=e.target.files?.[0];if(f)loadImage(f,'white');}}/></label><label className="asset-upload"><ImagePlus size={17}/><span>BLACK PORTRAIT</span><input type="file" accept="image/*" onChange={e=>{const f=e.target.files?.[0];if(f)loadImage(f,'black');}}/></label></div><p className="microcopy">Default cutouts are extracted from your reference clips as decorative figures. Upload actual player portraits to replace them.</p></div>
          <div className="setting-block"><div className="setting-title"><span>05 / IMAGE TREATMENT</span></div><label className="toggle-row"><span>Monochrome board</span><input type="checkbox" checked={settings.monochrome} onChange={e=>updateSetting('monochrome',e.target.checked)}/><i/></label><label className="toggle-row"><span>Show move notation</span><input type="checkbox" checked={settings.showNotation} onChange={e=>updateSetting('showNotation',e.target.checked)}/><i/></label><label className="toggle-row"><span>Show engine evaluation</span><input type="checkbox" checked={settings.showEval} onChange={e=>updateSetting('showEval',e.target.checked)}/><i/></label></div>
        </div>}
        {activeTab==='sound'&&<div className="panel-content"><div className="setting-block"><div className="setting-title"><span>01 / SOUNDTRACK</span></div><label className="dropzone audio-drop"><Music2 size={22}/><b>{music?music.name:'Import your music'}</b><span>MP3 · WAV · M4A · audio file</span><input type="file" accept="audio/*" onChange={e=>setMusic(e.target.files?.[0]||null)}/></label>{music&&<button className="sample-link" onClick={()=>setMusic(null)}>REMOVE TRACK ×</button>}</div><div className="setting-block"><div className="setting-title"><span>02 / MUSIC LEVEL</span><b>{settings.musicVolume}%</b></div><input className="range" type="range" min="0" max="100" value={settings.musicVolume} onChange={e=>updateSetting('musicVolume',Number(e.target.value))}/><div className="range-labels"><span>QUIET</span><span>FULL</span></div></div><div className="audio-note"><AudioLines size={18}/><p>Audio is mixed into the exported video. Your selected soundtrack starts at the beginning of the edit.</p></div></div>}
        {error&&<div className="error-message"><X size={14}/>{error}<button onClick={()=>setError('')}>DISMISS</button></div>}
        <div className="panel-footer"><span><span className="footer-dot"/> PROJECT STORED IN THIS SESSION</span><span>ENDGAME / 01</span></div>
      </aside>
    </div>
    <footer className="bottom-bar"><span>© ENDGAME STUDIO</span><span>BUILT FOR THE BEAUTIFUL GAME <i>·</i> NOT FOR THE ORDINARY</span><span><Activity size={12}/> {engineStatus==='ready'?'ENGINE READY':'ENGINE STANDBY'}</span></footer>
  </main>;
}
function formatTime(s:number){const m=Math.floor(s/60);const sec=Math.floor(s%60);const cs=Math.floor((s%1)*100);return `${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}.${String(cs).padStart(2,'0')}`;}
function clamp01(n:number){return Math.max(0,Math.min(1,n));}
function sceneDescription(kind:Scene['kind']){return ({intro:'An editorial opening. Player identities and the title establish the stakes.',graph:'A visual reading of the engine evaluation across the game.',move:'A key position, reconstructed from the imported PGN.',checkmate:'The decisive final position. A hard cut into the finish.',outro:'The result. Let the final frame breathe.'})[kind];}

export default App;
