import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import AdminLayout from "@/components/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useEffect, useState } from "react";
import { toast } from "sonner";

/** Site-wide switches that take effect without a new build. */
export default function AdminSettings() {
  const { user } = useAuth();
  const utils = trpc.useUtils();
  const { data, isLoading } = trpc.siteSettings.getAssistantName.useQuery();
  const set = trpc.siteSettings.setAssistantName.useMutation({
    onSuccess: (r) => {
      utils.siteSettings.getAssistantName.setData(undefined, r);
      toast.success(`The assistant is now called "${r.name}". Pages pick it up within a minute (the app on its next start).`);
    },
    onError: (e) => toast.error(e.message),
  });

  const appUrl = trpc.siteSettings.getChatGptAppUrl.useQuery();
  const [url, setUrl] = useState("");
  useEffect(() => { if (appUrl.data) setUrl(appUrl.data.url); }, [appUrl.data]);
  const saveUrl = trpc.siteSettings.setChatGptAppUrl.useMutation({
    onSuccess: (r) => {
      utils.siteSettings.getChatGptAppUrl.setData(undefined, r);
      toast.success(r.url ? "Saved. The home page shows the Connect button within a minute." : "Cleared. The home page shows the developer-mode steps again.");
    },
    onError: (e) => toast.error(e.message),
  });

  if (user?.role !== "admin") {
    return <div className="flex min-h-screen items-center justify-center"><p className="text-muted-foreground">Admin access required.</p></div>;
  }

  const rebecca = data?.name === "Rebecca";
  return (
    <AdminLayout>
      <div className="max-w-2xl space-y-6">
        <h1 className="text-2xl font-semibold">Settings</h1>
        <Card>
          <CardHeader><CardTitle>Assistant name</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="font-medium">Use Rebecca's name</p>
                <p className="text-sm text-muted-foreground">
                  Off: "Ask EVEEVO", "EVEEVO Review". On: "Ask Rebecca", "Rebecca's Review". Only switch on once Rebecca has approved the use of her name.
                  The cartoon shows either way. Website and app follow this setting; no new build needed.
                </p>
              </div>
              <Switch checked={rebecca} disabled={isLoading || set.isPending}
                onCheckedChange={(on) => set.mutate({ name: on ? "Rebecca" : "EVEEVO" })} aria-label="Use Rebecca's name" />
            </div>
            <p className="text-sm">Now showing: <strong>{isLoading ? "…" : rebecca ? "Ask Rebecca" : "Ask EVEEVO"}</strong></p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>EVEEVO in ChatGPT</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Once OpenAI publishes the EVEEVO app, paste its link from ChatGPT's app directory (https://chatgpt.com/…). The home page then says
              "Search EVEEVO in ChatGPT's apps, or use the link below to connect" with a Connect button. Leave empty to keep showing the developer-mode steps.
            </p>
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); saveUrl.mutate({ url }); }}>
              <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://chatgpt.com/apps/…" />
              <Button type="submit" disabled={saveUrl.isPending || appUrl.isLoading}>Save</Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}
