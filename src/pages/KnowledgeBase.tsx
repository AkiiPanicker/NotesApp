import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Database, Search, FileText, Link as LinkIcon, Upload, Sparkles, Trash2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { UploadModal } from "@/components/UploadModal";

type KnowledgeItem = {
  id: string;
  title: string;
  type: string;
  content: string | null;
  summary: string | null;
  url: string | null;
  tags: string[] | null;
  created_at: string;
};

const typeIcons: Record<string, typeof FileText> = { note: FileText, link: LinkIcon, pdf: Upload };

const KnowledgeBase = () => {
  const [items, setItems] = useState<KnowledgeItem[]>([]);
  const [search, setSearch] = useState("");
  const [summarizing, setSummarizing] = useState<string | null>(null);
  const { user } = useAuth();
  const { toast } = useToast();

  const fetchItems = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("knowledge_items")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    if (data) setItems(data as KnowledgeItem[]);
  };

  useEffect(() => { fetchItems(); }, [user]);

  const handleDelete = async (id: string) => {
    await supabase.from("knowledge_items").delete().eq("id", id);
    setItems(prev => prev.filter(i => i.id !== id));
    toast({ title: "Item deleted" });
  };

  const handleSummarize = async (id: string) => {
    setSummarizing(id);
    try {
      const { data, error } = await supabase.functions.invoke("summarize", { body: { itemId: id } });
      if (error) throw error;
      setItems(prev => prev.map(i => i.id === id ? { ...i, summary: data.summary, tags: data.tags } : i));
      toast({ title: "Summary generated!" });
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    } finally {
      setSummarizing(null);
    }
  };

  const filtered = items.filter(i =>
    i.title.toLowerCase().includes(search.toLowerCase()) ||
    i.tags?.some(t => t.includes(search.toLowerCase()))
  );

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-display font-bold tracking-wide neon-text-blue flex items-center gap-3">
            <Database className="h-8 w-8 text-primary" />
            Knowledge Base
          </h1>
          <p className="text-muted-foreground mt-1">Browse and manage your uploaded knowledge</p>
        </div>
        <UploadModal onUploaded={fetchItems} />
      </motion.div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Search your knowledge..." className="pl-10 glass border-border/50" value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      {filtered.length === 0 ? (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}>
          <Card className="glass">
            <CardContent className="flex flex-col items-center justify-center py-20 text-muted-foreground">
              <Database className="h-12 w-12 mb-4 opacity-30" />
              <p className="text-lg font-medium">No items yet</p>
              <p className="text-sm">Upload notes, PDFs, or links to build your knowledge base</p>
            </CardContent>
          </Card>
        </motion.div>
      ) : (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item, i) => {
            const Icon = typeIcons[item.type] || FileText;
            return (
              <motion.div key={item.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                <Card className="glass hover:neon-glow-blue transition-shadow duration-500 group">
                  <CardContent className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                          <Icon className="h-4 w-4 text-primary" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold truncate">{item.title}</p>
                          <p className="text-xs text-muted-foreground">{new Date(item.created_at).toLocaleDateString()}</p>
                        </div>
                      </div>
                      <div className="flex gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                        {!item.summary && (
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-primary" onClick={() => handleSummarize(item.id)} disabled={summarizing === item.id}>
                            <Sparkles className={`h-4 w-4 ${summarizing === item.id ? "animate-pulse" : ""}`} />
                          </Button>
                        )}
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive" onClick={() => handleDelete(item.id)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>

                    {item.summary && (
                      <p className="text-sm text-muted-foreground line-clamp-3">{item.summary}</p>
                    )}
                    {!item.summary && item.content && (
                      <p className="text-sm text-muted-foreground line-clamp-2">{item.content}</p>
                    )}
                    {item.url && (
                      <a href={item.url} target="_blank" rel="noopener noreferrer" className="text-sm text-primary hover:underline truncate block">{item.url}</a>
                    )}

                    {item.tags && item.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {item.tags.map(tag => (
                          <Badge key={tag} variant="secondary" className="text-xs bg-accent/30">{tag}</Badge>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </motion.div>
      )}
    </div>
  );
};

export default KnowledgeBase;
