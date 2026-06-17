import React, { useState, useRef, useEffect } from 'react';
import { useToast } from './ToastContext';

const QUICK_CMDS = [
  { label:'List Players', cmd:'list' },
  { label:'Save World', cmd:'save-all' },
  { label:'Time Day', cmd:'time set day' },
  { label:'Clear Weather', cmd:'weather clear' },
  { label:'Difficulty Normal', cmd:'difficulty normal' },
  { label:'Stop', cmd:'stop' },
];

export default function Console({ cfg, sshConnected }) {
  const toast = useToast();
  const [lines, setLines] = useState([{ text:'[ Connect SSH to enable console ]', color:'#444' }]);
  const [input, setInput] = useState('');
  const [history, setHistory] = useState([]);
  const [histIdx, setHistIdx] = useState(-1);
  const endRef = useRef(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior:'smooth' }); }, [lines]);

  const append = (text, color='#7aab78') => {
    setLines(l => [...l, { text, color }]);
  };

  const send = async (cmd) => {
    if (!cmd.trim()) return;
    if (!sshConnected) { toast('Connect SSH first', 'warning'); return; }
    append('> ' + cmd, '#4a90d9');
    setHistory(h => [cmd, ...h.slice(0, 49)]);
    setHistIdx(-1);
    setInput('');
    const r = await window.electron.mcCommand(cfg, cmd);
    if (r.ok) append('✓ Command sent', '#5aaa3c');
    else append('✗ Error: ' + r.error, '#e05a4a');
  };

  const onKey = (e) => {
    if (e.key === 'Enter') { send(input); return; }
    if (e.key === 'ArrowUp') {
      const ni = Math.min(histIdx + 1, history.length - 1);
      setHistIdx(ni);
      setInput(history[ni] || '');
    }
    if (e.key === 'ArrowDown') {
      const ni = Math.max(histIdx - 1, -1);
      setHistIdx(ni);
      setInput(ni === -1 ? '' : history[ni]);
    }
  };

  return (
    <div style={{ padding:28, display:'flex', flexDirection:'column', height:'100%', overflow:'hidden' }}>
      <div style={{ marginBottom:20 }}>
        <h1 style={{ fontWeight:800, fontSize:22, letterSpacing:3, textTransform:'uppercase', textShadow:'2px 2px 0 #000' }}>
          Console
        </h1>
        <p style={{ color:'#555', fontSize:13, marginTop:4 }}>Send commands directly to the Minecraft server via screen</p>
      </div>

      {/* Quick commands */}
      <div style={{ display:'flex', gap:8, flexWrap:'wrap', marginBottom:16 }}>
        {QUICK_CMDS.map(({ label, cmd }) => (
          <button
            key={cmd}
            className={`mc-btn ${cmd === 'stop' ? 'mc-btn-red' : 'mc-btn-gray'}`}
            style={{ fontSize:11, padding:'5px 12px' }}
            onClick={() => send(cmd)}
            disabled={!sshConnected}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Output */}
      <div style={{
        flex:1, background:'#030306',
        border:'2px solid', borderColor:'#2a2a4a #1a1a3a #1a1a3a #2a2a4a',
        padding:'10px 14px', overflowY:'auto',
        fontFamily:'VT323, monospace', fontSize:15, lineHeight:1.8,
        marginBottom:12,
      }}>
        {lines.map((l, i) => (
          <div key={i} style={{ color: l.color }}>{l.text}</div>
        ))}
        <div ref={endRef} />
      </div>

      {/* Input */}
      <div style={{ display:'flex', gap:10 }}>
        <span style={{ fontFamily:'VT323, monospace', fontSize:18, color:'#4a90d9', alignSelf:'center', flexShrink:0 }}>{'>'}</span>
        <input
          className="mc-input"
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={onKey}
          placeholder="say Hello | op username | give @a diamond 64 ..."
          disabled={!sshConnected}
          style={{ flex:1 }}
        />
        <button className="mc-btn mc-btn-blue" onClick={() => send(input)} disabled={!sshConnected || !input.trim()}>
          Send
        </button>
      </div>
      <div style={{ color:'#333', fontSize:11, marginTop:6 }}>↑↓ to navigate history</div>
    </div>
  );
}
