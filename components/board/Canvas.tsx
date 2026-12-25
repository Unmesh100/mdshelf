"use client";

import {
  Background,
  BackgroundVariant,
  BaseEdge,
  ConnectionMode,
  Controls,
  EdgeLabelRenderer,
  getBezierPath,
  Handle,
  MiniMap,
  Position,
  ReactFlow,
  useReactFlow,
  type EdgeProps,
  type NodeProps,
  type OnConnect,
  type OnEdgesChange,
  type OnNodesChange,
} from "@xyflow/react";
import { Pencil, X } from "lucide-react";
import { createContext, useContext, useState, type DragEvent } from "react";
import type { Design, PartNode, WireEdge } from "@/lib/board/design";
import { getPart, type PartId } from "@/lib/board/parts";
import { PART_ICONS } from "./part-icons";

export const DRAG_TYPE = "application/x-board-part";

const ReadOnly = createContext(false);

const SIDES = [
  ["t", Position.Top],
  ["r", Position.Right],
  ["b", Position.Bottom],
  ["l", Position.Left],
] as const;

/** A small text field that saves on Enter or when you leave it, and gives up on Escape. */
function NameField({ value, label, onDone }: { value: string; label: string; onDone: (value: string | null) => void }) {
  return (
    <input
      className="board-field nodrag nopan"
      aria-label={label}
      defaultValue={value}
      maxLength={40}
      size={Math.max(8, value.length)}
      autoFocus
      onFocus={(e) => e.currentTarget.select()}
      onBlur={(e) => onDone(e.currentTarget.value.trim())}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") onDone(null);
      }}
    />
  );
}

function PartCard({ id, data, selected }: NodeProps<PartNode>) {
  const readOnly = useContext(ReadOnly);
  const { deleteElements, updateNodeData } = useReactFlow<PartNode, WireEdge>();
  const [editing, setEditing] = useState(false);
  const part = getPart(data.part)!;
  const Icon = PART_ICONS[data.part];
  return (
    <div className="board-node" data-selected={selected || undefined} onDoubleClick={() => !readOnly && setEditing(true)}>
      <Icon size={18} strokeWidth={1.5} aria-hidden />
      <span className="min-w-0">
        {editing ? (
          <NameField
            value={data.label}
            label={`Name for ${data.label}`}
            onDone={(label) => {
              if (label !== null) updateNodeData(id, { label: label || part.name });
              setEditing(false);
            }}
          />
        ) : (
          <span className="block font-medium leading-tight">{data.label}</span>
        )}
        {data.label !== part.name && !editing && <span className="mt-0.5 block text-[0.8125rem] leading-tight text-fg-subtle">{part.name}</span>}
      </span>
      {selected && !readOnly && !editing && (
        <span className="board-node-tools nodrag">
          <button type="button" aria-label={`Rename ${data.label}`} onClick={() => setEditing(true)}>
            <Pencil size={13} strokeWidth={1.75} />
          </button>
          <button type="button" aria-label={`Remove ${data.label}`} onClick={() => deleteElements({ nodes: [{ id }] })}>
            <X size={14} strokeWidth={1.75} />
          </button>
        </span>
      )}
      {SIDES.map(([side, position]) => (
        <Handle key={side} id={side} type="source" position={position} isConnectable={!readOnly} />
      ))}
    </div>
  );
}

function Wire({ id, data, selected, markerEnd, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition }: EdgeProps<WireEdge>) {
  const readOnly = useContext(ReadOnly);
  const { deleteElements, updateEdgeData } = useReactFlow<PartNode, WireEdge>();
  const [editing, setEditing] = useState(false);
  const [path, x, y] = getBezierPath({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, curvature: 0.3 });
  const label = data?.label ?? "";
  const line = <BaseEdge id={id} path={path} markerEnd={markerEnd} interactionWidth={28} />;
  if (readOnly && !label) return line;
  return (
    <>
      {line}
      <EdgeLabelRenderer>
        <div
          className="board-wire nodrag nopan"
          data-selected={selected || undefined}
          data-empty={(!label && !editing) || undefined}
          style={{ transform: `translate(-50%, -50%) translate(${x}px, ${y}px)` }}
        >
          {editing ? (
            <NameField
              value={label}
              label="Label for this connection"
              onDone={(next) => {
                if (next !== null) updateEdgeData(id, { label: next });
                setEditing(false);
              }}
            />
          ) : readOnly ? (
            <span>{label}</span>
          ) : (
            <>
              <button type="button" onClick={() => setEditing(true)} aria-label={label ? `Edit label: ${label}` : "Add a label"}>
                {label || "+"}
              </button>
              <button type="button" className="board-wire-remove" onClick={() => deleteElements({ edges: [{ id }] })} aria-label="Remove this connection">
                <X size={11} strokeWidth={2} />
              </button>
            </>
          )}
        </div>
      </EdgeLabelRenderer>
    </>
  );
}

const nodeTypes = { part: PartCard };
const edgeTypes = { wire: Wire };

export function Canvas({
  design,
  readOnly,
  fit,
  onNodesChange,
  onEdgesChange,
  onConnect,
  onDropPart,
}: {
  design: Design;
  readOnly: boolean;
  /** Fit the design in view when the canvas first appears. */
  fit: boolean;
  onNodesChange?: OnNodesChange<PartNode>;
  onEdgesChange?: OnEdgesChange<WireEdge>;
  onConnect?: OnConnect;
  onDropPart?: (part: PartId, position: { x: number; y: number }) => void;
}) {
  const { deleteElements, screenToFlowPosition } = useReactFlow<PartNode, WireEdge>();

  const allowDrop = (e: DragEvent) => {
    if (!onDropPart || !e.dataTransfer.types.includes(DRAG_TYPE)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
  };
  const drop = (e: DragEvent) => {
    const part = getPart(e.dataTransfer.getData(DRAG_TYPE));
    if (!onDropPart || !part) return;
    e.preventDefault();
    const at = screenToFlowPosition({ x: e.clientX, y: e.clientY });
    onDropPart(part.id, { x: at.x - 75, y: at.y - 24 });
  };

  return (
    <ReadOnly.Provider value={readOnly}>
      <ReactFlow
        nodes={design.nodes}
        edges={design.edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        isValidConnection={(c) => c.source !== c.target}
        onNodeContextMenu={(e, node) => {
          if (readOnly) return;
          e.preventDefault();
          void deleteElements({ nodes: [{ id: node.id }] });
        }}
        onDragOver={allowDrop}
        onDrop={drop}
        connectionMode={ConnectionMode.Loose}
        connectionRadius={28}
        nodesDraggable={!readOnly}
        nodesConnectable={!readOnly}
        elementsSelectable={!readOnly}
        deleteKeyCode={readOnly ? null : ["Backspace", "Delete"]}
        zoomOnDoubleClick={false}
        fitView={fit}
        fitViewOptions={{ padding: { x: 36, top: 72, bottom: 36 }, maxZoom: 1 }}
        minZoom={0.25}
        maxZoom={2}
      >
        <Background variant={BackgroundVariant.Dots} gap={22} size={1.4} />
        <Controls showInteractive={false} />
        <MiniMap pannable zoomable ariaLabel="Small map of the design" className="max-md:!hidden" />
      </ReactFlow>
    </ReadOnly.Provider>
  );
}
