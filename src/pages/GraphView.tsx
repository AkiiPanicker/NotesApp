import { useState, useEffect, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import { Share2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

type GraphNode = { id: string; title: string; type: string; x: number; y: number; vx: number; vy: number };
type GraphEdge = { source: string; target: string; label: string | null };

const TYPE_COLORS: Record<string, string> = {
  note: "#00f0ff",
  pdf: "#a855f7",
  link: "#22c55e",
};

const GraphView = () => {
  const [nodes, setNodes] = useState<GraphNode[]>([]);
  const [edges, setEdges] = useState<GraphEdge[]>([]);
  const [dragNode, setDragNode] = useState<string | null>(null);
  const [hoveredNode, setHoveredNode] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const animRef = useRef<number>(0);
  const { user } = useAuth();

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      const { data: items } = await supabase.from("knowledge_items").select("id, title, type").eq("user_id", user.id);
      const { data: conns } = await supabase.from("knowledge_connections").select("source_id, target_id, label").eq("user_id", user.id);

      if (items) {
        const centerX = 400, centerY = 300;
        setNodes(items.map((item, i) => ({
          id: item.id, title: item.title, type: item.type,
          x: centerX + Math.cos(i * 2 * Math.PI / items.length) * 150 + (Math.random() - 0.5) * 50,
          y: centerY + Math.sin(i * 2 * Math.PI / items.length) * 150 + (Math.random() - 0.5) * 50,
          vx: 0, vy: 0,
        })));
      }
      if (conns) {
        setEdges(conns.map(c => ({ source: c.source_id, target: c.target_id, label: c.label })));
      }
    };
    load();
  }, [user]);

  // Simple force simulation
  const simulate = useCallback(() => {
    setNodes(prev => {
      if (prev.length < 2) return prev;
      const next = prev.map(n => ({ ...n }));
      const k = 0.01;
      // Repulsion
      for (let i = 0; i < next.length; i++) {
        for (let j = i + 1; j < next.length; j++) {
          const dx = next[j].x - next[i].x;
          const dy = next[j].y - next[i].y;
          const dist = Math.max(Math.sqrt(dx * dx + dy * dy), 1);
          const force = 5000 / (dist * dist);
          const fx = (dx / dist) * force;
          const fy = (dy / dist) * force;
          next[i].vx -= fx; next[i].vy -= fy;
          next[j].vx += fx; next[j].vy += fy;
        }
      }
      // Attraction (edges)
      for (const edge of edges) {
        const si = next.findIndex(n => n.id === edge.source);
        const ti = next.findIndex(n => n.id === edge.target);
        if (si < 0 || ti < 0) continue;
        const dx = next[ti].x - next[si].x;
        const dy = next[ti].y - next[si].y;
        const dist = Math.max(Math.sqrt(dx * dx + dy * dy), 1);
        const force = (dist - 120) * k;
        next[si].vx += (dx / dist) * force;
        next[si].vy += (dy / dist) * force;
        next[ti].vx -= (dx / dist) * force;
        next[ti].vy -= (dy / dist) * force;
      }
      // Center gravity
      for (const n of next) {
        n.vx += (400 - n.x) * 0.001;
        n.vy += (300 - n.y) * 0.001;
        if (n.id !== dragNode) {
          n.vx *= 0.9; n.vy *= 0.9;
          n.x += n.vx; n.y += n.vy;
        }
      }
      return next;
    });
    animRef.current = requestAnimationFrame(simulate);
  }, [edges, dragNode]);

  useEffect(() => {
    if (nodes.length > 0) {
      animRef.current = requestAnimationFrame(simulate);
    }
    return () => cancelAnimationFrame(animRef.current);
  }, [simulate, nodes.length]);

  const handleMouseDown = (id: string) => setDragNode(id);
  const handleMouseUp = () => setDragNode(null);
  const handleMouseMove = (e: React.MouseEvent) => {
    if (!dragNode || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    setNodes(prev => prev.map(n => n.id === dragNode ? { ...n, x, y, vx: 0, vy: 0 } : n));
  };

  const nodeMap = new Map(nodes.map(n => [n.id, n]));

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-3xl font-display font-bold tracking-wide neon-text-purple flex items-center gap-3">
          <Share2 className="h-8 w-8 text-neon-purple" />
          Knowledge Graph
        </h1>
        <p className="text-muted-foreground mt-1">Visualize connections between your knowledge</p>
      </motion.div>

      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}>
        <Card className="glass overflow-hidden">
          <CardContent className="p-0">
            {nodes.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
                <Share2 className="h-16 w-16 mb-4 opacity-20 animate-float" />
                <p className="text-lg font-medium">No nodes yet</p>
                <p className="text-sm">Add knowledge items to see your graph</p>
              </div>
            ) : (
              <svg ref={svgRef} viewBox="0 0 800 600" className="w-full h-[60vh] cursor-grab active:cursor-grabbing" onMouseMove={handleMouseMove} onMouseUp={handleMouseUp} onMouseLeave={handleMouseUp}>
                <defs>
                  {Object.entries(TYPE_COLORS).map(([type, color]) => (
                    <radialGradient key={type} id={`glow-${type}`}>
                      <stop offset="0%" stopColor={color} stopOpacity="0.4" />
                      <stop offset="100%" stopColor={color} stopOpacity="0" />
                    </radialGradient>
                  ))}
                </defs>

                {/* Edges */}
                {edges.map((edge, i) => {
                  const s = nodeMap.get(edge.source);
                  const t = nodeMap.get(edge.target);
                  if (!s || !t) return null;
                  return (
                    <line key={i} x1={s.x} y1={s.y} x2={t.x} y2={t.y} stroke="hsl(230 20% 25%)" strokeWidth="1.5" opacity="0.6" />
                  );
                })}

                {/* Nodes */}
                {nodes.map(node => {
                  const color = TYPE_COLORS[node.type] || "#00f0ff";
                  const isHovered = hoveredNode === node.id;
                  return (
                    <g key={node.id} onMouseDown={() => handleMouseDown(node.id)} onMouseEnter={() => setHoveredNode(node.id)} onMouseLeave={() => setHoveredNode(null)} className="cursor-pointer">
                      <circle cx={node.x} cy={node.y} r={isHovered ? 30 : 20} fill={`url(#glow-${node.type})`} />
                      <circle cx={node.x} cy={node.y} r={isHovered ? 14 : 10} fill={color} opacity="0.9" stroke={color} strokeWidth="2" />
                      <text x={node.x} y={node.y + (isHovered ? 28 : 22)} textAnchor="middle" fill="hsl(210 40% 80%)" fontSize="11" fontFamily="Inter">{node.title.length > 20 ? node.title.slice(0, 20) + "…" : node.title}</text>
                    </g>
                  );
                })}
              </svg>
            )}
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
};

export default GraphView;
