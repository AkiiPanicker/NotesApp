import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FileText, Link, Upload, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";

interface UploadModalProps {
  onUploaded?: () => void;
  trigger?: React.ReactNode;
}

export function UploadModal({ onUploaded, trigger }: UploadModalProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const { user } = useAuth();
  const { toast } = useToast();

  // Note fields
  const [noteTitle, setNoteTitle] = useState("");
  const [noteContent, setNoteContent] = useState("");

  // Link fields
  const [linkTitle, setLinkTitle] = useState("");
  const [linkUrl, setLinkUrl] = useState("");

  // PDF fields
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfTitle, setPdfTitle] = useState("");

  const reset = () => {
    setNoteTitle(""); setNoteContent("");
    setLinkTitle(""); setLinkUrl("");
    setPdfFile(null); setPdfTitle("");
  };

  const handleSaveNote = async () => {
    if (!user || !noteTitle.trim()) return;
    setLoading(true);
    const { error } = await supabase.from("knowledge_items").insert({
      user_id: user.id, title: noteTitle, type: "note", content: noteContent,
    });
    setLoading(false);
    if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Note saved!" });
    reset(); setOpen(false); onUploaded?.();
  };

  const handleSaveLink = async () => {
    if (!user || !linkTitle.trim() || !linkUrl.trim()) return;
    setLoading(true);
    const { error } = await supabase.from("knowledge_items").insert({
      user_id: user.id, title: linkTitle, type: "link", url: linkUrl,
    });
    setLoading(false);
    if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Link saved!" });
    reset(); setOpen(false); onUploaded?.();
  };

  const handleUploadPdf = async () => {
    if (!user || !pdfFile || !pdfTitle.trim()) return;
    setLoading(true);
    const filePath = `${user.id}/${Date.now()}_${pdfFile.name}`;
    const { error: uploadError } = await supabase.storage.from("knowledge-files").upload(filePath, pdfFile);
    if (uploadError) { setLoading(false); toast({ title: "Upload failed", description: uploadError.message, variant: "destructive" }); return; }

    const { error } = await supabase.from("knowledge_items").insert({
      user_id: user.id, title: pdfTitle, type: "pdf", file_path: filePath,
    });
    setLoading(false);
    if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); return; }
    toast({ title: "PDF uploaded!" });
    reset(); setOpen(false); onUploaded?.();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button className="neon-glow-blue">
            <Plus className="mr-2 h-4 w-4" /> Add Knowledge
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="glass-strong border-border/50 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">Add Knowledge</DialogTitle>
        </DialogHeader>
        <Tabs defaultValue="note" className="mt-2">
          <TabsList className="w-full glass">
            <TabsTrigger value="note" className="flex-1 gap-2"><FileText className="h-4 w-4" /> Note</TabsTrigger>
            <TabsTrigger value="link" className="flex-1 gap-2"><Link className="h-4 w-4" /> Link</TabsTrigger>
            <TabsTrigger value="pdf" className="flex-1 gap-2"><Upload className="h-4 w-4" /> PDF</TabsTrigger>
          </TabsList>

          <TabsContent value="note" className="space-y-3 mt-4">
            <div><Label>Title</Label><Input value={noteTitle} onChange={e => setNoteTitle(e.target.value)} placeholder="Note title" className="glass border-border/50 mt-1" /></div>
            <div><Label>Content</Label><Textarea value={noteContent} onChange={e => setNoteContent(e.target.value)} placeholder="Write your note..." className="glass border-border/50 mt-1 min-h-[120px]" /></div>
            <Button onClick={handleSaveNote} disabled={loading || !noteTitle.trim()} className="w-full neon-glow-blue">{loading ? "Saving..." : "Save Note"}</Button>
          </TabsContent>

          <TabsContent value="link" className="space-y-3 mt-4">
            <div><Label>Title</Label><Input value={linkTitle} onChange={e => setLinkTitle(e.target.value)} placeholder="Link title" className="glass border-border/50 mt-1" /></div>
            <div><Label>URL</Label><Input value={linkUrl} onChange={e => setLinkUrl(e.target.value)} placeholder="https://..." className="glass border-border/50 mt-1" /></div>
            <Button onClick={handleSaveLink} disabled={loading || !linkTitle.trim() || !linkUrl.trim()} className="w-full neon-glow-blue">{loading ? "Saving..." : "Save Link"}</Button>
          </TabsContent>

          <TabsContent value="pdf" className="space-y-3 mt-4">
            <div><Label>Title</Label><Input value={pdfTitle} onChange={e => setPdfTitle(e.target.value)} placeholder="PDF title" className="glass border-border/50 mt-1" /></div>
            <div>
              <Label>File</Label>
              <Input type="file" accept=".pdf" onChange={e => setPdfFile(e.target.files?.[0] || null)} className="glass border-border/50 mt-1" />
            </div>
            <Button onClick={handleUploadPdf} disabled={loading || !pdfFile || !pdfTitle.trim()} className="w-full neon-glow-blue">{loading ? "Uploading..." : "Upload PDF"}</Button>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
