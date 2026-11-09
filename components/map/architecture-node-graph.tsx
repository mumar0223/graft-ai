"use client";

import * as React from "react";
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  ShieldAlert,
  GitPullRequest,
  X,
  Layers,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

export interface GraphNode {
  id: string;
  name: string;
  path: string;
  type: "folder" | "file";
  category: "healthy" | "deprecated" | "config" | "utility";
  x: number;
  y: number;
  size: number;
  callCount?: number;
  deprecatedSymbol?: string;
  line?: number;
}

export interface GraphEdge {
  source: string;
  target: string;
}

interface ArchitectureNodeGraphProps {
  nodes: GraphNode[];
  edges: GraphEdge[];
  reviewedFiles?: string[];
  onSendToMigration?: (node: GraphNode) => void;
  onBack?: () => void;
}

export function ArchitectureNodeGraph({
  nodes,
  edges,
  reviewedFiles = [],
  onSendToMigration,
  onBack,
}: ArchitectureNodeGraphProps) {
  const [zoom, setZoom] = React.useState(1);
  const [pan, setPan] = React.useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = React.useState(false);
  const [dragStart, setDragStart] = React.useState({ x: 0, y: 0 });
  const [filter, setFilter] = React.useState<"all" | "deprecated" | "routes" | "config">("all");
  const [selectedNode, setSelectedNode] = React.useState<GraphNode | null>(null);
  const [isLegendExpanded, setIsLegendExpanded] = React.useState(false);

  const containerRef = React.useRef<HTMLDivElement>(null);

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.target !== containerRef.current && !(e.target as HTMLElement).classList.contains("canvas-bg")) {
      return;
    }
    setIsDragging(true);
    setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    setPan({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y,
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const filteredNodes = nodes.filter((n) => {
    if (filter === "deprecated") return n.category === "deprecated";
    if (filter === "config") return n.category === "config";
    if (filter === "routes") return n.path.includes("route") || n.path.includes("page");
    return true;
  });

  const nodeMap = React.useMemo(() => {
    const map = new Map<string, GraphNode>();
    nodes.forEach((n) => map.set(n.id, n));
    return map;
  }, [nodes]);

  return (
    <div className="relative w-full h-full flex-1 overflow-hidden select-none flex flex-col bg-transparent">
      {/* Top-Left Floating Controls: Back Button (icon only) -> Title -> Filter Pills */}
      <div className="absolute top-4 left-4 z-20 flex flex-wrap items-center gap-2">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="cursor-pointer h-8 w-8 flex items-center justify-center rounded-xl border border-[#28192D] bg-[#140D18]/90 text-zinc-400 hover:text-white hover:border-[#FF2A5F]/40 backdrop-blur transition-all shadow-sm"
            title="Back to All Repositories"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
        )}

        <span className="text-xs font-bold text-white tracking-tight mr-1 font-sans">
          Repository Architecture
        </span>

        {[
          { key: "all", label: "All Nodes" },
          { key: "deprecated", label: "Deprecated Only" },
          { key: "routes", label: "Controllers & Routes" },
          { key: "config", label: "Root Configs" },
        ].map((btn) => (
          <button
            key={btn.key}
            type="button"
            onClick={() => setFilter(btn.key as any)}
            className={`cursor-pointer px-2.5 py-1 rounded-lg text-[11px] font-mono transition-all ${
              filter === btn.key
                ? "bg-[#FF2A5F] text-white shadow-[0_0_12px_rgba(255,42,95,0.4)]"
                : "border border-[#28192D] bg-[#140D18]/90 text-zinc-400 hover:text-white backdrop-blur"
            }`}
          >
            {btn.label}
          </button>
        ))}
      </div>

      {/* Zoom Controls: Horizontal row in bottom-right corner */}
      <div className="absolute bottom-4 right-4 z-20 flex items-center gap-1.5 p-1 rounded-xl border border-[#28192D] bg-[#140D18]/90 backdrop-blur shadow-lg">
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(z + 0.2, 2.5))}
          className="cursor-pointer p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-[#1F0E20] transition-colors"
          title="Zoom In"
        >
          <ZoomIn className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(z - 0.2, 0.5))}
          className="cursor-pointer p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-[#1F0E20] transition-colors"
          title="Zoom Out"
        >
          <ZoomOut className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => {
            setZoom(1);
            setPan({ x: 0, y: 0 });
          }}
          className="cursor-pointer p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-[#1F0E20] transition-colors"
          title="Reset View"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Floating Legend Accordion Card in bottom-left */}
      <div className="absolute bottom-4 left-4 z-20 w-56 rounded-xl border border-[#28192D] bg-[#140D18]/95 backdrop-blur shadow-xl overflow-hidden transition-all duration-200">
        <button
          type="button"
          onClick={() => setIsLegendExpanded(!isLegendExpanded)}
          className="cursor-pointer w-full flex items-center justify-between px-3 py-2 text-xs font-mono text-zinc-300 hover:text-white hover:bg-[#1A0E1B] transition-colors"
        >
          <div className="flex items-center gap-2">
            <Layers className="h-3.5 w-3.5 text-[#FF2A5F]" />
            <span className="font-bold">Legend</span>
          </div>
          {isLegendExpanded ? (
            <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
          ) : (
            <ChevronUp className="h-3.5 w-3.5 text-zinc-400" />
          )}
        </button>

        {isLegendExpanded && (
          <div className="max-h-48 overflow-y-auto p-3 pt-1 border-t border-[#261829] space-y-2 text-[11px] font-mono text-zinc-400">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-[#10B981] shrink-0" />
              <span>Healthy Module</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-[#38BDF8] shrink-0" />
              <span>Utility / Helper</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-[#F59E0B] shrink-0" />
              <span>Root Config</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-[#FF2A5F] shadow-[0_0_6px_#FF2A5F] shrink-0" />
              <span className="text-white font-semibold">Deprecated API</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full border border-dashed border-[#FF2A5F] shrink-0" />
              <span className="text-zinc-300">AI Inspecting</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 border-t border-dashed border-zinc-600 shrink-0" />
              <span>Dependency Edge</span>
            </div>
          </div>
        )}
      </div>

      {/* Interactive Dotted Canvas */}
      <div
        ref={containerRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        className="canvas-bg flex-1 w-full h-full cursor-grab active:cursor-grabbing relative overflow-hidden"
        style={{
          backgroundImage: "radial-gradient(#261829 1.5px, transparent 1.5px)",
          backgroundSize: "28px 28px",
        }}
      >
        <svg
          className="w-full h-full pointer-events-none"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: "center center",
            transition: isDragging ? "none" : "transform 0.1s ease-out",
          }}
        >
          {/* Edges */}
          {edges.map((e, idx) => {
            const sourceNode = nodeMap.get(e.source);
            const targetNode = nodeMap.get(e.target);
            if (!sourceNode || !targetNode) return null;

            const isRelatedToSelected =
              selectedNode && (selectedNode.id === e.source || selectedNode.id === e.target);

            return (
              <line
                key={idx}
                x1={sourceNode.x}
                y1={sourceNode.y}
                x2={targetNode.x}
                y2={targetNode.y}
                stroke={isRelatedToSelected ? "#FF2A5F" : "#261829"}
                strokeWidth={isRelatedToSelected ? 2 : 1.2}
                strokeDasharray={isRelatedToSelected ? "4 4" : undefined}
                className={isRelatedToSelected ? "animate-pulse" : ""}
              />
            );
          })}

          {/* Interactive Nodes */}
          {filteredNodes.map((node) => {
            const isSelected = selectedNode?.id === node.id;
            const isActivelyReviewed = reviewedFiles.some(
              (f) => f === node.path || node.path.endsWith(f)
            );

            // Node colors
            let fill = "#10B981"; // Neon Mint
            let stroke = "#059669";
            let glow = "rgba(16, 185, 129, 0.4)";

            if (node.category === "deprecated") {
              fill = "#FF2A5F"; // Hyper Crimson
              stroke = "#E11D48";
              glow = "rgba(255, 42, 95, 0.7)";
            } else if (node.category === "config") {
              fill = "#F59E0B"; // Amber
              stroke = "#D97706";
              glow = "rgba(245, 158, 11, 0.4)";
            } else if (node.category === "utility") {
              fill = "#38BDF8"; // Cyber Ice Blue
              stroke = "#0284C7";
              glow = "rgba(56, 189, 248, 0.4)";
            }

            return (
              <g
                key={node.id}
                transform={`translate(${node.x}, ${node.y})`}
                onClick={() => setSelectedNode(node)}
                className="cursor-pointer pointer-events-auto group"
              >
                {/* Glowing Outer Halo for Deprecated Nodes */}
                {node.category === "deprecated" && (
                  <circle
                    r={node.size + 10}
                    fill="none"
                    stroke="#FF2A5F"
                    strokeWidth={1}
                    opacity={0.35}
                    className="animate-ping"
                  />
                )}

                {/* AI Review Active Pulsing Ring */}
                {isActivelyReviewed && (
                  <circle
                    r={node.size + 14}
                    fill="none"
                    stroke="#FF2A5F"
                    strokeWidth={2}
                    strokeDasharray="3 3"
                    className="animate-spin"
                  />
                )}

                {/* Main Node Circle */}
                <circle
                  r={node.size}
                  fill={fill}
                  stroke={isSelected ? "#FFFFFF" : stroke}
                  strokeWidth={isSelected ? 2.5 : 1.5}
                  style={{
                    filter: `drop-shadow(0 0 10px ${glow})`,
                  }}
                  className="transition-all duration-200 group-hover:scale-110"
                />

                {/* Node Label */}
                <text
                  dy={node.size + 14}
                  textAnchor="middle"
                  fill={isSelected ? "#FFFFFF" : "#A1A1AA"}
                  fontSize={10.5}
                  fontFamily="monospace"
                  className="pointer-events-none select-none tracking-tight font-medium"
                >
                  {node.name}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Floating Node Inspector Card (On Node Click) */}
      {selectedNode && (
        <div className="absolute top-16 left-4 z-30 w-72 rounded-2xl border border-[#FF2A5F]/40 bg-[#140D18]/95 backdrop-blur-md p-4 shadow-[0_0_25px_rgba(255,42,95,0.2)] space-y-3 animate-in fade-in zoom-in-95 duration-200">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
                {selectedNode.category} module
              </span>
              <h4 className="text-xs font-bold text-white truncate">{selectedNode.name}</h4>
              <p className="text-[11px] font-mono text-zinc-400 truncate">{selectedNode.path}</p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedNode(null)}
              className="p-1 rounded-lg text-zinc-500 hover:text-white hover:bg-[#1F0E20] transition-colors"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {selectedNode.deprecatedSymbol && (
            <div className="flex items-center gap-2 text-xs text-[#FF2A5F]">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span className="font-mono text-[11px] truncate">
                {selectedNode.deprecatedSymbol}
              </span>
            </div>
          )}

          <div className="pt-1 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onSendToMigration?.(selectedNode)}
              className="cursor-pointer w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-xl border border-[#FF2A5F] bg-[#FF2A5F] text-xs font-bold text-white shadow-[0_0_15px_rgba(255,42,95,0.35)] hover:bg-[#E11D48] transition-all"
            >
              <span>Send to Migration Studio</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
