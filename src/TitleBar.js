import React from 'react';

export default function TitleBar({ sshConnected, activeProfile }) {
  return (
    <div style={{
      height: 42,
      background: 'linear-gradient(to bottom, #1a1a2e, #111122)',
      borderBottom: '2px solid #2a2a4a',
      display: 'flex',
      alignItems: 'center',
      padding: '0 16px',
      WebkitAppRegion: 'drag',
      flexShrink: 0,
      zIndex: 100,
    }}>
      {/* Grass block icon */}
      <div style={{ display:'flex', alignItems:'center', gap: 10 }}>
        <div style={{
          width: 22, height: 22,
          background: 'linear-gradient(to bottom, #5d9e3c 40%, #866043 40%)',
          border: '1px solid rgba(0,0,0,0.5)',
          imageRendering: 'pixelated',
          flexShrink: 0,
        }} />
        <span style={{
          fontFamily: 'Oxanium, sans-serif',
          fontWeight: 800,
          fontSize: 15,
          letterSpacing: 3,
          color: '#e0e0e0',
          textShadow: '1px 1px 0 #000, 2px 2px 0 rgba(0,0,0,0.5)',
        }}>
          MC <span style={{ color: '#4a90d9' }}>DASHBOARD</span>
        </span>
      </div>

      <div style={{ flex: 1 }} />

      {/* Profile pill */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 6,
        background: 'rgba(0,0,0,0.3)',
        border: '1px solid #2a2a4a',
        padding: '3px 10px',
        marginRight: 12,
        fontSize: 11,
        fontWeight: 700,
        letterSpacing: 1,
        color: '#aad4ff',
        WebkitAppRegion: 'no-drag',
      }}>
        PROFILE {activeProfile ? activeProfile.toUpperCase() : 'DEFAULT'}
      </div>

      {/* SSH status pill */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 6,
        background: 'rgba(0,0,0,0.3)',
        border: '1px solid #2a2a4a',
        padding: '3px 10px',
        marginRight: 12,
        fontSize: 11,
        fontWeight: 700,
        letterSpacing: 1,
        color: sshConnected ? '#7acc54' : '#888',
        WebkitAppRegion: 'no-drag',
      }}>
        <div className={`status-dot ${sshConnected ? 'online' : 'offline'}`} style={{ width:7, height:7 }} />
        SSH {sshConnected ? 'CONNECTED' : 'DISCONNECTED'}
      </div>

      {/* Window controls */}
      <div style={{ display:'flex', gap:6, WebkitAppRegion:'no-drag' }}>
        {[
          { action: () => window.electron.minimize(), color: '#f5c518', label:'─' },
          { action: () => window.electron.maximize(), color: '#5aaa3c', label:'□' },
          { action: () => window.electron.close(),   color: '#c0392b', label:'✕' },
        ].map(({ action, color, label }) => (
          <button key={label} onClick={action} style={{
            width: 16, height: 16, borderRadius: '50%',
            background: color, border: 'none', cursor: 'pointer',
            display: 'flex', alignItems:'center', justifyContent:'center',
            fontSize: 9, color: 'rgba(0,0,0,0.6)', fontWeight: 'bold',
          }}>{label}</button>
        ))}
      </div>
    </div>
  );
}
