import { useCallback, useEffect, useMemo, useState } from 'react';
import { Panel, ReactFlow, useNodesInitialized, useReactFlow, useViewportStore } from '@xyflow/react';
import dagre from '@dagrejs/dagre';
import { getBlastRadius, getGraph } from '../api.js';
import { teamColor } from '../lib/teamColor.js';
import { HOP_MS } from '../lib/motion.js';
import { toSentence } from '../lib/errors.js';
import StationNode, { RING } from '../components/StationNode.jsx';
import RailEdge from '../components/RailEdge.jsx';
import Legend from '../components/Legend.jsx';
import DisruptionPanel from '../components/DisruptionPanel.jsx';
import ConnectDialog from '../components/ConnectDialog.jsx';
import { useToast } from '../components/Toasts.jsx';

const nodeTypes = { station: StationNode };
const edgeTypes = { rail: RailEdge };

// Space dagre reserves per station: the ring plus its two label lines.
const BOX_W = 170;
const BOX_H = 92;

// Left to right: an edge from -> to means "from depends on to", so dagre puts
// consumers on the left and providers on the right.
function layout(services, edges) {
  const g = new dagre.graphlib.Graph();
  g.setGraph({ rankdir: 'LR', nodesep: 28, ranksep: 120, marginx: 20, marginy: 20 });
  g.setDefaultEdgeLabel(() => ({}));
  for (const s of services) g.setNode(s.slug, { width: BOX_W, height: BOX_H });
  for (const e of edges) g.setEdge(e.from, e.to);
  dagre.layout(g);

  const positions = new Map();
  for (const s of services) {
    const n = g.node(s.slug);
    // The node box is the ring; labels hang below it inside the reserved space.
    positions.set(s.slug, { x: n.x - RING / 2, y: n.y - BOX_H / 2 });
  }
  return positions;
}

function MapSkeleton() {
  return (
    <div className="map-skeleton" aria-label="Loading the network map">
      {Array.from({ length: 12 }, (_, i) => (
        <span key={i} className="map-skeleton__stop">
          <span className="skeleton-station" />
          <span className="skeleton-text" style={{ width: 80 }} />
        </span>
      ))}
    </div>
  );
}

// fitView on the ReactFlow element runs once, before the map area settles at
// its final width. Re-fit whenever the canvas size or the node set changes.
function FitToCanvas({ nodeCount }) {
  const { fitView } = useReactFlow();
  const ready = useNodesInitialized();
  const width = useViewportStore((state) => state.width);
  const height = useViewportStore((state) => state.height);
  useEffect(() => {
    if (ready && width > 0 && height > 0) fitView({ padding: "8%" });
  }, [ready, width, height, nodeCount, fitView]);
  return null;
}

export default function MapPage() {
  const toast = useToast();
  const [graph, setGraph] = useState({ status: 'loading', services: [], edges: [] });
  const [selected, setSelected] = useState(null); // slug
  const [depth, setDepth] = useState(10);
  const [criticalOnly, setCriticalOnly] = useState(false);
  // The last blast-radius answer, tagged with the request it answers.
  const [blast, setBlast] = useState({ key: null, status: 'idle', affected: [], slug: null, sweep: 0 });
  const [retryToken, setRetryToken] = useState(0);
  const [connecting, setConnecting] = useState(false);
  const [pendingLink, setPendingLink] = useState(null); // { from, to }

  const loadGraph = useCallback(
    () =>
      getGraph()
        .then((data) => setGraph({ status: 'ready', services: data.nodes, edges: data.edges }))
        .catch((err) => {
          setGraph({ status: 'error', services: [], edges: [], error: toSentence(err) });
          toast.error(err);
        }),
    [toast],
  );

  useEffect(() => {
    loadGraph();
  }, [loadGraph]);

  // Re-fetch the blast radius whenever the station, depth or critical-only
  // changes. The previous request is aborted so a slow, stale answer can
  // never overwrite a newer one. Loading is derived, not stored: while the
  // latest answer is for an older request, the panel shows "loading".
  const requestKey = selected ? `${selected}|${depth}|${criticalOnly}|${retryToken}` : null;
  useEffect(() => {
    if (!requestKey) return undefined;
    const controller = new AbortController();
    getBlastRadius(selected, { depth, criticalOnly }, { signal: controller.signal })
      .then((affected) => {
        // Each new answer replays the sweep animation (sweep is its key).
        setBlast((b) => ({ key: requestKey, status: 'ready', affected, slug: selected, sweep: b.sweep + 1 }));
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setBlast((b) => ({ ...b, key: requestKey, status: 'error', affected: [], slug: selected, error: toSentence(err) }));
        toast.error(err);
      });
    return () => controller.abort();
  }, [requestKey, selected, depth, criticalOnly, toast]);

  const blastView = !selected
    ? { status: 'idle', affected: [] }
    : blast.key === requestKey
      ? blast
      : { ...blast, status: 'loading' };

  // Escape clears the selection.
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') setSelected(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const servicesBySlug = useMemo(
    () => new Map(graph.services.map((s) => [s.slug, s])),
    [graph.services],
  );

  const namesBySlug = useMemo(
    () => new Map(graph.services.map((s) => [s.slug, s.name])),
    [graph.services],
  );

  // Dragging from a station's right-hand dot to another station proposes
  // "source depends on target". Self-links and existing tracks are refused
  // while dragging; loops are refused by the server when saved.
  const isValidConnection = useCallback(
    (c) =>
      c.source !== c.target &&
      !graph.edges.some((e) => e.from === c.source && e.to === c.target),
    [graph.edges],
  );
  const onConnect = useCallback((c) => setPendingLink({ from: c.source, to: c.target }), []);

  const positions = useMemo(() => layout(graph.services, graph.edges), [graph.services, graph.edges]);

  const hopsBySlug = useMemo(() => {
    const map = new Map();
    // While a re-fetch for the same station is loading, keep showing the
    // previous answer instead of flashing the map back to grey.
    if (selected && blast.slug === selected && blast.status !== 'error') {
      map.set(selected, 0);
      for (const a of blast.affected) map.set(a.slug, a.hops);
    }
    return map;
  }, [selected, blast]);

  const active = Boolean(selected);

  const nodes = useMemo(
    () =>
      graph.services.map((service) => {
        const hops = hopsBySlug.get(service.slug);
        let state = 'idle';
        if (service.slug === selected) state = 'selected';
        else if (hops !== undefined) state = 'affected';
        else if (active) state = 'dim';
        return {
          id: service.slug,
          type: 'station',
          position: positions.get(service.slug) ?? { x: 0, y: 0 },
          ariaLabel: `${service.name}, tier ${service.tier}, team ${service.ownerTeam}${
            state === 'selected' ? ', disrupted' : state === 'affected' ? `, affected, ${hops} hops away` : ''
          }`,
          data: { service, color: teamColor(service.ownerTeam), state, hops },
        };
      }),
    [graph.services, positions, hopsBySlug, selected, active],
  );

  const edges = useMemo(
    () =>
      graph.edges.map((edge) => {
        // Track is affected when the disruption travels along it: its
        // provider (to) is disrupted or affected and its consumer (from) is
        // affected. With critical-only, non-critical track never carries it.
        const fromHops = hopsBySlug.get(edge.from);
        const toHops = hopsBySlug.get(edge.to);
        const hot =
          fromHops !== undefined &&
          fromHops > 0 &&
          toHops !== undefined &&
          (!criticalOnly || edge.critical);
        return {
          id: edge.id,
          source: edge.from,
          target: edge.to,
          type: 'rail',
          focusable: false,
          zIndex: hot ? 1 : 0,
          data: {
            critical: edge.critical,
            state: hot ? 'hot' : active ? 'dim' : 'idle',
            delay: (toHops ?? 0) * HOP_MS,
            sweepKey: `${blast.sweep}`,
          },
        };
      }),
    [graph.edges, hopsBySlug, criticalOnly, active, blast.sweep],
  );

  const selectStation = useCallback((slug) => {
    setSelected((current) => (current === slug ? current : slug));
  }, []);

  // Enter or Space on a focused station selects it.
  const onKeyDown = useCallback(
    (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const el = event.target.closest?.('.react-flow__node');
      if (!el) return;
      event.preventDefault();
      selectStation(el.getAttribute('data-id'));
    },
    [selectStation],
  );

  return (
    <div className="map-page">
      <section
        className={`map-area${connecting ? ' map-area--connecting' : ''}`}
        aria-label="Service network map"
        onKeyDown={onKeyDown}
      >
        {graph.status === 'loading' && graph.services.length === 0 && <MapSkeleton />}

        {graph.status === 'error' && (
          <div className="map-message">
            <div className="empty-state">
              <h2>The network map could not load</h2>
              <p>{graph.error}</p>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setGraph((g) => ({ ...g, status: 'loading' }));
                  loadGraph();
                }}
              >
                Try again
              </button>
            </div>
          </div>
        )}

        {graph.status === 'ready' && graph.services.length === 0 && (
          <div className="map-message">
            <div className="empty-state">
              <h2>No stations yet</h2>
              <p>
                Add a service with the “Add service” button, or load the demo network with{' '}
                <code className="mono">npm --prefix server run seed</code>.
              </p>
            </div>
          </div>
        )}

        {graph.services.length > 0 && (
          <ReactFlow
            forceColorMode="light"
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            onNodeClick={(_, node) => selectStation(node.id)}
            onPaneClick={() => setSelected(null)}
            nodesDraggable={false}
            nodesConnectable
            isValidConnection={isValidConnection}
            onConnect={onConnect}
            onConnectStart={() => setConnecting(true)}
            onConnectEnd={() => setConnecting(false)}
            connectionRadius={36}
            connectionLineStyle={{ stroke: 'var(--rail)', strokeWidth: 4, strokeDasharray: '6 6' }}
            elementsSelectable={false}
            nodesFocusable
            edgesFocusable={false}
            fitView
            fitViewOptions={{ padding: "8%" }}
            minZoom={0.2}
            maxZoom={2}
          >
            <FitToCanvas nodeCount={nodes.length} />
            <Panel position="bottom-left">
              <Legend />
            </Panel>
          </ReactFlow>
        )}
      </section>

      <ConnectDialog
        key={pendingLink ? `${pendingLink.from}>${pendingLink.to}` : 'none'}
        pending={pendingLink}
        namesBySlug={namesBySlug}
        onClose={() => setPendingLink(null)}
        onAdded={() => {
          setPendingLink(null);
          loadGraph();
          setRetryToken((t) => t + 1);
        }}
      />

      <DisruptionPanel
        selected={selected ? servicesBySlug.get(selected) : null}
        servicesBySlug={servicesBySlug}
        blast={blastView}
        depth={depth}
        criticalOnly={criticalOnly}
        onDepthChange={setDepth}
        onCriticalOnlyChange={setCriticalOnly}
        onClear={() => setSelected(null)}
        onRetry={() => setRetryToken((t) => t + 1)}
      />
    </div>
  );
}
