import React from 'react';

// Large custom SVG icons for the three featured pages
function IconOverview() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="7" height="7" rx="1"/>
      <rect x="14" y="3" width="7" height="7" rx="1"/>
      <rect x="3" y="14" width="7" height="7" rx="1"/>
      <rect x="14" y="14" width="7" height="7" rx="1"/>
    </svg>
  );
}

function IconServer() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="3" width="20" height="5" rx="1"/>
      <rect x="2" y="10" width="20" height="5" rx="1"/>
      <rect x="2" y="17" width="20" height="5" rx="1"/>
      <circle cx="6" cy="5.5" r="0.8" fill="currentColor"/>
      <circle cx="6" cy="12.5" r="0.8" fill="currentColor"/>
      <circle cx="6" cy="19.5" r="0.8" fill="currentColor"/>
      <line x1="10" y1="5.5" x2="18" y2="5.5"/>
      <line x1="10" y1="12.5" x2="18" y2="12.5"/>
      <line x1="10" y1="19.5" x2="15" y2="19.5"/>
    </svg>
  );
}

function IconVM() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="4" width="20" height="14" rx="2"/>
      <path d="M8 20h8M12 18v2"/>
      <path d="M7 9l3 3-3 3"/>
      <line x1="13" y1="12" x2="17" y2="12"/>
    </svg>
  );
}

function IconBackup() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/>
      <polyline points="7 10 12 15 17 10"/>
      <line x1="12" y1="15" x2="12" y2="3"/>
    </svg>
  );
}

function IconMods() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 002 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z"/>
      <polyline points="3.27 6.96 12 12.01 20.73 6.96"/>
      <line x1="12" y1="22.08" x2="12" y2="12"/>
    </svg>
  );
}

function IconFiles() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/>
      <polyline points="14 2 14 8 20 8"/>
      <line x1="16" y1="13" x2="8" y2="13"/>
      <line x1="16" y1="17" x2="8" y2="17"/>
      <polyline points="10 9 9 9 8 9"/>
    </svg>
  );
}

function IconSettings() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3"/>
      <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/>
    </svg>
  );
}

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview',       Icon: IconOverview, large: true },
  { id: 'server',   label: 'Server Control', Icon: IconServer,   large: true },
  { id: 'vm',       label: 'VM Control',     Icon: IconVM,       large: false },
  { id: 'backup',   label: 'Backup',         Icon: IconBackup,   large: false },
  { id: 'mods',     label: 'Mods',           Icon: IconMods,     large: false },
  { id: 'configs',  label: 'Server Files',   Icon: IconFiles,    large: false },
  { id: 'settings', label: 'Settings',       Icon: IconSettings, large: true },
];

export default function Sidebar({ active, onNav, sshConnected, onSSHToggle, sshLoading }) {
  return (
    <div style={{
      width: 210,
      background: 'linear-gradient(to bottom, #0e0e1e, #0a0a18)',
      borderRight: '2px solid #2a2a4a',
      display: 'flex',
      flexDirection: 'column',
      padding: '12px 0',
      flexShrink: 0,
    }}>
      <div style={{ padding:'0 14px 10px', fontSize:10, letterSpacing:2, color:'#333', fontWeight:700, textTransform:'uppercase' }}>
        Navigation
      </div>

      {NAV_ITEMS.map(({ id, label, Icon, large }) => {
        const isActive = active === id;
        return (
          <button
            key={id}
            onClick={() => onNav(id)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 11,
              padding: large ? '12px 16px' : '9px 16px',
              background: isActive
                ? 'linear-gradient(to right, rgba(74,144,217,0.18), rgba(74,144,217,0.06))'
                : 'transparent',
              borderLeft: `3px solid ${isActive ? '#4a90d9' : 'transparent'}`,
              borderTop: 'none', borderRight: 'none', borderBottom: 'none',
              color: isActive ? '#7ab8e8' : '#666',
              cursor: 'pointer',
              fontFamily: 'Oxanium, sans-serif',
              fontWeight: 700,
              fontSize: large ? 13.5 : 12.5,
              letterSpacing: 0.4,
              textAlign: 'left',
              width: '100%',
              transition: 'all 0.12s',
              borderTop: id === 'settings' ? '1px solid #1a1a2e' : 'none',
              marginTop: id === 'settings' ? 4 : 0,
            }}
          >
            <span style={{
              flexShrink: 0,
              width: 26,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              opacity: isActive ? 1 : 0.6,
              filter: isActive ? 'drop-shadow(0 0 4px rgba(74,144,217,0.6))' : 'none',
              transition: 'all 0.12s',
            }}>
              <Icon />
            </span>
            <span style={{ textShadow: isActive ? '0 0 12px rgba(74,144,217,0.4)' : 'none' }}>
              {label}
            </span>
          </button>
        );
      })}

      <div style={{ flex: 1 }} />

      {/* SSH panel */}
      <div style={{ padding:'0 12px 8px' }}>
        <div style={{
          background: '#060610',
          border: '2px solid',
          borderColor: '#2a2a4a #111128 #111128 #2a2a4a',
          padding: '11px 12px',
        }}>
          <div style={{ fontSize:9, letterSpacing:2, color:'#333', fontWeight:700, marginBottom:7, textTransform:'uppercase' }}>
            SSH
          </div>
          <div style={{ display:'flex', alignItems:'center', gap:7, marginBottom:9 }}>
            <div className={`status-dot ${sshConnected ? 'online' : 'offline'}`} />
            <span style={{ fontSize:12, fontWeight:700, color: sshConnected ? '#7acc54' : '#666' }}>
              {sshConnected ? 'Connected' : 'Disconnected'}
            </span>
          </div>
          <button
            className={`mc-btn ${sshConnected ? 'mc-btn-red' : 'mc-btn-green'}`}
            style={{ width:'100%', fontSize:11, padding:'6px 10px' }}
            onClick={onSSHToggle}
            disabled={sshLoading}
          >
            {sshLoading ? '...' : sshConnected ? 'Disconnect' : 'Connect'}
          </button>
        </div>
      </div>
    </div>
  );
}