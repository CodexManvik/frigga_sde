import { memo } from 'react';
import { getSmoothStepPath } from '@xyflow/react';

// Track between two stations: orthogonal with rounded joins.
// data: { critical, state: 'idle' | 'hot' | 'dim', delay, sweepKey }
// A hot (affected) solid track draws itself in red after `delay`; a hot
// dotted (non-critical) track fades in instead, so it stays dotted.
function RailEdge({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, data }) {
  const [path] = getSmoothStepPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    borderRadius: 18,
  });
  const dotted = !data.critical;

  return (
    <g className={`rail rail--${data.state}${dotted ? ' rail--dotted' : ''}`}>
      <path d={path} className="rail__base" fill="none" />
      {data.state === 'hot' && (
        <path
          key={data.sweepKey}
          d={path}
          pathLength={dotted ? undefined : 1}
          className={`rail__hot ${dotted ? 'rail__hot--dotted' : 'rail__hot--solid'}`}
          style={{ animationDelay: `${data.delay}ms` }}
          fill="none"
        />
      )}
    </g>
  );
}

export default memo(RailEdge);
