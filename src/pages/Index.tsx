import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Brain, Database, Share2, MessageSquare, FileText, Link, Upload } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { UploadModal } from "@/components/UploadModal";

const container = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.1 } },
};

const item = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: "easeOut" as const } },
};

type RecentItem = { id: string; title: string; type: string; created_at: string };

const typeIcons: Record<string, typeof FileText> = { note: FileText, link: Link, pdf: Upload };

const Dashboard = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState({ notes: 0, connections: 0, topics: 0, chats: 0 });
  const [recent, setRecent] = useState<RecentItem[]>([]);

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      const [items, conns, topics, msgs] = await Promise.all([
        supabase.from("knowledge_items").select("id, title, type, created_at", { count: "exact" }).eq("user_id", user.id).order("created_at", { ascending: false }).limit(5),
        supabase.from("knowledge_connections").select("id", { count: "exact" }).eq("user_id", user.id),
        supabase.from("topics").select("id", { count: "exact" }).eq("user_id", user.id),
        supabase.from("chat_messages").select("id", { count: "exact" }).eq("user_id", user.id),
      ]);
      setStats({
        notes: items.count || 0,
        connections: conns.count || 0,
        topics: topics.count || 0,
        chats: msgs.count || 0,
      });
      if (items.data) setRecent(items.data as RecentItem[]);
    };
    load();
  }, [user]);

  const statCards = [
    { label: "Total Notes", value: stats.notes, icon: FileText, color: "text-primary" },
    { label: "Connections", value: stats.connections, icon: Share2, color: "text-neon-purple" },
    { label: "Topics", value: stats.topics, icon: Database, color: "text-neon-green" },
    { label: "AI Chats", value: stats.chats, icon: MessageSquare, color: "text-neon-pink" },
  ];

  return (
    <div className="space-y-8">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3 mb-1">
            <Brain className="h-8 w-8 text-primary animate-pulse-neon" />
            <h1 className="text-3xl font-display font-bold tracking-wide neon-text-blue">Dashboard</h1>
          </div>
          <UploadModal />
        </div>
        <p className="text-muted-foreground">Your semantic knowledge overview</p>
      </motion.div>

      <motion.div variants={container} initial="hidden" animate="show" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((s) => (
          <motion.div key={s.label} variants={item}>
            <Card className="glass hover:neon-glow-blue transition-shadow duration-500 group cursor-default">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-sans font-medium text-muted-foreground">{s.label}</CardTitle>
                <s.icon className={`h-5 w-5 ${s.color} group-hover:scale-110 transition-transform`} />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-display font-bold">{s.value}</div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </motion.div>

      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }}>
        <h2 className="text-xl font-display font-semibold mb-4 tracking-wide">Recent Activity</h2>
        {recent.length === 0 ? (
          <Card className="glass">
            <CardContent className="flex flex-col items-center justify-center py-16 text-muted-foreground">
              <Brain className="h-12 w-12 mb-4 opacity-30" />
              <p className="text-lg font-medium">No activity yet</p>
              <p className="text-sm">Upload your first piece of knowledge to get started</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2">
            {recent.map(r => {
              const Icon = typeIcons[r.type] || FileText;
              return (
                <Card key={r.id} className="glass hover:neon-glow-purple transition-shadow duration-300">
                  <CardContent className="flex items-center gap-3 p-4">
                    <div className="h-9 w-9 rounded-lg bg-accent/50 flex items-center justify-center shrink-0">
                      <Icon className="h-4 w-4 text-primary" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium truncate">{r.title}</p>
                      <p className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString()}</p>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </motion.div>
    </div>
  );
};

export default Dashboard;
