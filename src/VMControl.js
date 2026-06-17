import React, { useState, useEffect, useCallback } from 'react';
import { useToast } from './ToastContext';

function InfoRow({ label, value, color }) {
  return (
    <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center',
      padding:'10px 0', borderBottom:'1px solid #1a1a2e' }}>
      <span style={{ fontSize:11, fontWeight:700, letterSpacing:1.5, color:'#555', textTransform:'uppercase' }}>{label}</span>
      <span style={{ fontFamily:'VT323, monospace', fontSize:18, color: color || '#c0d8f0' }}>{value || '—'}</span>
    </div>
  );
}

const STATE_COLORS = {
  RUNNING:      '#7acc54',
  STOPPED:      '#c0392b',
  STOPPING:     '#f39c12',
  STARTING:     '#f39c12',
  PROVISIONING: '#4a90d9',
  TERMINATED:   '#555',
};

export default function VMControl({ cfg }) {
  const toast = useToast();
  const [vmInfo, setVmInfo]   = useState(null);
  const [loading, setLoading] = useState(false);
  const [acting, setActing]   = useState('');

  const configured = !!(cfg.ociRegion && cfg.ociInstanceId);

  const refresh = useCallback(async () => {
    if (!configured) return;
    setLoading(true);
    const r = await window.electron.vmStatus();
    setLoading(false);
    if (r.ok) setVmInfo(r);
    else toast('OCI error: ' + r.error, 'error');
  }, [configured, toast]);

  useEffect(() => { refresh(); }, []);

  const doAction = async (action) => {
    setActing(action);
    const r = await window.electron.vmAction(action);
    setActing('');
    if (r.ok) {
      toast(`VM ${action} sent — new state: ${r.state}`, 'success');
      setTimeout(refresh, 3000);
    } else {
      toast('OCI error: ' + r.error, 'error');
    }
  };

  const stateColor = vmInfo ? (STATE_COLORS[vmInfo.state] || '#888') : '#555';
  const isRunning  = vmInfo?.state === 'RUNNING';
  const isStopped  = vmInfo?.state === 'STOPPED';

  return (
    <div style={{ padding:28, overflowY:'auto', height:'100%' }}>
      <div style={{ marginBottom:28 }}>
        <h1 style={{ fontWeight:800, fontSize:22, letterSpacing:3, textTransform:'uppercase', textShadow:'2px 2px 0 #000' }}>
          VM Control
        </h1>
        <p style={{ color:'#555', fontSize:13, marginTop:4 }}>Oracle Cloud Infrastructure instance management</p>
      </div>

      {!configured && (
        <div style={{ padding:'16px 20px', background:'rgba(243,156,18,0.08)', border:'2px solid #8a6008',
          marginBottom:20, fontSize:13, color:'#f5c518' }}>
          ⚠ OCI credentials not configured. Fill in the Oracle Cloud section in Settings to enable VM controls.
        </div>
      )}

      {/* Status card */}
      <div className="mc-panel" style={{ padding:'22px 24px', marginBottom:20 }}>
        <div className="mc-section-title">Instance Status</div>
        <div style={{ display:'flex', alignItems:'center', gap:20, marginBottom:22 }}>
          {/* Animated state block */}
          <div style={{
            width:64, height:64, flexShrink:0,
            background: isRunning
              ? 'linear-gradient(135deg, #5aaa3c, #3d7d28)'
              : isStopped
                ? 'linear-gradient(135deg, #555, #333)'
                : 'linear-gradient(135deg, #c08010, #8a5a08)',
            border:'2px solid rgba(0,0,0,0.5)',
            display:'flex', alignItems:'center', justifyContent:'center', fontSize:30,
            boxShadow: isRunning ? '0 0 24px rgba(90,170,60,0.4)' : 'none',
            transition:'all 0.4s',
          }}>
            {isRunning ? '▶' : isStopped ? '■' : '…'}
          </div>
          <div>
            <div style={{
              fontFamily:'VT323, monospace', fontSize:34, letterSpacing:2,
              color: stateColor,
              textShadow: isRunning ? `0 0 14px ${stateColor}66` : 'none',
              transition:'color 0.3s',
            }}>
              {vmInfo ? vmInfo.state : configured ? 'LOADING...' : 'NOT CONFIGURED'}
            </div>
            <div style={{ color:'#555', fontSize:12, marginTop:2 }}>
              {vmInfo?.displayName || cfg.ociInstanceId?.slice(0,30) || 'No instance ID set'}
            </div>
          </div>
          <div style={{ marginLeft:'auto' }}>
            <button className="mc-btn mc-btn-blue" onClick={refresh}
              disabled={loading || !configured} style={{ fontSize:12 }}>
              {loading ? '...' : '↻ Refresh'}
            </button>
          </div>
        </div>

        {/* Action buttons */}
        <div style={{ display:'flex', gap:12, flexWrap:'wrap' }}>
          <button className="mc-btn mc-btn-green" onClick={() => doAction('start')}
            disabled={!!acting || !configured || isRunning}>
            {acting === 'start' ? <><span className="spin" style={{marginRight:8}}/>Starting...</> : '▶ Start'}
          </button>
          <button className="mc-btn mc-btn-yellow" onClick={() => doAction('reboot')}
            disabled={!!acting || !configured || !isRunning}>
            {acting === 'reboot' ? <><span className="spin" style={{marginRight:8}}/>Rebooting...</> : '⟳ Reboot'}
          </button>
          <button className="mc-btn mc-btn-red" onClick={() => doAction('stop')}
            disabled={!!acting || !configured || !isRunning}>
            {acting === 'stop' ? <><span className="spin" style={{marginRight:8}}/>Stopping...</> : '■ Stop'}
          </button>
          <div style={{ flex:1 }} />
          <button className="mc-btn mc-btn-gray" onClick={() => doAction('force-reboot')}
            disabled={!!acting || !configured} style={{ opacity:0.7, fontSize:11 }}>
            ⚠ Force Reboot
          </button>
          <button className="mc-btn mc-btn-gray" onClick={() => doAction('force-stop')}
            disabled={!!acting || !configured} style={{ opacity:0.7, fontSize:11 }}>
            ⚠ Force Stop
          </button>
        </div>
      </div>

      {/* Instance details */}
      <div className="mc-panel" style={{ padding:'20px 24px' }}>
        <div className="mc-section-title">Instance Details</div>
        <InfoRow label="Display Name" value={vmInfo?.displayName} />
        <InfoRow label="Shape"        value={vmInfo?.shape} color="#4a90d9" />
        <InfoRow label="Region"       value={vmInfo?.region || cfg.ociRegion} />
        <InfoRow label="Public IP"    value={cfg.vmIp} color="#7acc54" />
        <InfoRow label="Instance OCID"
          value={cfg.ociInstanceId ? cfg.ociInstanceId.slice(0,36) + '…' : null}
          color="#888" />
        <InfoRow label="State"        value={vmInfo?.state} color={stateColor} />
      </div>
    </div>
  );
}