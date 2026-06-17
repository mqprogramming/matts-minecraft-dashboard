import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useToast } from './ToastContext';

const QUICK_CMDS = [
  { label:'List Players', cmd:'list' },
  { label:'Say...',       cmd:'say ',  prompt: true },
  { label:'Stop',         cmd:'stop',  danger: true },
];

export default function ServerControl({ cfg, sshConnected }) {
  const toast = useToast();
  const [running, setRunning]   = useState(null);
  const [logs, setLogs]         = useState('');
  const [busy, setBusy]         = useState('');
  const [input, setInput]       = useState('');
  const [cmdHistory, setCmdHistory] = useState([]);
  const [histIdx, setHistIdx]   = useState(-1);
  const logEndRef = useRef(null);

  const checkStatus = useCallback(async () => {
    if (!sshConnected) return;
    const r = await window.electron.mcStatus(cfg);
    if (r.ok) setRunning(r.running);
  }, [cfg, sshConnected]);

  const fetchLogs = useCallback(async () => {
    if (!sshConnected) return;
    const r = await window.electron.mcLogs(cfg);
    if (r.ok) setLogs(r.stdout);
  }, [cfg, sshConnected]);

  useEffect(() => { checkStatus(); fetchLogs(); }, []);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior:'smooth' });
  }, [logs]);

  const action = async (type) => {
    if (!sshConnected) { toast('Connect SSH first', 'warning'); return; }
    setBusy(type);
    let r;
    if (type === 'start')   r = await window.electron.mcStart(cfg);
    if (type === 'stop')    r = await window.electron.mcStop(cfg);
    if (type === 'restart') r = await window.electron.mcRestart(cfg);
    setBusy('');
    if (r.ok) {
      toast(`Server ${type} command sent!`, 'success');
      setTimeout(() => { checkStatus(); fetchLogs(); }, type === 'restart' ? 12000 : 4000);
    } else {
      toast(`Error: ${r.error}`, 'error');
    }
  };

  const sendCmd = async (cmd) => {
    const trimmed = (cmd || input).trim();
    if (!trimmed) return;
    if (!sshConnected) { toast('Connect SSH first', 'warning'); return; }
    setCmdHistory(h => [trimmed, ...h.slice(0, 49)]);
    setHistIdx(-1);
    setInput('');
    const r = await window.electron.mcCommand(cfg, trimmed);
    if (r.ok) {
      toast(`Sent: ${trimmed}`, 'success');
      setTimeout(fetchLogs, 1500);
    } else {
      toast('Command failed: ' + r.error, 'error');
    }
  };

  const onKeyDown = (e) => {
    if (e.key === 'Enter') { sendCmd(); return; }
    if (e.key === 'ArrowUp') {
      const ni = Math.min(histIdx + 1, cmdHistory.length - 1);
      setHistIdx(ni); setInput(cmdHistory[ni] || '');
    }
    if (e.key === 'ArrowDown') {
      const ni = Math.max(histIdx - 1, -1);
      setHistIdx(ni); setInput(ni === -1 ? '' : cmdHistory[ni]);
    }
  };

  const logLines = logs ? logs.split('\n') : [];

  return (
    <div style={{ padding:28, display:'flex', flexDirection:'column', height:'100%', overflow:'hidden' }}>
      <div style={{ marginBottom:20, flexShrink:0 }}>
        <h1 style={{ fontWeight:800, fontSize:22, letterSpacing:3, textTransform:'uppercase', textShadow:'2px 2px 0 #000' }}>
          Server Control
        </h1>
        <p style={{ color:'#555', fontSize:13, marginTop:4 }}>Manage the Minecraft server process via screen</p>
      </div>

      {/* Status + controls */}
      <div className="mc-panel" style={{ padding:'18px 22px', marginBottom:16, flexShrink:0 }}>
        <div style={{ display:'flex', alignItems:'center', gap:16, marginBottom:16 }}>
          <div style={{
            width:48, height:48, flexShrink:0,
            background: running ? 'linear-gradient(135deg, #5aaa3c, #3d7d28)' : running === false ? 'linear-gradient(135deg, #888, #444)' : '#222',
            border:'2px solid rgba(0,0,0,0.4)',
            display:'flex', alignItems:'center', justifyContent:'center', fontSize:22,
            boxShadow: running ? '0 0 18px rgba(90,170,60,0.5)' : 'none',
          }}>
            {running ? '▶' : running === false ? '■' : '?'}
          </div>
          <div>
            <div style={{
              fontFamily:'VT323, monospace', fontSize:26, letterSpacing:1,
              color: running ? '#7acc54' : running === false ? '#c0392b' : '#888',
            }}>
              {running === null ? 'UNKNOWN' : running ? 'RUNNING' : 'STOPPED'}
            </div>
            <div style={{ color:'#555', fontSize:12 }}>
              Screen: <span style={{ color:'#4a90d9' }}>{cfg.screenName || 'minecraft'}</span>
            </div>
          </div>
          <div style={{ marginLeft:'auto' }}>
            <button className="mc-btn mc-btn-blue" onClick={() => { checkStatus(); fetchLogs(); }} style={{ fontSize:12 }}>
              ↻ Refresh
            </button>
          </div>
        </div>

        <div style={{ display:'flex', gap:10 }}>
          <button className="mc-btn mc-btn-green"  onClick={() => action('start')}   disabled={!!busy || !sshConnected}>
            {busy === 'start'   ? <><span className="spin" />Starting...</>   : '▶ Start'}
          </button>
          <button className="mc-btn mc-btn-yellow" onClick={() => action('restart')} disabled={!!busy || !sshConnected}>
            {busy === 'restart' ? <><span className="spin" />Restarting...</> : '⟳ Restart'}
          </button>
          <button className="mc-btn mc-btn-red"    onClick={() => action('stop')}    disabled={!!busy || !sshConnected}>
            {busy === 'stop'    ? <><span className="spin" />Stopping...</>   : '■ Stop'}
          </button>
        </div>
      </div>

      {/* Logs panel — takes remaining height */}
      <div className="mc-panel" style={{ padding:'16px 20px', flex:1, display:'flex', flexDirection:'column', overflow:'hidden' }}>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:10, flexShrink:0 }}>
          <div className="mc-section-title" style={{ margin:0 }}>Server Log</div>
          <button className="mc-btn mc-btn-gray" onClick={fetchLogs} disabled={!sshConnected} style={{ fontSize:11, padding:'4px 10px' }}>
            ↻ Refresh
          </button>
        </div>

        {/* Log output */}
        <div style={{
          flex:1, background:'#030306', border:'2px solid #1a1a3a',
          padding:'10px 12px', overflowY:'auto', minHeight:0,
          fontFamily:'VT323, monospace', fontSize:14, lineHeight:1.7, color:'#7aab78',
        }}>
          {logLines.length ? logLines.map((line, i) => {
            const c = line.includes('ERROR') || line.includes('Exception') ? '#e05a4a'
                    : line.includes('WARN')    ? '#f5c518'
                    : line.includes('joined') || line.includes('Done') ? '#7acc54'
                    : '#7aab78';
            return <div key={i} style={{ color:c }}>{line || '\u00a0'}</div>;
          }) : (
            <div style={{ color:'#333' }}>[Connect SSH and click Refresh to load logs]</div>
          )}
          <div ref={logEndRef} />
        </div>

        {/* Divider */}
        <div style={{ borderTop:'1px solid #1a1a2e', margin:'12px 0 10px', flexShrink:0 }} />

        {/* Quick command buttons */}
        <div style={{ display:'flex', gap:8, marginBottom:10, flexShrink:0 }}>
          <button className="mc-btn mc-btn-gray"
            onClick={() => sendCmd('list')}
            disabled={!sshConnected}
            style={{ fontSize:11, padding:'5px 12px' }}>
            👥 List Players
          </button>
          <button className="mc-btn mc-btn-gray"
            onClick={() => { setInput('say '); document.getElementById('console-input')?.focus(); }}
            disabled={!sshConnected}
            style={{ fontSize:11, padding:'5px 12px' }}>
            💬 Say...
          </button>
          <button className="mc-btn mc-btn-red"
            onClick={() => sendCmd('stop')}
            disabled={!sshConnected}
            style={{ fontSize:11, padding:'5px 12px', opacity:0.8 }}>
            ■ Stop
          </button>
        </div>

        {/* Command input */}
        <div style={{ display:'flex', gap:8, flexShrink:0 }}>
          <span style={{ fontFamily:'VT323, monospace', fontSize:18, color:'#4a90d9', alignSelf:'center', flexShrink:0 }}>{'>'}</span>
          <input
            id="console-input"
            className="mc-input"
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="say Hello | list | stop"
            disabled={!sshConnected}
            style={{ flex:1, fontSize:13 }}
          />
          <button className="mc-btn mc-btn-blue" onClick={() => sendCmd()}
            disabled={!sshConnected || !input.trim()} style={{ fontSize:12 }}>
            Send
          </button>
        </div>
        <div style={{ color:'#2a2a4a', fontSize:11, marginTop:5 }}>↑↓ navigate history</div>
      </div>
    </div>
  );
}