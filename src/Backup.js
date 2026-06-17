import React, { useState } from 'react';
import { useToast } from './ToastContext';

function Spinner() {
  return (
    <div style={{
      display: 'inline-block', width: 13, height: 13,
      border: '2px solid rgba(255,255,255,0.12)',
      borderTopColor: 'currentColor', borderRadius: '50%',
      animation: 'spin 0.7s linear infinite',
      verticalAlign: 'middle', marginRight: 8, flexShrink: 0,
    }} />
  );
}

const STEPS = [
  { key: 'save',     label: 'Saving world to disk' },
  { key: 'stop',     label: 'Stopping server & waiting for clean shutdown' },
  { key: 'compress', label: 'Compressing server directory on VM' },
  { key: 'transfer', label: 'Transferring backup to your PC' },
  { key: 'cleanup',  label: 'Deleting temporary zip from server' },
  { key: 'restart',  label: 'Restarting server' },
];

export default function Backup({ cfg, sshConnected }) {
  const toast = useToast();
  const [busy, setBusy]             = useState(false);
  const [activeStep, setActiveStep] = useState(null);
  const [doneSteps, setDoneSteps]   = useState([]);
  const [failedStep, setFailedStep] = useState(null);
  const [lastBackup, setLastBackup] = useState(null);
  const [backupInfo, setBackupInfo] = useState(null);

  const markDone = (key) => setDoneSteps(d => [...d, key]);

  const fail = (key, error) => {
    setFailedStep({ key, error });
    setActiveStep(null);
  };

  const runBackup = async () => {
    if (!sshConnected) { toast('Connect SSH first', 'warning'); return; }

    const localDir = await window.electron.backupChooseDir();
    if (!localDir) { toast('No folder selected', 'info'); return; }

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);

    setBusy(true);
    setActiveStep(null);
    setDoneSteps([]);
    setFailedStep(null);
    setBackupInfo(null);

    // Step 1 — save world
    setActiveStep('save');
    const saveResult = await window.electron.backupSaveWorld(cfg);
    if (!saveResult.ok) { fail('save', saveResult.error); setBusy(false); return; }
    markDone('save');

    // Step 2 — stop server
    setActiveStep('stop');
    const stopResult = await window.electron.backupStopServer(cfg);
    if (!stopResult.ok) { fail('stop', stopResult.error); setBusy(false); return; }
    markDone('stop');

    // Step 3 — compress
    setActiveStep('compress');
    const compressResult = await window.electron.backupCompress(cfg, timestamp);
    if (!compressResult.ok) { fail('compress', compressResult.error); setBusy(false); return; }
    markDone('compress');

    // Step 4 — transfer
    setActiveStep('transfer');
    const transferResult = await window.electron.backupTransfer(localDir, compressResult.remoteZip, timestamp);
    if (!transferResult.ok) { fail('transfer', transferResult.error); setBusy(false); return; }
    markDone('transfer');

    // Step 5 — cleanup (delete zip from server)
    setActiveStep('cleanup');
    const cleanupResult = await window.electron.backupCleanup(cfg, compressResult.remoteZip);
    if (!cleanupResult.deleted) {
      // Non-fatal — log it but continue
      toast('Warning: temporary zip may not have been deleted from server', 'warning');
    }
    markDone('cleanup');

    // Step 6 — restart
    setActiveStep('restart');
    await window.electron.backupRestart(cfg);
    markDone('restart');

    setActiveStep(null);
    setBusy(false);
    const info = { filename: transferResult.filename, path: transferResult.localPath, time: new Date().toLocaleString() };
    setLastBackup(info);
    setBackupInfo(transferResult);
    toast('Backup complete!', 'success');
  };

  const getStepState = (key) => {
    if (failedStep?.key === key) return 'failed';
    if (doneSteps.includes(key)) return 'done';
    if (activeStep === key) return 'active';
    return 'pending';
  };

  const stepColors = { done:'#7acc54', active:'#4a90d9', failed:'#e05a4a', pending:'#333' };
  const stepIcons  = { done:'✓', active:'', failed:'✗', pending:'○' };

  return (
    <div style={{ padding:28, overflowY:'auto', height:'100%' }}>
      <div style={{ marginBottom:28 }}>
        <h1 style={{ fontWeight:800, fontSize:22, letterSpacing:3, textTransform:'uppercase', textShadow:'2px 2px 0 #000' }}>
          Backup
        </h1>
        <p style={{ color:'#555', fontSize:13, marginTop:4 }}>
          Stop server → compress → transfer to your PC → restart
        </p>
      </div>

      {/* Run button */}
      <div className="mc-panel" style={{ padding:'20px 24px', marginBottom:20 }}>
        <div className="mc-section-title">Run Backup</div>
        <p style={{ fontSize:13, color:'#888', marginBottom:16 }}>
          You'll be prompted to choose a destination folder. The server will be briefly offline during the backup.
        </p>
        <button
          className="mc-btn mc-btn-blue"
          onClick={runBackup}
          disabled={busy || !sshConnected}
          style={{ fontSize:14, padding:'10px 28px' }}
        >
          {busy ? <><Spinner />Running Backup...</> : '💾 Start Backup'}
        </button>
        {!sshConnected && (
          <p style={{ color:'#c0392b', fontSize:12, marginTop:10 }}>⚠ SSH connection required</p>
        )}
      </div>

      {/* Step progress — only shown once started */}
      {(busy || doneSteps.length > 0 || failedStep) && (
        <div className="mc-panel" style={{ padding:'20px 24px', marginBottom:20 }}>
          <div className="mc-section-title">Progress</div>
          <div style={{ display:'flex', flexDirection:'column', gap:0 }}>
            {STEPS.map(({ key, label }, idx) => {
              const state = getStepState(key);
              const color = stepColors[state];
              const isActive = state === 'active';
              return (
                <div key={key} style={{
                  display:'flex', alignItems:'center', gap:14,
                  padding:'11px 14px',
                  background: isActive ? 'rgba(74,144,217,0.08)' : state === 'failed' ? 'rgba(192,57,43,0.08)' : 'transparent',
                  borderLeft: `3px solid ${isActive ? '#4a90d9' : state === 'done' ? '#3d7d28' : state === 'failed' ? '#6a1810' : '#1a1a2e'}`,
                  transition: 'all 0.2s',
                }}>
                  {/* Icon / spinner */}
                  <div style={{ width:20, flexShrink:0, display:'flex', alignItems:'center', justifyContent:'center' }}>
                    {isActive
                      ? <Spinner />
                      : <span style={{ color, fontSize:14, fontWeight:700 }}>{stepIcons[state]}</span>
                    }
                  </div>

                  {/* Step number */}
                  <div style={{
                    width:20, height:20, borderRadius:2, flexShrink:0,
                    background: state === 'pending' ? '#0a0a18' : color,
                    border: `1px solid ${state === 'pending' ? '#2a2a4a' : color}`,
                    display:'flex', alignItems:'center', justifyContent:'center',
                    fontFamily:'VT323, monospace', fontSize:14,
                    color: state === 'pending' ? '#333' : '#000',
                    transition:'all 0.2s',
                  }}>
                    {idx + 1}
                  </div>

                  {/* Label */}
                  <span style={{
                    fontSize: 13, fontWeight: isActive ? 700 : 600,
                    color: state === 'pending' ? '#444' : state === 'active' ? '#7ab8e8' : color,
                    transition: 'color 0.2s',
                  }}>
                    {label}
                  </span>

                  {/* Active pulse text */}
                  {isActive && (
                    <span style={{ marginLeft:'auto', fontSize:11, color:'#4a90d9',
                      fontFamily:'VT323, monospace', animation:'blink 1.2s infinite' }}>
                      IN PROGRESS
                    </span>
                  )}
                  {state === 'done' && (
                    <span style={{ marginLeft:'auto', fontSize:11, color:'#3d7d28',
                      fontFamily:'VT323, monospace' }}>
                      DONE
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Error message */}
          {failedStep && (
            <div style={{ marginTop:14, padding:'12px 14px',
              background:'rgba(192,57,43,0.1)', border:'1px solid #6a1810',
              fontSize:12, color:'#e05a4a', fontFamily:'VT323, monospace', lineHeight:1.6 }}>
              ✗ Failed at step "{STEPS.find(s => s.key === failedStep.key)?.label}":<br />
              {failedStep.error}
            </div>
          )}
        </div>
      )}

      {/* Last backup info */}
      {lastBackup && (
        <div style={{ padding:'16px 20px', background:'rgba(58,130,40,0.1)', border:'2px solid #3d7d28' }}>
          <div style={{ fontSize:11, letterSpacing:1.5, color:'#5aaa3c', fontWeight:700,
            marginBottom:8, textTransform:'uppercase' }}>
            Last Backup
          </div>
          <div style={{ fontFamily:'VT323, monospace', fontSize:17, color:'#7acc54' }}>{lastBackup.filename}</div>
          <div style={{ fontSize:12, color:'#555', marginTop:2 }}>{lastBackup.path}</div>
          <div style={{ fontSize:11, color:'#444', marginTop:2 }}>{lastBackup.time}</div>
        </div>
      )}
    </div>
  );
}