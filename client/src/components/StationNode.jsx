import { memo } from 'react';
import { Handle, Position } from '@xyflow/react';
import { HOP_MS } from '../lib/motion.js';

export const RING = 32; // station ring diameter; the node box is the ring

// A station on the metro map.
// data: { service, color, state: 'idle' | 'selected' | 'affected' | 'dim', hops }
function StationNode({ data }) {
  const { service, color, state, hops } = data;
  const interchange = service.tier === 1;

  return (
    <div className={`station station--${state}`} style={{ '--delay': `${(hops ?? 0) * HOP_MS}ms` }}>
      <Handle type="target" position={Position.Left} isConnectableStart={false} className="station__handle station__handle--in" />
      <svg className="station__mark" width={RING} height={RING} viewBox="0 0 32 32" aria-hidden="true">
        {state === 'selected' ? (
          <>
            <circle cx="16" cy="16" r="13" fill="var(--surface)" stroke="var(--red)" strokeWidth="5" />
            <circle cx="16" cy="16" r="6" fill="var(--ink)" />
          </>
        ) : state === 'affected' ? (
          <g className="station__disc">
            <circle cx="16" cy="16" r="15" fill="var(--red)" />
            <text x="16" y="16" dy="0.35em" textAnchor="middle" className="station__hop">
              {hops}
            </text>
          </g>
        ) : interchange ? (
          <>
            <circle cx="16" cy="16" r="14" fill="var(--surface)" stroke={color} strokeWidth="3" />
            <circle cx="16" cy="16" r="7.5" fill="var(--surface)" stroke={color} strokeWidth="3" />
          </>
        ) : (
          <circle cx="16" cy="16" r="11" fill="var(--surface)" stroke={color} strokeWidth="5" />
        )}
      </svg>
      <Handle
        type="source"
        position={Position.Right}
        isConnectableEnd={false}
        className="station__handle station__handle--out"
        title={`Drag to the service ${service.name} depends on`}
      />

      <div className="station__label">
        {state === 'selected' && <span className="station__badge">Disrupted</span>}
        <span className="station__name">{service.name}</span>
        <span className="station__team">{service.ownerTeam}</span>
        {state === 'affected' && (
          <span className="visually-hidden">
            , affected, {hops} {hops === 1 ? 'stop' : 'stops'} away
          </span>
        )}
      </div>
    </div>
  );
}

export default memo(StationNode);
