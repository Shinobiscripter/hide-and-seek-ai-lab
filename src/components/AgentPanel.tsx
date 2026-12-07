import { useState } from 'react';
import { useLab } from '../state/store';
import { ManualController } from '../agents/controllers/heuristic';
import { controllerRegistry } from '../agents/controllers/heuristic';
import type { ModelMetadata } from '../agents/controllers/onnx';
const vector = (p?: { x: number; y: number; z: number }) =>
  p ? `${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)}` : '—';
export function AgentPanel() {
  const s = useLab();
  const a = s.sim?.agents.find((a) => a.id === s.selected) ?? s.sim?.agents[0];
  const [model, setModel] = useState<File>();
  const [meta, setMeta] = useState<File>();
  const [loading, setLoading] = useState(false);
  if (!a) return <p>Initializing agents…</p>;
  const policy = s.sim?.policies.get(a.id);
  const details = policy && 'metadata' in policy ? (policy.metadata as ModelMetadata) : undefined;
  const manual = policy instanceof ManualController;
  const press = (x: number, z: number, interact = 0) => {
    const p = s.sim?.policies.get(a.id);
    if (p instanceof ManualController) p.action = { x, z, turn: 0, interact };
  };
  return (
    <>
      <div className="panel-heading">
        <span>AGENT INSPECTOR</span>
        <span className="small-badge">LIVE</span>
      </div>
      <div className="agent-grid">
        {s.sim?.agents.map((agent) => (
          <button
            key={agent.id}
            className={`agent-chip ${agent.team} ${a.id === agent.id ? 'active' : ''}`}
            onClick={() => useLab.setState({ selected: agent.id })}
          >
            <span className="team-dot" />
            {agent.name}
            <small>{agent.state === 'captured' ? '×' : '●'}</small>
          </button>
        ))}
      </div>
      <div className={`agent-profile ${a.team}`}>
        <div className="avatar">
          {a.team === 'hider' ? 'H' : 'S'}
          {a.id.split('-')[1]}
        </div>
        <div>
          <h2>{a.name}</h2>
          <span>{a.team === 'hider' ? 'HIDER TEAM' : 'SEEKER TEAM'}</span>
        </div>
        <span className="state-pill">{a.state}</span>
      </div>
      <div className="controller-banner">
        <span className="status-dot" />
        <div>
          <strong>{a.controller}</strong>
          <small>
            {a.controller === 'Heuristic Controller'
              ? 'Rule-based decisions · no trained model'
              : a.controller === 'Manual Debug Controller'
                ? 'You control movement and pushing'
                : 'Local neural-network inference'}
          </small>
        </div>
      </div>
      <dl className="telemetry">
        <dt>Behavior</dt>
        <dd>{a.state}</dd>
        <dt>Visibility</dt>
        <dd>
          {a.state === 'captured'
            ? 'Captured'
            : a.team === 'hider'
              ? s.sim?.agents.some((b) => b.team === 'seeker' && b.target === a.id)
                ? 'Pursued'
                : s.sim?.agents.some((b) => b.visible.includes(a.id))
                  ? 'Detected'
                  : 'Hidden'
              : `${a.visible.length} visible`}
        </dd>
        <dt>Position · m</dt>
        <dd>{vector(a.position)}</dd>
        <dt>Velocity · m/s</dt>
        <dd>{vector(a.velocity)}</dd>
        <dt>Visible opponents</dt>
        <dd>{a.visible.join(', ') || 'None'}</dd>
        <dt>Target</dt>
        <dd>{a.target ?? '—'}</dd>
        <dt>Last seen position</dt>
        <dd>{vector(a.lastKnown)}</dd>
        <dt>Destination</dt>
        <dd>{vector(a.destination)}</dd>
        <dt>Move · X / Z</dt>
        <dd>
          {a.action.x.toFixed(2)} / {a.action.z.toFixed(2)}
        </dd>
        <dt>Turn / interact</dt>
        <dd>
          {a.action.turn.toFixed(2)} / {a.action.interact.toFixed(2)}
        </dd>
        <dt>Distance traveled</dt>
        <dd>{a.travel.toFixed(1)} m</dd>
        <dt>Recovery</dt>
        <dd>{a.recovery > 0 ? 'Active' : 'Ready'}</dd>
      </dl>
      <div className="section-label">DEBUG OVERLAYS</div>
      <div className="debug-grid">
        {Object.entries(s.debug).map(([key, value]) => (
          <label key={key} className="check">
            <input
              type="checkbox"
              checked={value}
              onChange={(e) => useLab.setState({ debug: { ...s.debug, [key]: e.target.checked } })}
            />
            {
              (
                {
                  paths: 'Navigation',
                  vision: 'Vision cones',
                  rays: 'Detection rays',
                  colliders: 'Colliders',
                  velocity: 'Velocity',
                  targets: 'Targets',
                } as Record<string, string>
              )[key]
            }
          </label>
        ))}
      </div>
      <details className="policy-details">
        <summary>Controller & ONNX policy</summary>
        <label className="field">
          <span>Controller</span>
          <select
            aria-label="Agent controller"
            value={a.controller}
            disabled={loading}
            onChange={async (e) => {
              useLab.setState({ running: false });
              if (e.target.value === 'ONNX Policy') {
                s.notify('Choose a model and metadata, then Load policy.');
                return;
              }
              await s.sim?.setPolicy(
                a.id,
                e.target.value === 'Manual Debug Controller'
                  ? new ManualController()
                  : s.sim.heuristic(),
              );
              useLab.setState({ revision: s.revision + 1 });
            }}
          >
            {controllerRegistry.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        {manual && (
          <>
            <p className="muted">
              Use W A S D, or hold the touch buttons. Space pushes nearby objects. Press Play to
              move.
            </p>
            <div className="manual-pad">
              {[
                ['↑', 0, -1],
                ['←', -1, 0],
                ['↓', 0, 1],
                ['→', 1, 0],
                ['Push', 0, 0],
              ].map(([label, x, z]) => (
                <button
                  key={label}
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    press(Number(x), Number(z), label === 'Push' ? 1 : 0);
                  }}
                  onPointerUp={() => press(0, 0)}
                  onPointerCancel={() => press(0, 0)}
                >
                  {label}
                </button>
              ))}
            </div>
          </>
        )}
        <p className="muted">
          Compatible contract: hsl-v1. No trained model is included. Training claims in imported
          metadata are user-supplied.
        </p>
        <label className="file-label">
          Model (.onnx)
          <input
            aria-label="ONNX model"
            type="file"
            accept=".onnx"
            onChange={(e) => setModel(e.target.files?.[0])}
          />
        </label>
        <label className="file-label">
          Metadata (.json)
          <input
            aria-label="Model metadata"
            type="file"
            accept=".json"
            onChange={(e) => setMeta(e.target.files?.[0])}
          />
        </label>
        <button
          className="wide"
          disabled={!model || !meta || loading}
          onClick={async () => {
            if (!model || !meta || !s.sim) return;
            setLoading(true);
            useLab.setState({ running: false });
            try {
              const { OnnxPolicy } = await import('../agents/controllers/onnx');
              const p = await OnnxPolicy.load(
                await model.arrayBuffer(),
                JSON.parse(await meta.text()),
              );
              if (useLab.getState().sim !== s.sim) {
                await p.dispose();
                throw new Error('Round changed while loading; load again.');
              }
              await s.sim.setPolicy(a.id, p);
              s.notify('ONNX policy loaded and inference validated');
              useLab.setState({ revision: useLab.getState().revision + 1 });
            } catch (e) {
              s.notify(`Policy rejected: ${String(e)}`);
            } finally {
              setLoading(false);
            }
          }}
        >
          {loading ? 'Validating inference…' : 'Load policy for this agent'}
        </button>
        {a.controller === 'ONNX Policy' && details && (
          <dl className="telemetry">
            <dt>Model</dt>
            <dd>{details.name}</dd>
            <dt>Training status</dt>
            <dd>{details.training} (unverified claim)</dd>
            <dt>Algorithm / steps</dt>
            <dd>
              {details.algorithm} / {details.trainingSteps}
            </dd>
            <dt>Evaluation</dt>
            <dd>{details.evaluation}</dd>
          </dl>
        )}
      </details>
    </>
  );
}
