import { useRef } from 'react';
import {
  Copy,
  Trash2,
  Undo2,
  Redo2,
  Download,
  Upload,
  Save,
  Move,
  RotateCw,
  Scaling,
} from 'lucide-react';
import { useLab } from '../state/store';
import { maps } from '../maps/defaults';
import { parseMap } from '../maps/validation';
import { downloadMap } from '../editor/persistence';
import { NumberField } from './Fields';
export function EditorPanel() {
  const s = useLab(),
    o = s.draft.objects.find((o) => o.id === s.selected);
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <div className="panel-heading">
        <span>MAP EDITOR</span>
        <span className="small-badge">PHYSICS OFF</span>
      </div>
      <p className="muted">Build the experiment. Apply your edits to reset the arena.</p>
      <label className="field">
        <span>Map name</span>
        <input
          aria-label="Map name"
          value={s.draft.name}
          maxLength={60}
          onChange={(e) => useLab.setState({ draft: { ...s.draft, name: e.target.value } })}
        />
      </label>
      <div className="add-grid">
        {(['wall', 'box', 'ramp', 'barrier', 'platform'] as const).map((k) => (
          <button key={k} onClick={() => s.add(k)} aria-label={`Add ${k}`}>
            ＋ {k}
          </button>
        ))}
        <button onClick={() => s.add('spawn', 'hider')}>＋ Hider spawn</button>
        <button onClick={() => s.add('spawn', 'seeker')}>＋ Seeker spawn</button>
      </div>
      <div className="button-row">
        <button title="Undo" aria-label="Undo" disabled={!s.past.length} onClick={s.undo}>
          <Undo2 size={15} />
        </button>
        <button title="Redo" aria-label="Redo" disabled={!s.future.length} onClick={s.redo}>
          <Redo2 size={15} />
        </button>
        {(
          [
            ['translate', Move],
            ['rotate', RotateCw],
            ['scale', Scaling],
          ] as const
        ).map(([mode, Icon]) => (
          <button
            key={mode}
            className={s.transform === mode ? 'active' : ''}
            aria-label={mode}
            title={mode}
            onClick={() => useLab.setState({ transform: mode })}
          >
            <Icon size={15} />
          </button>
        ))}
      </div>
      <label className="check">
        <input
          type="checkbox"
          checked={s.snap}
          onChange={(e) => useLab.setState({ snap: e.target.checked })}
        />{' '}
        Grid snapping · 0.5 m / 15°
      </label>
      <div className="section-label">
        OBJECTS <span>{s.draft.objects.length}</span>
      </div>
      <div className="hierarchy">
        {s.draft.objects.map((o) => (
          <button
            key={o.id}
            className={s.selected === o.id ? 'selected' : ''}
            onClick={() => useLab.setState({ selected: o.id })}
          >
            <span className={`object-dot ${o.kind}`} />
            <span>{o.kind === 'spawn' ? `${o.team} spawn` : o.kind}</span>
            <small>{o.id.slice(-4)}</small>
          </button>
        ))}
      </div>
      {o && (
        <div className="properties">
          <div className="section-label">
            TRANSFORM{' '}
            <div className="button-row">
              <button aria-label="Duplicate object" title="Duplicate" onClick={s.duplicate}>
                <Copy size={14} />
              </button>
              <button aria-label="Delete object" title="Delete" onClick={s.remove}>
                <Trash2 size={14} />
              </button>
            </div>
          </div>
          {(['x', 'y', 'z'] as const).map((k) => (
            <NumberField
              key={'p' + k}
              label={`Position ${k.toUpperCase()}`}
              value={o.position[k]}
              step={0.5}
              onChange={(n) => s.updateObject(o.id, { position: { ...o.position, [k]: n } })}
            />
          ))}
          <NumberField
            label="Rotation °"
            value={(o.rotation * 180) / Math.PI}
            step={15}
            onChange={(n) => s.updateObject(o.id, { rotation: (n * Math.PI) / 180 })}
          />
          {o.kind !== 'spawn' && (
            <>
              {(['x', 'y', 'z'] as const).map((k) => (
                <NumberField
                  key={'s' + k}
                  label={`Size ${k.toUpperCase()}`}
                  value={o.size[k]}
                  step={0.5}
                  min={0.3}
                  max={k === 'y' ? 10 : 30}
                  onChange={(n) =>
                    s.updateObject(o.id, {
                      size: { ...o.size, [k]: n },
                      position: {
                        ...o.position,
                        y: k === 'y' ? o.position.y + (n - o.size.y) / 2 : o.position.y,
                      },
                    })
                  }
                />
              ))}
              {(o.kind === 'box' || o.kind === 'barrier') && (
                <>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={o.movable}
                      onChange={(e) => s.updateObject(o.id, { movable: e.target.checked })}
                    />{' '}
                    Movable rigid body
                  </label>
                  <NumberField
                    label="Mass (kg)"
                    value={o.mass}
                    min={0.5}
                    max={100}
                    step={0.5}
                    onChange={(n) => s.updateObject(o.id, { mass: n })}
                  />
                </>
              )}
            </>
          )}
        </div>
      )}
      <div className="section-label">SAVE & TRANSFER</div>
      <div className="button-row">
        <button onClick={s.save}>
          <Save size={14} /> Save map
        </button>
        <button
          onClick={() => {
            try {
              downloadMap(s.draft);
              s.notify('Map exported');
            } catch (e) {
              s.notify(String(e));
            }
          }}
        >
          <Download size={14} /> Export
        </button>
        <button onClick={() => input.current?.click()}>
          <Upload size={14} /> Import
        </button>
      </div>
      <input
        hidden
        ref={input}
        type="file"
        accept=".json,application/json"
        aria-label="Import map file"
        onChange={async (e) => {
          try {
            const file = e.target.files?.[0];
            if (file) {
              const map = parseMap(await file.text());
              s.commit(map);
              useLab.setState({ selected: '' });
            }
          } catch (err) {
            s.notify(`Import rejected: ${String(err)}`);
          }
          e.target.value = '';
        }}
      />
      <label className="field">
        <span>Saved maps</span>
        <select
          aria-label="Saved maps"
          defaultValue=""
          onChange={(e) => {
            const m = s.saved.find((m) => m.id === e.target.value);
            if (m) s.commit(m);
          }}
        >
          <option value="" disabled>
            Load a saved map
          </option>
          {s.saved.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </label>
      <button className="text-button" onClick={() => s.commit(maps[0])}>
        Reset to default map
      </button>
      <button className="primary wide" onClick={s.toggleEdit}>
        Apply map & return
      </button>
    </>
  );
}
