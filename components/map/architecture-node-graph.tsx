"use client";

import * as React from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { isFilePathMatch } from "@/lib/ai/tab-streamer";
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  ArrowRight,
  ArrowLeft,
  ShieldAlert,
  X,
  Compass,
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
  community?: string;
  communityColor?: string;
  degree?: number;
  x: number;
  y: number;
  z?: number;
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
  isSidebarOpen?: boolean;
}

export function ArchitectureNodeGraph({
  nodes,
  edges,
  reviewedFiles = [],
  onSendToMigration,
  onBack,
  isSidebarOpen = true,
}: ArchitectureNodeGraphProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);

  const [filter, setFilter] = React.useState<"all" | "deprecated" | "routes" | "config">("all");
  const [selectedNode, setSelectedNode] = React.useState<GraphNode | null>(null);
  const [hoveredNode, setHoveredNode] = React.useState<GraphNode | null>(null);
  const [tooltipPos, setTooltipPos] = React.useState<{ x: number; y: number } | null>(null);
  const [isLegendExpanded, setIsLegendExpanded] = React.useState(false);

  // References to Three.js objects
  const sceneRef = React.useRef<THREE.Scene | null>(null);
  const cameraRef = React.useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = React.useRef<THREE.WebGLRenderer | null>(null);
  const controlsRef = React.useRef<OrbitControls | null>(null);
  const meshesMapRef = React.useRef<Map<string, THREE.Mesh>>(new Map());
  const edgesLinesRef = React.useRef<THREE.LineSegments | null>(null);
  const haloMeshesRef = React.useRef<THREE.Mesh[]>([]);
  const animFrameRef = React.useRef<number | null>(null);

  // Filter nodes based on category pill
  const filteredNodes = React.useMemo(() => {
    return nodes.filter((n) => {
      if (filter === "deprecated") return n.category === "deprecated";
      if (filter === "config") return n.category === "config";
      if (filter === "routes") return n.path.includes("route") || n.path.includes("page");
      return true;
    });
  }, [nodes, filter]);

  const visibleIdSet = React.useMemo(() => {
    return new Set(filteredNodes.map((n) => n.id));
  }, [filteredNodes]);

  // Node Map for lookups
  const nodeMap = React.useMemo(() => {
    const map = new Map<string, GraphNode>();
    nodes.forEach((n) => map.set(n.id, n));
    return map;
  }, [nodes]);

  // Adjacency for spotlighting
  const adjacencyMap = React.useMemo(() => {
    const map = new Map<string, Set<string>>();
    edges.forEach((e) => {
      if (!map.has(e.source)) map.set(e.source, new Set());
      if (!map.has(e.target)) map.set(e.target, new Set());
      map.get(e.source)!.add(e.target);
      map.get(e.target)!.add(e.source);
    });
    return map;
  }, [edges]);

  // Main Three.js Scene Setup & Lifecycle
  React.useEffect(() => {
    if (!canvasRef.current || !containerRef.current) return;

    const width = containerRef.current.clientWidth || 800;
    const height = containerRef.current.clientHeight || 600;

    // 1. Scene with completely transparent background to let ambient red gradient shine through
    const scene = new THREE.Scene();
    sceneRef.current = scene;

    // 2. Camera
    const camera = new THREE.PerspectiveCamera(50, width / height, 1, 3000);
    camera.position.set(0, 30, 480);
    cameraRef.current = camera;

    // 3. WebGL Renderer with alpha transparency enabled
    const renderer = new THREE.WebGLRenderer({
      canvas: canvasRef.current,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0); // 100% transparent
    rendererRef.current = renderer;

    // 4. OrbitControls for 3D navigation
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.rotateSpeed = 0.75;
    controls.zoomSpeed = 1.1;
    controls.panSpeed = 0.8;
    controls.minDistance = 90;
    controls.maxDistance = 1200;
    controlsRef.current = controls;

    // 5. Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 1.4);
    scene.add(ambientLight);

    const dirLight1 = new THREE.DirectionalLight(0xffffff, 1.5);
    dirLight1.position.set(200, 300, 400);
    scene.add(dirLight1);

    const dirLight2 = new THREE.DirectionalLight(0x5b8ff9, 1.0);
    dirLight2.position.set(-200, -200, -300);
    scene.add(dirLight2);

    // 6. Background Starfield Dust Particles
    const starGeo = new THREE.BufferGeometry();
    const starCount = 350;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount * 3; i += 3) {
      starPos[i] = (Math.random() - 0.5) * 1600;
      starPos[i + 1] = (Math.random() - 0.5) * 1200;
      starPos[i + 2] = (Math.random() - 0.5) * 1600;
    }
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0x3d2744,
      size: 1.8,
      transparent: true,
      opacity: 0.65,
    });
    const starField = new THREE.Points(starGeo, starMat);
    scene.add(starField);

    // 7. Render Animation Loop
    let lastTime = 0;
    const animate = (time: number) => {
      animFrameRef.current = requestAnimationFrame(animate);

      controls.update();

      // Pulsate glowing rings around deprecated/reviewed nodes
      const delta = (time - lastTime) * 0.003;
      lastTime = time;

      haloMeshesRef.current.forEach((halo) => {
        halo.rotation.z += delta * 1.5;
        const scale = 1 + Math.sin(time * 0.004) * 0.12;
        halo.scale.set(scale, scale, scale);
      });

      renderer.render(scene, camera);
    };

    animFrameRef.current = requestAnimationFrame(animate);

    // 8. Resize Observer
    const resizeObserver = new ResizeObserver((entries) => {
      if (!entries[0] || !rendererRef.current || !cameraRef.current) return;
      const { width: newW, height: newH } = entries[0].contentRect;
      if (newW > 0 && newH > 0) {
        cameraRef.current.aspect = newW / newH;
        cameraRef.current.updateProjectionMatrix();
        rendererRef.current.setSize(newW, newH);
      }
    });

    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      controls.dispose();
      renderer.dispose();
      starGeo.dispose();
      starMat.dispose();
    };
  }, []);

  // Sync 3D Nodes & Edges whenever filteredNodes / edges / selection changes
  React.useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    // Clear existing graph objects
    meshesMapRef.current.forEach((mesh) => {
      scene.remove(mesh);
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    });
    meshesMapRef.current.clear();

    haloMeshesRef.current.forEach((halo) => {
      scene.remove(halo);
      halo.geometry.dispose();
      (halo.material as THREE.Material).dispose();
    });
    haloMeshesRef.current = [];

    if (edgesLinesRef.current) {
      scene.remove(edgesLinesRef.current);
      edgesLinesRef.current.geometry.dispose();
      (edgesLinesRef.current.material as THREE.Material).dispose();
      edgesLinesRef.current = null;
    }

    // Collect all nodes actively inspected by AI (supports parallel multi-file highlighting)
    const reviewedNodeIds = new Set<string>();
    filteredNodes.forEach((node) => {
      if (isFilePathMatch(node.path, reviewedFiles)) {
        reviewedNodeIds.add(node.id);
      }
    });

    const manualFocusId = selectedNode?.id || hoveredNode?.id || null;
    const activeFocusIds = new Set<string>(reviewedNodeIds);
    if (manualFocusId) {
      activeFocusIds.add(manualFocusId);
    }

    const hasActiveSpotlight = activeFocusIds.size > 0;
    const connectedToFocus = new Set<string>();
    activeFocusIds.forEach((focusId) => {
      adjacencyMap.get(focusId)?.forEach((neighborId) => connectedToFocus.add(neighborId));
    });

    // 1. Build 3D Node Meshes
    filteredNodes.forEach((node) => {
      const isSelected = selectedNode?.id === node.id;
      const isHovered = hoveredNode?.id === node.id;
      const isActivelyReviewed = reviewedNodeIds.has(node.id);
      const isFocused = isSelected || isHovered || isActivelyReviewed;
      const isNeighbor = connectedToFocus.has(node.id);
      const isDimmed = hasActiveSpotlight && !isFocused && !isNeighbor;
      const isDeprecated = node.category === "deprecated";

      const colorHex = isDeprecated ? "#FC5C65" : node.communityColor || "#5B8FF9";
      const radiusScale = isSelected || isHovered ? 1.35 : isActivelyReviewed ? 1.3 : 1;
      const radius = (node.size || 5) * radiusScale;

      const geometry = new THREE.SphereGeometry(radius, 28, 28);
      const material = new THREE.MeshStandardMaterial({
        color: new THREE.Color(colorHex),
        emissive: new THREE.Color(isActivelyReviewed && !isDeprecated ? "#FF2A5F" : colorHex),
        emissiveIntensity: isFocused ? 0.95 : isDeprecated ? 0.75 : 0.35,
        roughness: 0.25,
        metalness: 0.3,
        transparent: true,
        opacity: isDimmed ? 0.15 : 1.0,
      });

      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(node.x, node.y, node.z || 0);
      mesh.userData = { nodeId: node.id, node };

      scene.add(mesh);
      meshesMapRef.current.set(node.id, mesh);

      // Glowing Outer Ring for Deprecated or Active AST review / Focused nodes
      if (isDeprecated || isActivelyReviewed) {
        const ringGeo = new THREE.RingGeometry(radius + 3, radius + 5.2, 32);
        const ringMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(isActivelyReviewed ? "#FF2A5F" : "#FC5C65"),
          side: THREE.DoubleSide,
          transparent: true,
          opacity: isDimmed ? 0.1 : isActivelyReviewed ? 0.95 : 0.85,
        });
        const halo = new THREE.Mesh(ringGeo, ringMat);
        halo.position.set(node.x, node.y, node.z || 0);
        scene.add(halo);
        haloMeshesRef.current.push(halo);
      }
    });

    // 2. Build 3D Edges Buffer
    const edgeCoords: number[] = [];
    const edgeColors: number[] = [];

    edges.forEach((e) => {
      if (!visibleIdSet.has(e.source) || !visibleIdSet.has(e.target)) return;
      const sourceNode = nodeMap.get(e.source);
      const targetNode = nodeMap.get(e.target);
      if (!sourceNode || !targetNode) return;

      const isConnectedToActive =
        hasActiveSpotlight &&
        (activeFocusIds.has(e.source) || activeFocusIds.has(e.target));
      const isDimmed = hasActiveSpotlight && !isConnectedToActive;

      edgeCoords.push(sourceNode.x, sourceNode.y, sourceNode.z || 0);
      edgeCoords.push(targetNode.x, targetNode.y, targetNode.z || 0);

      const baseColor = new THREE.Color(
        isConnectedToActive ? "#FF2A5F" : sourceNode.communityColor || "#5B8FF9"
      );

      const alpha = isConnectedToActive ? 0.92 : isDimmed ? 0.03 : 0.25;
      baseColor.multiplyScalar(alpha);

      edgeColors.push(baseColor.r, baseColor.g, baseColor.b);
      edgeColors.push(baseColor.r, baseColor.g, baseColor.b);
    });

    if (edgeCoords.length > 0) {
      const edgeGeo = new THREE.BufferGeometry();
      edgeGeo.setAttribute("position", new THREE.Float32BufferAttribute(edgeCoords, 3));
      edgeGeo.setAttribute("color", new THREE.Float32BufferAttribute(edgeColors, 3));

      const edgeMat = new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        blending: THREE.AdditiveBlending,
      });

      const lineSegments = new THREE.LineSegments(edgeGeo, edgeMat);
      scene.add(lineSegments);
      edgesLinesRef.current = lineSegments;
    }
  }, [filteredNodes, edges, selectedNode, hoveredNode, reviewedFiles, visibleIdSet, nodeMap, adjacencyMap]);

  // Raycasting for Mouse Hover & Selection
  const raycasterRef = React.useRef(new THREE.Raycaster());
  const mouseRef = React.useRef(new THREE.Vector2());

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canvasRef.current || !cameraRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    mouseRef.current.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    mouseRef.current.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    raycasterRef.current.setFromCamera(mouseRef.current, cameraRef.current);
    const meshes = Array.from(meshesMapRef.current.values());
    const intersects = raycasterRef.current.intersectObjects(meshes, false);

    if (intersects.length > 0) {
      const hit = intersects[0].object as THREE.Mesh;
      const hitNode = hit.userData.node as GraphNode;
      setHoveredNode(hitNode);
      setTooltipPos({ x: e.clientX, y: e.clientY });
    } else {
      setHoveredNode(null);
      setTooltipPos(null);
    }
  };

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!canvasRef.current || !cameraRef.current || !controlsRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    mouseRef.current.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    mouseRef.current.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    raycasterRef.current.setFromCamera(mouseRef.current, cameraRef.current);
    const meshes = Array.from(meshesMapRef.current.values());
    const intersects = raycasterRef.current.intersectObjects(meshes, false);

    if (intersects.length > 0) {
      const hit = intersects[0].object as THREE.Mesh;
      const hitNode = hit.userData.node as GraphNode;
      setSelectedNode(hitNode);

      // Smooth camera pan to target node in 3D space
      const targetPos = new THREE.Vector3(hitNode.x, hitNode.y, hitNode.z || 0);
      controlsRef.current.target.copy(targetPos);
    } else {
      setSelectedNode(null);
    }
  };

  // Camera Reset
  const handleResetCamera = () => {
    if (!cameraRef.current || !controlsRef.current) return;
    cameraRef.current.position.set(0, 30, 480);
    controlsRef.current.target.set(0, 0, 0);
    controlsRef.current.update();
    setSelectedNode(null);
  };

  // Zoom Helpers
  const handleZoomIn = () => {
    if (!cameraRef.current) return;
    cameraRef.current.position.multiplyScalar(0.82);
  };

  const handleZoomOut = () => {
    if (!cameraRef.current) return;
    cameraRef.current.position.multiplyScalar(1.22);
  };

  return (
    <div
      ref={containerRef}
      onPointerMove={handlePointerMove}
      onClick={handleClick}
      className="relative w-full h-full flex-1 overflow-hidden select-none bg-transparent"
      style={{
        backgroundImage:
          "radial-gradient(circle at 50% 50%, rgba(255, 42, 95, 0.07) 0%, transparent 60%), radial-gradient(#261829 1.2px, transparent 1.2px)",
        backgroundSize: "100% 100%, 28px 28px",
      }}
    >
      {/* 3D WebGL Canvas */}
      <canvas ref={canvasRef} className="w-full h-full block cursor-grab active:cursor-grabbing" />

      {/* Top-Left Category Pills (max-w constrained so it NEVER collides with top-right tab switcher) */}
      <div className="absolute top-4 left-4 z-20 flex flex-wrap items-center gap-2 max-w-[calc(100%-240px)]">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="cursor-pointer h-8 w-8 flex items-center justify-center rounded-xl border border-[#28192D] bg-[#140D18]/90 text-zinc-400 hover:text-white hover:border-[#FF2A5F]/40 backdrop-blur transition-all shadow-sm shrink-0"
            title="Back to All Repositories"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
        )}

        {[
          { key: "all", label: "All Nodes" },
          { key: "deprecated", label: "Deprecated Only" },
          { key: "routes", label: "Controllers & Routes" },
          { key: "config", label: "Root Configs" },
        ].map((btn) => (
          <button
            key={btn.key}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setFilter(btn.key as any);
            }}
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

      {/* Floating 3D Navigation Controls in bottom-right */}
      <div className="absolute bottom-4 right-4 z-20 flex items-center gap-1.5 p-1 rounded-xl border border-[#28192D] bg-[#140D18]/90 backdrop-blur shadow-lg">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleZoomIn();
          }}
          className="cursor-pointer p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-[#1F0E20] transition-colors"
          title="Zoom In"
        >
          <ZoomIn className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleZoomOut();
          }}
          className="cursor-pointer p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-[#1F0E20] transition-colors"
          title="Zoom Out"
        >
          <ZoomOut className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleResetCamera();
          }}
          className="cursor-pointer p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-[#1F0E20] transition-colors"
          title="Reset 3D Orbit View"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Floating 3D Navigation Instruction Badge */}
      <div className="hidden sm:inline-flex absolute bottom-4 left-1/2 -translate-x-1/2 z-10 items-center gap-2 px-3 py-1 rounded-full border border-[#28192D] bg-[#140D18]/80 backdrop-blur text-[10px] font-mono text-zinc-400 pointer-events-none">
        <span>Left Click: Orbit</span>
        <span>•</span>
        <span>Right Click: Pan</span>
        <span>•</span>
        <span>Scroll: Zoom</span>
      </div>

      {/* Floating 3D Legend in bottom-left */}
      <div className="absolute bottom-4 left-4 z-20 w-52 rounded-xl border border-[#28192D] bg-[#140D18]/95 backdrop-blur shadow-xl overflow-hidden transition-all duration-200">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setIsLegendExpanded(!isLegendExpanded);
          }}
          className="cursor-pointer w-full flex items-center justify-between px-3 py-2 text-xs font-mono text-zinc-300 hover:text-white hover:bg-[#1A0E1B] transition-colors"
        >
          <div className="flex items-center gap-2">
            <Layers className="h-3.5 w-3.5 text-[#5B8FF9]" />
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
              <span className="h-2.5 w-2.5 rounded-full bg-[#5B8FF9] shrink-0" />
              <span>API & Routes</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-[#B794F4] shrink-0" />
              <span>Services & AI</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-[#68D391] shrink-0" />
              <span>UI & Views</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-[#F6E05E] shrink-0" />
              <span>Entry & Config</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-[#4FD1C5] shrink-0" />
              <span>Data & Security</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-[#FC5C65] shadow-[0_0_6px_#FC5C65] shrink-0" />
              <span className="text-white font-semibold">AST Deprecation</span>
            </div>
          </div>
        )}
      </div>

      {/* Floating 3D Hover Tooltip */}
      {hoveredNode && tooltipPos && !selectedNode && (
        <div
          className="fixed z-40 pointer-events-none rounded-lg border border-[#28192D] bg-[#140D18]/95 backdrop-blur-md px-2.5 py-1.5 shadow-xl font-mono space-y-0.5 text-left"
          style={{
            left: `${tooltipPos.x + 16}px`,
            top: `${tooltipPos.y + 16}px`,
          }}
        >
          <div className="flex items-center gap-1.5">
            <span
              className="h-2 w-2 rounded-full shrink-0"
              style={{ backgroundColor: hoveredNode.communityColor || "#5B8FF9" }}
            />
            <span className="text-xs font-bold text-white">{hoveredNode.name}</span>
          </div>
          <span className="text-[10px] text-zinc-400 block truncate max-w-[220px]">
            {hoveredNode.path}
          </span>
          {hoveredNode.deprecatedSymbol && (
            <span className="text-[10px] text-[#FC5C65] font-semibold block">
              Flagged: {hoveredNode.deprecatedSymbol}
            </span>
          )}
        </div>
      )}

      {/* Floating Selected Node Inspector Card (Center-Right with safe gap from sidebar toggle) */}
      {selectedNode && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute top-1/2 -translate-y-1/2 right-7 z-30 w-80 rounded-2xl border border-[#28192D] bg-[#140D18]/95 backdrop-blur-xl p-4 shadow-[0_0_35px_rgba(0,0,0,0.85)] space-y-3.5 animate-in fade-in zoom-in-95 duration-150 text-left"
        >
          <div className="flex items-start justify-between gap-2 border-b border-[#261829] pb-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{
                    backgroundColor: selectedNode.communityColor || "#5B8FF9",
                  }}
                />
                <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 truncate">
                  {selectedNode.community || "Module"}
                </span>
              </div>
              <h4 className="text-sm font-bold text-white truncate">{selectedNode.name}</h4>
              <p className="text-[11px] font-mono text-zinc-400 truncate mt-0.5">{selectedNode.path}</p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedNode(null)}
              className="p-1 rounded-lg text-zinc-500 hover:text-white hover:bg-[#1F0E20] transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
            <div className="rounded-lg border border-[#261829] bg-[#0E0812] p-2 space-y-0.5">
              <span className="text-zinc-500 text-[10px]">CATEGORY</span>
              <p className="font-semibold text-zinc-200 capitalize">{selectedNode.category}</p>
            </div>
            <div className="rounded-lg border border-[#261829] bg-[#0E0812] p-2 space-y-0.5">
              <span className="text-zinc-500 text-[10px]">COORDINATES</span>
              <p className="font-semibold text-zinc-200 text-[10px]">
                {Math.round(selectedNode.x)}, {Math.round(selectedNode.y)}, {Math.round(selectedNode.z || 0)}
              </p>
            </div>
          </div>

          {selectedNode.deprecatedSymbol && (
            <div className="rounded-xl border border-red-500/30 bg-red-950/20 p-2.5 flex items-start gap-2 text-xs text-red-400 font-mono">
              <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-[#FC5C65]" />
              <div className="min-w-0">
                <span className="font-bold text-white block">AST Syntax Violation</span>
                <span className="text-[10.5px] truncate block text-[#FC5C65]">
                  {selectedNode.deprecatedSymbol}
                  {selectedNode.line ? ` (Line ${selectedNode.line})` : ""}
                </span>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => onSendToMigration?.(selectedNode)}
            className="cursor-pointer w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-[#FF2A5F] bg-[#FF2A5F] text-xs font-bold text-white shadow-[0_0_15px_rgba(255,42,95,0.35)] hover:bg-[#E11D48] transition-all"
          >
            <span>Send to Migration Studio</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
