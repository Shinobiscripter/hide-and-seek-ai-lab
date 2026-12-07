import { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  SkipForward,
  SlidersHorizontal,
  Scan,
  Box,
  Activity,
  ChevronRight,
  FlaskConical,
  PanelRightClose,
  PanelRightOpen,
} from 'lucide-react';
import { useLab } from '../state/store';
import { maps } from '../maps/defaults';
import { Arena } from '../rendering/Arena';
import { FixedClock } from '../simulation/clock';
import { AgentPanel } from '../components/AgentPanel';
import { EditorPanel } from '../components/EditorPanel';
import { SettingsPanel } from '../components/SettingsPanel';
import { Statistics } from '../components/Statistics';
import { ManualController } from '../agents/controllers/heuristic';
function useRuntime() {
  const clock = useRef(new FixedClock());
  useEffect(() => {
    let active = true,
      raf = 0,
      last = performance.now(),
      frames = 0,
      sample = last;
    let recorded: unknown;
    useLab.getState().refreshSaved();
    void useLab
      .getState()
      .reset()
      .then(() => {
        if (active) useLab.setState({ running: true });
      });
    const animate = async (now: number) => {
      if (!active) return;
      const s = useLab.getState(),
        delta = (now - last) / 1000;
      last = now;
      frames++;
      if (s.sim) {
        await clock.current.advance(delta, s.sim, s.running && !s.edit, s.speed);
        if (!active) return;
        if (s.sim.result && recorded !== s.sim && useLab.getState().sim === s.sim) {
          recorded = s.sim;
          useLab.setState({ running: false, rounds: [...useLab.getState().rounds, s.sim.result] });
        }
      }
      if (now - sample >= 120) {
        useLab.setState({
          revision: useLab.getState().revision + 1,
          fps: Math.round((frames * 1000) / (now - sample)),
          stepMs: s.sim?.cost ?? 0,
        });
        sample = now;
        frames = 0;
      }
      raf = requestAnimationFrame(animate);
    };
    raf = requestAnimationFrame(animate);
    const keys = new Set<string>();
    const key = (e: KeyboardEvent, down: boolean) => {
      if ((e.target as HTMLElement)?.matches('input,textarea,select')) return;
      const s = useLab.getState(),
        p = s.sim?.policies.get(s.selected);
      if (!(p instanceof ManualController)) return;
      if (!['w', 'a', 's', 'd', ' '].includes(e.key.toLowerCase())) return;
      e.preventDefault();
      down ? keys.add(e.key.toLowerCase()) : keys.delete(e.key.toLowerCase());
      p.action = {
        x: Number(keys.has('d')) - Number(keys.has('a')),
        z: Number(keys.has('s')) - Number(keys.has('w')),
        turn: 0,
        interact: Number(keys.has(' ')),
      };
    };
    const down = (e: KeyboardEvent) => key(e, true),
      up = (e: KeyboardEvent) => key(e, false);
    const blur = () => {
      keys.clear();
      for (const p of useLab.getState().sim?.policies.values() ?? [])
        if (p instanceof ManualController) p.action = { x: 0, z: 0, turn: 0, interact: 0 };
      useLab.setState({ running: false });
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      active = false;
      cancelAnimationFrame(raf);
      useLab.getState().sim?.dispose();
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
    };
  }, []);
  return clock;
}
export default function App() {
  const s = useLab(),
    clock = useRuntime();
  const [panelOpen, setPanelOpen] = useState(() => window.innerWidth > 800);
  const sim = s.sim;
  const prep = sim?.phase === 'preparation';
  const elapsed = sim?.seekTime ?? 0;
  const remaining = prep
    ? Math.max(0, s.config.prepDuration - (sim?.time ?? 0))
    : Math.max(0, s.config.matchDuration - elapsed);
  useEffect(() => {
    if (!s.toast) return;
    const t = setTimeout(() => useLab.setState({ toast: '' }), 4500);
    return () => clearTimeout(t);
  }, [s.toast]);
  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" aria-label="Hide and Seek AI Lab home">
          <span className="brand-icon">
            <i />
            <i />
          </span>
          <span>
            HIDE <em>&</em> SEEK<small>AI LAB</small>
          </span>
        </a>
        <div className="header-divider" />
        <span className="header-caption">Multi-agent physics sandbox</span>
        <div className="header-right">
          <span className="build-tag">
            {sim?.agents.some((a) => a.controller !== 'Heuristic Controller')
              ? 'HYBRID'
              : 'HEURISTIC'}{' '}
            v1.0
          </span>
          <span className="local-status">
            <i /> LOCAL SIMULATION
          </span>
        </div>
      </header>
      <main>
        <div className="workspace-top">
          <div className="breadcrumb">
            Experiments <ChevronRight size={13} />{' '}
            <strong>{s.edit ? 'Map editor' : s.map.name}</strong>
          </div>
          <div className="workspace-actions">
            <span className="seed">SEED {s.config.seed}</span>
            <button
              className={s.edit ? 'active' : ''}
              disabled={s.loading}
              onClick={() => {
                void s.toggleEdit();
                setPanelOpen(true);
              }}
            >
              <Box size={15} />
              {s.edit ? 'Apply map' : 'Edit arena'}
            </button>
          </div>
        </div>
        <div className={`workspace ${panelOpen ? '' : 'collapsed'}`}>
          <nav className="tool-rail" aria-label="Workspace panels">
            {(
              [
                ['agents', Scan, 'Agents'],
                ['editor', Box, 'Map editor'],
                ['settings', SlidersHorizontal, 'Settings'],
                ['events', Activity, 'Event log'],
              ] as const
            ).map(([id, Icon, label]) => (
              <button
                key={id}
                aria-label={label}
                title={label}
                className={s.panel === id && panelOpen ? 'active' : ''}
                onClick={() => {
                  if (id === 'editor' && !s.edit) void s.toggleEdit();
                  else useLab.setState({ panel: id });
                  setPanelOpen(true);
                }}
              >
                <Icon size={19} />
                <span>{label}</span>
              </button>
            ))}
            <span className="rail-bottom">
              LAB
              <br />
              01
            </span>
          </nav>
          <section className="viewport" aria-label="3D simulation">
            <Arena />
            <div className="viewport-top">
              <div className="phase">
                <span className={`status-dot ${s.running ? 'live' : ''}`} />
                <strong>
                  {s.edit
                    ? 'EDIT MODE'
                    : sim?.phase === 'ended'
                      ? 'ROUND COMPLETE'
                      : prep
                        ? 'PREPARATION'
                        : 'SEEKING'}
                </strong>
                <span>
                  {s.edit
                    ? 'Make room for ideas.'
                    : sim?.phase === 'ended'
                      ? `${sim.result?.winner === 'hider' ? 'Hiders' : 'Seekers'} win`
                      : prep
                        ? 'Hiders prepare. Seekers wait.'
                        : 'The search is on.'}
                </span>
              </div>
              <div className="viewport-metrics">
                <span>{s.fps} FPS</span>
                <span>{s.stepMs.toFixed(1)} ms / step</span>
              </div>
            </div>
            {s.loading && (
              <div className="loading">
                <FlaskConical size={25} />
                <p>Initializing physics…</p>
              </div>
            )}
            <div className="camera-tools">
              <select
                aria-label="Camera"
                value={s.camera}
                onChange={(e) => useLab.setState({ camera: e.target.value as typeof s.camera })}
              >
                <option value="orbit">Orbit camera</option>
                <option value="top">Top-down camera</option>
                <option value="free">Free camera</option>
                <option value="follow">Agent-follow camera</option>
              </select>
              <button
                aria-label={panelOpen ? 'Close panel' : 'Open panel'}
                title="Toggle inspector"
                onClick={() => setPanelOpen(!panelOpen)}
              >
                {panelOpen ? <PanelRightClose size={16} /> : <PanelRightOpen size={16} />}
              </button>
            </div>
            <div className="arena-caption">
              <span>
                <i className="legend-dot blue-bg" />
                HIDERS {s.config.hiders}
              </span>
              <span>
                <i className="legend-dot red-bg" />
                SEEKERS {s.config.seekers}
              </span>
              <span>
                <i className="legend-dot box-bg" />
                MOVABLE
              </span>
            </div>
            <div className="camera-hint">
              {s.camera === 'free'
                ? 'Drag to look · WASD to fly · R/F up/down'
                : s.camera === 'follow'
                  ? 'Following selected agent'
                  : s.camera === 'top'
                    ? 'Drag to pan · scroll or pinch to zoom'
                    : 'Drag to orbit · right-drag to pan · pinch to zoom'}
            </div>
            <div className="viewport-footer">
              <span>{s.edit ? 'TRANSFORM WORKSPACE' : 'RAPIER 3D · FIXED 60 Hz'}</span>
              <span>1 UNIT = 1 METER</span>
            </div>
          </section>
          {panelOpen && (
            <aside className="inspector">
              {s.panel === 'editor' ? (
                <EditorPanel />
              ) : s.panel === 'settings' ? (
                <SettingsPanel />
              ) : s.panel === 'events' ? (
                <>
                  <div className="panel-heading">
                    <span>EVENT LOG</span>
                    <span className="small-badge">{sim?.events.length ?? 0}</span>
                  </div>
                  <p className="muted">Observed events from this round.</p>
                  <div className="events">
                    {sim?.events.map((e) => (
                      <div key={e.id} className={`event ${e.kind}`}>
                        <time>{e.time.toFixed(1)}s</time>
                        <p>{e.text}</p>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <AgentPanel />
              )}
            </aside>
          )}
        </div>
        <div className="transport">
          <div className="play-controls">
            <button
              className="play-button"
              aria-label={s.running ? 'Pause' : 'Play'}
              disabled={s.loading || s.edit || sim?.phase === 'ended'}
              onClick={() => useLab.setState({ running: !s.running })}
            >
              {s.running ? (
                <Pause size={19} fill="currentColor" />
              ) : (
                <Play size={19} fill="currentColor" />
              )}
              <span>{s.running ? 'Pause' : 'Play'}</span>
            </button>
            <button
              aria-label="Single step"
              title="Advance one physics step"
              disabled={s.running || s.edit || s.loading || sim?.phase === 'ended'}
              onClick={async () => {
                if (sim && !clock.current.busy) {
                  clock.current.busy = true;
                  try {
                    await sim.step();
                    useLab.setState({ revision: s.revision + 1 });
                  } finally {
                    clock.current.busy = false;
                  }
                }
              }}
            >
              <SkipForward size={18} />
            </button>
            <button
              aria-label="Reset round"
              title="Reset round"
              disabled={s.edit || s.loading}
              onClick={() => s.reset()}
            >
              <RotateCcw size={17} />
            </button>
          </div>
          <div className="timer">
            <span>{prep ? 'PREP REMAINING' : 'SEEK REMAINING'}</span>
            <strong data-testid="remaining">
              {remaining.toFixed(1)}
              <small>s</small>
            </strong>
            <progress
              max={prep ? s.config.prepDuration : s.config.matchDuration}
              value={remaining}
            />
          </div>
          <div className="sim-time">
            <span>SIM TIME</span>
            <output data-testid="sim-time">{(sim?.time ?? 0).toFixed(3)}s</output>
          </div>
          <label className="speed-control">
            SPEED
            <select
              aria-label="Simulation speed"
              value={s.speed}
              onChange={(e) => useLab.setState({ speed: Number(e.target.value) })}
            >
              {[0.25, 0.5, 1, 2, 4].map((x) => (
                <option key={x} value={x}>
                  {x}×
                </option>
              ))}
            </select>
          </label>
          <label className="map-control">
            ARENA
            <select
              aria-label="Arena map"
              value={s.map.id}
              disabled={s.edit || s.loading}
              onChange={(e) => {
                const m = [...maps, ...s.saved].find((m) => m.id === e.target.value);
                if (m) void s.reset(m);
              }}
            >
              {[...maps, ...s.saved].map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <Statistics />
        <footer className="app-footer">
          <span>
            <i className="status-dot" />
            Real rigid bodies. Rule-based agents. Open experiments.
          </span>
          <span>Original environment · Inspired by multi-agent research</span>
        </footer>
      </main>
      {s.toast && (
        <div className="toast" role="status">
          {s.toast}
        </div>
      )}
    </div>
  );
}
