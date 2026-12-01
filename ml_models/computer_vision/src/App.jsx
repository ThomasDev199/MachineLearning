import { useEffect, useRef, useState } from 'react';

const API = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';
const IMAGE_ENDPOINT = import.meta.env.VITE_IMAGE_ENDPOINT || '/api/detect/image';
const FRAME_ENDPOINT = import.meta.env.VITE_FRAME_ENDPOINT || '/api/detect/frame';

async function responseError(response) {
  let detail = '';
  try {
    const payload = await response.json();
    detail = typeof payload.detail === 'string' ? payload.detail : '';
  } catch { /* La API puede responder sin JSON. */ }
  return new Error(detail || `La API respondió con estado ${response.status}.`);
}

function Icon({ name, size = 18 }) {
  const common = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };
  const paths = {
    grid: <><rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/></>,
    scan: <><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><circle cx="12" cy="11" r="3"/><path d="M7.5 18c.8-2 2.2-3 4.5-3s3.7 1 4.5 3"/></>,
    image: <><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9" r="1.5"/><path d="m21 15-5-5L5 20"/></>,
    camera: <><path d="M14 5h-4L8 7H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3.5"/></>,
    settings: <><circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.2.9-1.2 2.1-1.4-.5a8 8 0 0 1-1.7 1l-.2 1.5h-2.4l-.2-1.5a8 8 0 0 1-1.8-1l-1.4.5-1.2-2.1 1.2-.9a8 8 0 0 1 0-2l-1.2-.9 1.2-2.1 1.4.5a8 8 0 0 1 1.8-1l.2-1.5h2.4l.2 1.5a8 8 0 0 1 1.7 1l1.4-.5 1.2 2.1-1.2.9a8 8 0 0 1-.1 2z" transform="translate(-1 -1) scale(1.08)"/></>,
    upload: <><path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5"/><path d="M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4"/></>,
    arrow: <><path d="M7 17 17 7M7 7h10v10"/></>,
    play: <path d="m9 6 10 6-10 6z" fill="currentColor" stroke="none"/>,
    close: <><path d="m18 6-12 12M6 6l12 12"/></>,
    chevron: <path d="m9 18 6-6-6-6"/>,
    check: <path d="m5 12 4 4L19 6"/>,
    bolt: <path d="m13 2-3 8h7l-6 12 2-9H6z"/>,
  };
  return <svg {...common}>{paths[name] || paths.scan}</svg>;
}

function App() {
  const [mode, setMode] = useState('image');
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [apiOnline, setApiOnline] = useState(false);
  const [cameraOn, setCameraOn] = useState(false);
  const [liveCount, setLiveCount] = useState(0);
  const [elapsed, setElapsed] = useState('00:00');
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const timerRef = useRef(null);
  const busyFrameRef = useRef(false);
  const liveCanvas = useRef(null);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
    if (streamRef.current) streamRef.current.getTracks().forEach(track => track.stop());
    clearInterval(timerRef.current);
  }, [preview]);

  const chooseFile = selected => {
    if (!selected) return;
    const supportedImage = /\.(jpe?g|png|webp)$/i.test(selected.name)
      || ['image/jpeg', 'image/png', 'image/webp'].includes(selected.type);
    if (!supportedImage) {
      setError('Formato no compatible. Sube una imagen JPG, PNG o WEBP.');
      return;
    }
    setError(''); setResult(null); setFile(selected); setPreview(URL.createObjectURL(selected));
  };

  const analyzeImage = async () => {
    if (!file) return;
    setBusy(true); setError('');
    try {
      const body = new FormData(); body.append('file', file);
      const response = await fetch(`${API}${IMAGE_ENDPOINT}`, { method: 'POST', body });
      if (!response.ok) throw await responseError(response);
      const data = await response.json();
      setApiOnline(true);
      setResult(data);
    } catch (e) { setError(`${e.message} Verifica la URL y el endpoint del backend.`); }
    finally { setBusy(false); }
  };

  const stopCamera = () => {
    if (streamRef.current) streamRef.current.getTracks().forEach(track => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    clearInterval(timerRef.current); setCameraOn(false);
  };

  const startCamera = async () => {
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      setCameraOn(true); setLiveCount(0);
      const started = Date.now();
      timerRef.current = setInterval(async () => {
        const seconds = Math.floor((Date.now() - started) / 1000);
        setElapsed(`${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`);
        if (busyFrameRef.current || !videoRef.current || videoRef.current.readyState < 2) return;
        busyFrameRef.current = true;
        try {
          const canvas = liveCanvas.current; const video = videoRef.current;
          canvas.width = video.videoWidth; canvas.height = video.videoHeight;
          canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
          const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.78));
          if (!blob) return;
          const body = new FormData(); body.append('file', blob, 'frame.jpg');
          const response = await fetch(`${API}${FRAME_ENDPOINT}`, { method: 'POST', body });
          if (!response.ok) throw await responseError(response);
          const data = await response.json();
          setApiOnline(true);
          setLiveCount(data.count ?? data.faces?.length ?? data.detections?.length ?? 0);
        } catch (e) { setError(`${e.message} Revisa el endpoint para fotogramas en vivo.`); stopCamera(); }
        finally { busyFrameRef.current = false; }
      }, 900);
    } catch (e) { setError(e.name === 'NotAllowedError' ? 'Permite el acceso a la cámara desde el navegador para iniciar.' : 'No se pudo iniciar la cámara. Comprueba que esté conectada y disponible.'); }
  };

  const detections = result?.count ?? result?.faces?.length ?? result?.detections?.length ?? 0;
  const resultImage = result?.image_url || result?.annotated_image || result?.result_image;
  const displayedImage = resultImage ? (resultImage.startsWith('data:') || resultImage.startsWith('http') ? resultImage : `${API}${resultImage}`) : preview;

  return <div className="app-shell">
    <aside className="sidebar">
      <a className="brand" href="#inicio"><span className="brand-mark"><span/><span/><span/><span/></span><span className="brand-name">vision<span>studio</span><small>COMPUTER VISION LAB</small></span></a>
      <div className="side-label">WORKSPACE</div>
      <nav className="nav-list">
        <button className="nav-item active"><Icon name="grid"/><span>Overview</span><i/></button>
        <button className={`nav-item ${mode === 'image' ? 'selected' : ''}`} onClick={() => setMode('image')}><Icon name="image"/><span>Image analysis</span></button>
        <button className={`nav-item ${mode === 'live' ? 'selected' : ''}`} onClick={() => setMode('live')}><Icon name="camera"/><span>Live detection</span><span className="nav-new">LIVE</span></button>
      </nav>
      <div className="sidebar-bottom"><div className="side-label">SYSTEM</div><div className="system-card"><span className="system-dot"/><span><b>Detection engine</b><small>Haar cascade · Ready</small></span><span className="system-spark">↗</span></div><button className="nav-item settings"><Icon name="settings"/><span>Settings</span></button><div className="profile"><div className="avatar">VS</div><span><b>Vision Studio</b><small>Personal workspace</small></span><span className="profile-dots">•••</span></div></div>
    </aside>

    <main className="main-area" id="inicio">
      <header className="topbar"><div className="breadcrumb">Workspace <Icon name="chevron" size={14}/> <span>Computer vision</span></div><div className="topbar-right"><span className={`api-status ${apiOnline ? 'online' : ''}`}><i/> {apiOnline ? 'API connected' : 'API unverified'}</span><span className="top-sep"/><span className="mono-date">DEC 01, 2026</span><div className="mini-avatar">A</div></div></header>
      <div className="content">
        <section className="welcome-row"><div><div className="eyebrow"><span className="eyebrow-line"/> COMPUTER VISION / FACE DETECTION</div><h1>See beyond<br/><span>the frame.</span></h1><p className="intro">Detect and analyze faces with precision.<br/>Choose an image or start a live session.</p></div><div className="welcome-meta"><div className="meta-icon"><Icon name="bolt" size={17}/></div><div><span>POWERED BY</span><b>OpenCV · Haar Cascade</b></div><span className="meta-live"><i/> ONLINE</span></div></section>
        <section className="workspace-card">
          <div className="workspace-head"><div className="tabs"><button className={mode === 'image' ? 'tab active' : 'tab'} onClick={() => { setMode('image'); setError(''); }}><Icon name="image" size={16}/> Image analysis</button><button className={mode === 'live' ? 'tab active' : 'tab'} onClick={() => { setMode('live'); setError(''); }}><Icon name="camera" size={16}/> Live detection <span className="live-pill">LIVE</span></button></div><span className="session-id">SESSION <b>VS—0248</b></span></div>
          <div className="workspace-body">
            <div className="visual-stage">
              <div className="stage-top"><span className="stage-label"><i className={mode === 'live' && cameraOn ? 'pulse-dot' : ''}/>{mode === 'image' ? 'IMAGE INPUT' : 'CAMERA FEED'}</span><span className="stage-resolution">{mode === 'image' ? (file ? `${(file.size / 1024).toFixed(0)} KB` : 'INPUT · JPG / PNG / WEBP') : cameraOn ? `LIVE · ${elapsed}` : 'CAMERA · STANDBY'}</span></div>
              {mode === 'image' ? <div className={`image-view ${displayedImage ? 'has-image' : ''}`} onDragOver={e => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={e => { e.preventDefault(); setDragging(false); chooseFile(e.dataTransfer.files[0]); }}>
                {displayedImage ? <><img className="preview-image" src={displayedImage} alt="Imagen analizada"/><div className="image-vignette"/><div className="scan-corners"><i/><i/><i/><i/></div>{result?.faces?.map((face, i) => <div className="face-box" key={i} style={{ left: `${face.x ?? 20}%`, top: `${face.y ?? 18}%`, width: `${face.width ?? face.w ?? 24}%`, height: `${face.height ?? face.h ?? 35}%` }}><span>FACE 0{i + 1}</span></div>)}<span className="image-chip"><Icon name="scan" size={14}/>{result ? `${detections} FACE${detections === 1 ? '' : 'S'} DETECTED` : 'PREVIEW'}</span></> : <button className={`dropzone ${dragging ? 'dragging' : ''}`} onClick={() => inputRef.current?.click()}><span className="upload-icon"><Icon name="upload" size={20}/></span><b>Drop your image here</b><span>or <em>browse files</em> from your device</span><small>JPG, PNG, WEBP <i/> UP TO 20 MB</small><span className="drop-orbit orbit-one"/><span className="drop-orbit orbit-two"/></button>}
                <input ref={inputRef} hidden type="file" accept="image/*" onChange={e => chooseFile(e.target.files?.[0])}/>
                {displayedImage && <button className="replace-button" onClick={() => inputRef.current?.click()}>Replace image <Icon name="arrow" size={14}/></button>}
              </div> : <div className={`camera-view ${cameraOn ? 'is-live' : ''}`}>
                <video ref={videoRef} autoPlay playsInline muted className={cameraOn ? '' : 'hidden-video'}/><canvas ref={liveCanvas} className="hidden-video"/>
                {cameraOn ? <><div className="camera-overlay"><i/><i/><i/><i/></div><div className="camera-status"><i className="pulse-dot"/> REC <b>{elapsed}</b></div><div className="live-count"><span>FACES IN FRAME</span><b>{String(liveCount).padStart(2, '0')}</b></div></> : <div className="camera-placeholder"><div className="camera-orb"><Icon name="camera" size={27}/><span/></div><b>Your camera, in real time.</b><span>Start a live session to detect faces as they appear.</span><button className="start-camera" onClick={startCamera}><Icon name="play" size={15}/> Start camera</button></div>}
              </div>}
              <div className="stage-foot"><span><span className="stage-foot-mark"/> {mode === 'image' ? (file ? file.name : 'NO IMAGE SELECTED') : 'LOCAL CAMERA'}</span><span>{mode === 'image' ? (file ? 'READY TO ANALYZE' : 'AWAITING INPUT') : cameraOn ? 'STREAM ACTIVE' : 'NO ACTIVE STREAM'}</span></div>
            </div>
            <aside className="analysis-panel"><div className="panel-heading"><div><span className="eyebrow-small">ANALYSIS</span><h2>{mode === 'image' ? 'Detection report' : 'Live monitor'}</h2></div><button className="more-button" aria-label="Más opciones">···</button></div>
              {mode === 'image' ? <><div className="metric-card"><div className="metric-top"><span>FACES DETECTED</span><span className="metric-icon"><Icon name="scan" size={16}/></span></div><div className="metric-value">{result ? String(detections).padStart(2, '0') : '—'}<small>{result ? 'faces' : 'awaiting scan'}</small></div><div className="metric-foot"><span className="metric-indicator"><i/>{result ? 'Analysis complete' : 'Ready to analyze'}</span><span>{result ? 'JUST NOW' : '—'}</span></div></div><div className="report-details"><div className="detail-row"><span>Detection model</span><b>Haar cascade</b></div><div className="detail-row"><span>Processing mode</span><b>Image scan</b></div><div className="detail-row"><span>Confidence</span><b>{result?.confidence ? `${Math.round(result.confidence * 100)}%` : '—'}</b></div><div className="detail-row"><span>Image dimensions</span><b>{result?.width && result?.height ? `${result.width} × ${result.height}` : '—'}</b></div></div><div className="tip-card"><span className="tip-spark">✳</span><span><b>Better results</b><small>Use a well-lit, front-facing photo for the most accurate detection.</small></span></div>{file && <button className="analyze-button" disabled={busy} onClick={analyzeImage}>{busy ? <span className="spinner"/> : <Icon name="scan" size={17}/>} {busy ? 'Analyzing image…' : result ? 'Analyze again' : 'Analyze image'}<Icon name="arrow" size={16}/></button>}</> : <><div className="metric-card live-metric"><div className="metric-top"><span>FACES IN FRAME</span><span className="metric-icon"><Icon name="scan" size={16}/></span></div><div className="metric-value">{cameraOn ? String(liveCount).padStart(2, '0') : '—'}<small>{cameraOn ? 'detected' : 'awaiting camera'}</small></div><div className="metric-foot"><span className="metric-indicator"><i className={cameraOn ? 'green' : ''}/>{cameraOn ? 'Monitoring live' : 'Camera is idle'}</span><span>{cameraOn ? elapsed : '—'}</span></div></div><div className="report-details"><div className="detail-row"><span>Detection model</span><b>Haar cascade</b></div><div className="detail-row"><span>Capture source</span><b>Device camera</b></div><div className="detail-row"><span>Frame interval</span><b>900 ms</b></div><div className="detail-row"><span>Session duration</span><b>{cameraOn ? elapsed : '—'}</b></div></div><div className="tip-card"><span className="tip-spark">✳</span><span><b>Camera access</b><small>Your browser will ask for camera permission when you start a session.</small></span></div><button className={`analyze-button ${cameraOn ? 'stop-button' : ''}`} onClick={cameraOn ? stopCamera : startCamera}><Icon name={cameraOn ? 'close' : 'play'} size={17}/>{cameraOn ? 'End live session' : 'Start live detection'}<Icon name="arrow" size={16}/></button></>}
            </aside>
          </div>
        </section>
        <footer className="page-footer"><span>VISION STUDIO <i>·</i> BUILT FOR CLARITY</span><span><i/> ALL SYSTEMS OPERATIONAL</span></footer>
        {error && <div className="toast" role="alert"><span className="toast-icon">!</span>{error}<button onClick={() => setError('')} aria-label="Cerrar"><Icon name="close" size={15}/></button></div>}
      </div>
    </main>
  </div>;
}

export default App;
