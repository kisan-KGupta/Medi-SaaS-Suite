import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { customFetch } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { CreditCard, CheckCircle, Clock, AlertTriangle, CalendarPlus, Ban } from "lucide-react";

export default function Subscriptions() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: subscriptions, isLoading } = useQuery({
    queryKey: ["/api/saas/subscriptions"],
    queryFn: () => customFetch<any[]>("/api/saas/subscriptions"),
  });

  const updateSubMutation = useMutation({
    mutationFn: async ({ id, status, endDate }: { id: number; status?: string; endDate?: string }) => {
      return await customFetch(`/api/saas/subscriptions/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status, endDate }),
      });
    },
    onSuccess: () => {
      toast({ title: "Subscription Updated" });
      queryClient.invalidateQueries({ queryKey: ["/api/saas/subscriptions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/saas/pharmacies"] });
    },
    onError: (err: any) => {
      toast({ variant: "destructive", title: "Update Failed", description: err?.data?.error || err.message });
    },
  });

  const extendDays = (sub: any, days: number, nextStatus: string) => {
    const base = sub.endDate && new Date(sub.endDate).getTime() > Date.now()
      ? new Date(sub.endDate).getTime()
      : Date.now();
    const newEnd = new Date(base + days * 24 * 60 * 60 * 1000).toISOString();
    updateSubMutation.mutate({ id: sub.id, status: nextStatus, endDate: newEnd });
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="border-b border-border pb-4">
        <h1 className="text-2xl font-bold text-foreground tracking-tight flex items-center gap-2">
          <CreditCard className="h-6 w-6 text-primary" /> Subscription &amp; Trial Control
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Track 1-month free trials, activate paid plans, extend expiration dates, or suspend expired accounts.
        </p>
      </div>

      <div className="bg-card border border-border rounded-xl overflow-x-auto shadow-sm">
        <table className="w-full min-w-[780px] text-left text-sm">
          <thead className="bg-muted/50 font-semibold text-muted-foreground border-b border-border">
            <tr>
              <th className="p-3.5">Pharmacy Name</th>
              <th className="p-3.5">Plan</th>
              <th className="p-3.5">Monthly Price</th>
              <th className="p-3.5">Status</th>
              <th className="p-3.5">Start Date</th>
              <th className="p-3.5">End Date / Remaining</th>
              <th className="p-3.5 text-right">Controls</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {isLoading ? (
              <tr>
                <td colSpan={7} className="p-8 text-center text-muted-foreground">
                  Loading subscriptions...
                </td>
              </tr>
            ) : subscriptions?.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-8 text-center text-muted-foreground">
                  No active subscriptions found.
                </td>
              </tr>
            ) : (
              subscriptions?.map((s: any) => (
                <tr key={s.id} className="hover:bg-muted/30 transition-colors">
                  <td className="p-3.5 font-bold text-foreground">{s.pharmacyName}</td>
                  <td className="p-3.5 font-medium">{s.planName}</td>
                  <td className="p-3.5 font-mono text-xs tabular-nums">NPR {s.priceMonthly}/mo</td>
                  <td className="p-3.5">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                        s.status === "ACTIVE"
                          ? "bg-emerald-500/10 text-emerald-600"
                          : s.status === "TRIAL"
                          ? "bg-sky-500/10 text-sky-600"
                          : "bg-rose-500/10 text-rose-600"
                      }`}
                    >
                      {s.status === "ACTIVE" ? (
                        <CheckCircle className="h-3 w-3" />
                      ) : s.status === "TRIAL" ? (
                        <Clock className="h-3 w-3" />
                      ) : (
                        <AlertTriangle className="h-3 w-3" />
                      )}
                      {s.status}
                    </span>
                  </td>
                  <td className="p-3.5 text-xs text-muted-foreground tabular-nums">
                    {new Date(s.startDate).toLocaleDateString()}
                  </td>
                  <td className="p-3.5 text-xs text-muted-foreground tabular-nums">
                    {s.endDate ? (
                      <div>
                        <div>{new Date(s.endDate).toLocaleDateString()}</div>
                        <div className={`text-[11px] font-medium ${s.daysRemaining !== null && s.daysRemaining <= 5 ? "text-[#B91C1C]" : "text-[#047857]"}`}>
                          {s.daysRemaining !== null ? (s.daysRemaining > 0 ? `${s.daysRemaining} days left` : "Expired") : ""}
                        </div>
                      </div>
                    ) : (
                      "No expiry"
                    )}
                  </td>
                  <td className="p-3.5 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => extendDays(s, 30, "TRIAL")}
                        disabled={updateSubMutation.isPending}
                        className="h-8 text-xs gap-1"
                        title="Extend 30-day free trial"
                      >
                        <CalendarPlus className="h-3.5 w-3.5" /> +30d Trial
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => extendDays(s, 30, "ACTIVE")}
                        disabled={updateSubMutation.isPending}
                        className="h-8 text-xs bg-[#0F766E] hover:bg-[#115E59] text-white"
                      >
                        Activate Paid (+30d)
                      </Button>
                      {s.status !== "EXPIRED" && s.status !== "SUSPENDED" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => updateSubMutation.mutate({ id: s.id, status: "EXPIRED" })}
                          disabled={updateSubMutation.isPending}
                          className="h-8 text-xs text-[#B91C1C] border-[#FECACA] hover:bg-[#FEF2F2] gap-1"
                        >
                          <Ban className="h-3.5 w-3.5" /> Expire
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
