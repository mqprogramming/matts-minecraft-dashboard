import React, { useState, useEffect, useCallback } from 'react';
import { useToast } from './ToastContext';

function StatCard({ label, value, color }) {
  return (
    <div style={{
      background: '#0a0a18', border:'2px solid', borderColor:'#3a3a5a #1a1a3a #1a1a3a #3a3a5a',
      padding:'14px 18px', flex:1,
    }}>
      <div style={{ fontSize:10, letterSpacing:2, color:'#555', fontWeight:700, textTransform:'uppercase', marginBottom:6 }}>{label}</div>
      <div style={{ fontFamily:'VT323, monospace', fontSize:28, color: color || '#e0e0e0', letterSpacing:1 }}>{value}</div>
    </div>
  );
}

function ResourceBar({ label, value, max, unit, color }) {
  const pct = max ? Math.min((value / max) * 100, 100) : 0;
  const barColor = pct > 85 ? '#c0392b' : pct > 65 ? '#f39c12' : color || '#5aaa3c';
  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{ display:'flex', justifyContent:'space-between', fontSize:11, fontWeight:700, letterSpacing:1, color:'#888', marginBottom:5 }}>
        <span>{label}</span>
        <span style={{ color: barColor, fontFamily:'VT323, monospace', fontSize:14 }}>
          {value !== null ? `${value}${unit || ''}${max ? ` / ${max}${unit||''}` : ''}` : '—'}
        </span>
      </div>
      <div style={{ height:8, background:'#111', border:'1px solid #2a2a4a' }}>
        <div style={{ height:'100%', width: pct+'%', background: barColor, transition:'width 0.6s ease' }} />
      </div>
    </div>
  );
}

export default function Overview({ cfg, sshConnected }) {
  const toast = useToast();
  const [ping, setPing] = useState(null);
  const [resources, setResources] = useState(null);
  const [mcRunning, setMcRunning] = useState(null);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      if (cfg.vmIp) {
        const p = await window.electron.mcPing(cfg.vmIp, cfg.mcPort || 25565);
        setPing(p);
      }
      if (sshConnected) {
        const [res, status] = await Promise.all([
          window.electron.serverResources(),
          window.electron.mcStatus(cfg),
        ]);
        if (res.ok) {
          const parts = {};
          res.stdout.trim().split(' ').forEach(p => {
            const [k, v] = p.split(':');
            if (k && v) parts[k] = v;
          });
          const mem = parts.MEM?.split('/').map(Number);
          const disk = parts.DISK?.split('/');
          setResources({
            cpu: parseFloat(parts.CPU) || 0,
            memUsed: mem?.[0] || 0, memTotal: mem?.[1] || 0,
            diskUsed: disk?.[0] || '?', diskTotal: disk?.[1] || '?',
          });
        }
        if (status.ok) setMcRunning(status.running);
      }
    } catch (e) { toast('Refresh error: ' + e.message, 'error'); }
    setLoading(false);
  }, [cfg, sshConnected, toast]);

  useEffect(() => { refresh(); }, []);
  useEffect(() => {
    const t = setInterval(refresh, 30000);
    return () => clearInterval(t);
  }, [refresh]);

  const serverOnline = ping?.online;

  return (
    <div style={{ padding: 28, overflowY:'auto', height:'100%' }}>
      {/* Header */}
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ fontWeight:800, fontSize:22, letterSpacing:3, textTransform:'uppercase',
          textShadow:'2px 2px 0 #000', color:'#e0e0e0' }}>Overview</h1>
        <p style={{ color:'#555', fontSize:13, marginTop:4 }}>Live status of your Oracle Cloud Minecraft server</p>
      </div>

      {/* Big status banner */}
      <div style={{
        display:'flex', alignItems:'center', gap:20, padding:'20px 24px',
        background: serverOnline ? 'rgba(58,130,40,0.12)' : 'rgba(150,30,20,0.12)',
        border: `2px solid ${serverOnline ? '#3d7d28' : '#6a1810'}`,
        marginBottom: 20,
      }}>
        {/* Animated block */}
        <div style={{
          width:48, height:48, flexShrink:0,
          background: serverOnline
            ? 'linear-gradient(135deg, #7acc54 0%, #5aaa3c 50%, #3d7d28 100%)'
            : 'linear-gradient(135deg, #888 0%, #666 50%, #444 100%)',
          border:'2px solid rgba(0,0,0,0.4)',
          display:'flex', alignItems:'center', justifyContent:'center',
          fontSize:22,
          boxShadow: serverOnline ? '0 0 20px rgba(90,170,60,0.4)' : 'none',
          transition:'all 0.5s',
        }}>
          {serverOnline ? '⬛' : '◻'}
        </div>
        <div>
          <div style={{
            fontFamily:'VT323, monospace', fontSize:26, letterSpacing:2,
            color: serverOnline ? '#7acc54' : '#c0392b',
            textShadow: serverOnline ? '0 0 10px rgba(90,170,60,0.5)' : 'none',
          }}>
            {ping === null ? 'CHECKING...' : serverOnline ? 'SERVER ONLINE' : 'SERVER OFFLINE'}
          </div>
          <div style={{ color:'#666', fontSize:13, marginTop:2 }}>
            {serverOnline ? (ping.motd || ping.version || cfg.vmIp) : `Not reachable — ${cfg.vmIp || 'IP not configured'}:${cfg.mcPort || 25565}`}
          </div>
        </div>
        <div style={{ marginLeft:'auto' }}>
          <button className="mc-btn mc-btn-blue" onClick={refresh} disabled={loading} style={{ fontSize:12 }}>
            {loading ? '...' : '↻ Refresh'}
          </button>
        </div>
      </div>

      {/* Stat cards */}
      <div style={{ display:'flex', gap:14, marginBottom:20 }}>
        <StatCard
          label="Players Online"
          value={ping?.online ? `${ping.players.online} / ${ping.players.max}` : '—'}
          color={ping?.players?.online > 0 ? '#7acc54' : '#e0e0e0'}
        />
        <StatCard
          label="MC Service"
          value={mcRunning === null ? '—' : mcRunning ? 'RUNNING' : 'STOPPED'}
          color={mcRunning ? '#7acc54' : mcRunning === false ? '#c0392b' : '#888'}
        />
        <StatCard
          label="MC Version"
          value={ping?.version || '—'}
          color="#4a90d9"
        />
        <StatCard
          label="Screen Session"
          value={cfg.screenName || 'minecraft'}
          color="#888"
        />
      </div>

      {/* Resources */}
      <div className="mc-panel" style={{ padding:'20px 24px' }}>
        <div className="mc-section-title">Server Resources</div>
        {!sshConnected && (
          <p style={{ color:'#555', fontSize:12, marginBottom:12 }}>Connect SSH to see live resource data</p>
        )}
        <ResourceBar label="CPU" value={resources?.cpu ?? null} max={100} unit="%" color="#4a90d9" />
        <ResourceBar label="Memory" value={resources?.memUsed ?? null} max={resources?.memTotal || 100} unit=" MB" color="#9b59b6" />
        <div style={{ marginBottom:14 }}>
          <div style={{ display:'flex', justifyContent:'space-between', fontSize:11, fontWeight:700, letterSpacing:1, color:'#888', marginBottom:5 }}>
            <span>Disk</span>
            <span style={{ fontFamily:'VT323, monospace', fontSize:14, color:'#f39c12' }}>
              {resources ? `${resources.diskUsed} / ${resources.diskTotal}` : '—'}
            </span>
          </div>
          <div style={{ height:8, background:'#111', border:'1px solid #2a2a4a' }}>
            <div style={{ height:'100%', width: resources ? '60%' : '0%', background:'#f39c12', transition:'width 0.6s ease' }} />
          </div>
        </div>
      </div>
    </div>
  );
}
