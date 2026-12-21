import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { customFetch } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import {
  Building,
  Plus,
  AlertTriangle,
  CheckCircle,
  Search,
  Edit3,
  KeyRound,
  Copy,
  Clock,
  XCircle,
  Sparkles,
} from "lucide-react";
import { LogoUploadField } from "@/components/LogoUploadField";

export function normalizeLogoUrl(url: string | null | undefined): string {
  if (!url) return "";
  const trimmed = url.trim();
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://") || trimmed.startsWith("data:")) {
    return trimmed;
  }
  if (trimmed.startsWith("/9j/")) return `data:image/jpeg;base64,${trimmed}`;
  if (trimmed.startsWith("iVBORw0KGgo")) return `data:image/png;base64,${trimmed}`;
  if (trimmed.startsWith("PHN2Zy") || trimmed.startsWith("<svg")) return `data:image/svg+xml;utf8,${trimmed}`;
  return `data:image/png;base64,${trimmed}`;
}

export default function Pharmacies() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [openModal, setOpenModal] = useState(false);
  const [editingPharmacy, setEditingPharmacy] = useState<any | null>(null);
  const [credPharmacy, setCredPharmacy] = useState<any | null>(null);
  const [issuedCreds, setIssuedCreds] = useState<{
    pharmacyName: string;
    username: string;
    password: string;
    endDate?: string | null;
  } | null>(null);
  const [search, setSearch] = useState("");

  const [credForm, setCredForm] = useState({
    username: "",
    password: "",
    autoGenerate: true,
  });

  const [form, setForm] = useState({
    name: "",
    logo: "",
    address: "",
    phone: "",
    email: "",
    adminName: "",
    adminEmail: "",
    adminPassword: "",
    planId: "professional",
  });

  const [editForm, setEditForm] = useState({
    id: 0,
    name: "",
    logo: "",
    address: "",
    phone: "",
    email: "",
  });

  const { data: pharmacies, isLoading } = useQuery({
    queryKey: ["/api/saas/pharmacies"],
    queryFn: () => customFetch<any[]>("/api/saas/pharmacies"),
  });

  const { data: requests } = useQuery({
    queryKey: ["/api/saas/requests"],
    queryFn: () => customFetch<any[]>("/api/saas/requests"),
  });

  const pendingRequests = requests?.filter((r) => r.status === "PENDING") ?? [];

  const approveRequestMutation = useMutation({
    mutationFn: async (reqId: number) => {
      return await customFetch<any>(`/api/saas/requests/${reqId}/approve`, {
        method: "POST",
        body: JSON.stringify({ trialDays: 30 }),
      });
    },
    onSuccess: (data) => {
      toast({ title: "Pharmacy Approved", description: "1-Month free trial started and credentials generated." });
      queryClient.invalidateQueries({ queryKey: ["/api/saas/requests"] });
      queryClient.invalidateQueries({ queryKey: ["/api/saas/pharmacies"] });
      queryClient.invalidateQueries({ queryKey: ["/api/saas/subscriptions"] });
      setIssuedCreds({
        pharmacyName: data.pharmacy.name,
        username: data.credentials.username,
        password: data.credentials.password,
        endDate: data.subscription?.endDate ?? null,
      });
    },
    onError: (err: any) => {
      toast({ variant: "destructive", title: "Approval Failed", description: err?.data?.error || err.message });
    },
  });

  const rejectRequestMutation = useMutation({
    mutationFn: async (reqId: number) => {
      return await customFetch(`/api/saas/requests/${reqId}/reject`, { method: "POST" });
    },
    onSuccess: () => {
      toast({ title: "Request Rejected" });
      queryClient.invalidateQueries({ queryKey: ["/api/saas/requests"] });
    },
  });

  const createPharmacyMutation = useMutation({
    mutationFn: async (data: typeof form) => {
      return await customFetch("/api/saas/pharmacies", {
        method: "POST",
        body: JSON.stringify({
          ...data,
          logo: normalizeLogoUrl(data.logo),
        }),
      });
    },
    onSuccess: () => {
      toast({ title: "Pharmacy Onboarded", description: "New pharmacy and admin user created." });
      queryClient.invalidateQueries({ queryKey: ["/api/saas/pharmacies"] });
      setOpenModal(false);
      setForm({ name: "", logo: "", address: "", phone: "", email: "", adminName: "", adminEmail: "", adminPassword: "", planId: "professional" });
    },
    onError: (err: any) => {
      toast({ variant: "destructive", title: "Error", description: err?.data?.error || err.message });
    },
  });

  const editPharmacyMutation = useMutation({
    mutationFn: async (data: typeof editForm) => {
      return await customFetch(`/api/saas/pharmacies/${data.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: data.name,
          logo: normalizeLogoUrl(data.logo),
          address: data.address,
          phone: data.phone,
          email: data.email,
        }),
      });
    },
    onSuccess: () => {
      toast({ title: "Pharmacy Updated", description: "Pharmacy details updated successfully." });
      queryClient.invalidateQueries({ queryKey: ["/api/saas/pharmacies"] });
      setEditingPharmacy(null);
    },
    onError: (err: any) => {
      toast({ variant: "destructive", title: "Error", description: err?.data?.error || err.message });
    },
  });

  const updateCredsMutation = useMutation({
    mutationFn: async ({ id, username, password, autoGenerate }: { id: number; username: string; password: string; autoGenerate: boolean }) => {
      return await customFetch<any>(`/api/saas/pharmacies/${id}/credentials`, {
        method: "PATCH",
        body: JSON.stringify({
          username,
          password: autoGenerate ? undefined : password,
          autoGenerate,
        }),
      });
    },
    onSuccess: (data) => {
      toast({ title: "Credentials Updated", description: "Pharmacy admin login ID / password updated." });
      queryClient.invalidateQueries({ queryKey: ["/api/saas/pharmacies"] });
      const pharmName = credPharmacy?.name ?? "Pharmacy";
      setCredPharmacy(null);
      if (data.password) {
        setIssuedCreds({
          pharmacyName: pharmName,
          username: data.username,
          password: data.password,
        });
      }
    },
    onError: (err: any) => {
      toast({ variant: "destructive", title: "Update Failed", description: err?.data?.error || err.message });
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) => {
      return await customFetch(`/api/saas/pharmacies/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
    },
    onSuccess: (_, variables) => {
      toast({ title: "Status Updated", description: `Pharmacy status set to ${variables.status}.` });
      queryClient.invalidateQueries({ queryKey: ["/api/saas/pharmacies"] });
    },
  });

  const filtered = pharmacies?.filter((p: any) =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    p.adminEmail?.toLowerCase().includes(search.toLowerCase())
  );

  const openEditModal = (p: any) => {
    setEditForm({
      id: p.id,
      name: p.name || "",
      logo: p.logo || "",
      address: p.address || "",
      phone: p.phone || "",
      email: p.email || "",
    });
    setEditingPharmacy(p);
  };

  const openCredModal = (p: any) => {
    setCredForm({
      username: p.adminEmail || "",
      password: "",
      autoGenerate: true,
    });
    setCredPharmacy(p);
  };

  const copyCreds = () => {
    if (!issuedCreds) return;
    const text = `AushadhiOS Login Details (${issuedCreds.pharmacyName})\nLogin URL: ${window.location.origin}/login\nUsername: ${issuedCreds.username}\nPassword: ${issuedCreds.password}${
      issuedCreds.endDate ? `\nFree Trial Ends: ${new Date(issuedCreds.endDate).toLocaleDateString()}` : ""
    }`;
    navigator.clipboard.writeText(text);
    toast({ title: "Copied to clipboard" });
  };

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground tracking-tight flex items-center gap-2">
            <Building className="h-6 w-6 text-primary" /> Pharmacy Tenants &amp; Credentials
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Approve 1-month free trial requests, issue or reset Login IDs &amp; Passwords, and control tenant access.
          </p>
        </div>

        <Dialog open={openModal} onOpenChange={setOpenModal}>
          <DialogTrigger asChild>
            <Button className="font-bold gap-2">
              <Plus className="h-4 w-4" /> Create / Onboard Pharmacy
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Onboard New Pharmacy</DialogTitle>
            </DialogHeader>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                createPharmacyMutation.mutate(form);
              }}
              className="space-y-4 pt-2"
            >
              <div>
                <label className="text-xs font-semibold text-foreground">Pharmacy Name</label>
                <Input required placeholder="City Care Pharmacy" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1" />
              </div>

              <LogoUploadField value={form.logo} onChange={(dataUrl) => setForm({ ...form, logo: dataUrl })} label="Pharmacy Logo Photo" />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-foreground">Phone</label>
                  <Input placeholder="+977-9800000" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="mt-1" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-foreground">Address</label>
                  <Input placeholder="Kathmandu" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="mt-1" />
                </div>
              </div>

              <div className="pt-2 border-t border-border space-y-3">
                <div className="text-xs font-bold text-foreground uppercase tracking-wider">Pharmacy Admin User</div>
                <div>
                  <label className="text-xs font-semibold text-foreground">Admin Full Name</label>
                  <Input required placeholder="Dr. Rajesh Kumar" value={form.adminName} onChange={(e) => setForm({ ...form, adminName: e.target.value })} className="mt-1" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-foreground">Admin Email (Login Username)</label>
                  <Input required type="email" placeholder="rajesh@pharmacy.com" value={form.adminEmail} onChange={(e) => setForm({ ...form, adminEmail: e.target.value })} className="mt-1" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-foreground">Temporary Password</label>
                  <Input required type="password" placeholder="Set temporary password" value={form.adminPassword} onChange={(e) => setForm({ ...form, adminPassword: e.target.value })} className="mt-1" />
                </div>
              </div>

              <div className="pt-4 flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setOpenModal(false)}>Cancel</Button>
                <Button type="submit" disabled={createPharmacyMutation.isPending} className="font-bold">
                  {createPharmacyMutation.isPending ? "Onboarding..." : "Create Pharmacy"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Pending 1-Month Free Trial Requests */}
      {pendingRequests.length > 0 && (
        <div className="rounded-xl border border-[#0D9488]/30 bg-[#F0FDFA] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#0F766E]" />
              Pending 1-Month Free Trial Requests ({pendingRequests.length})
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {pendingRequests.map((req: any) => (
              <div key={req.id} className="rounded-xl border border-[#E2E8F0] bg-white p-4 flex flex-col justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-[#0F172A]">{req.pharmacyName}</span>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#CCFBF1] text-[#0F766E] uppercase">
                      {req.planId}
                    </span>
                  </div>
                  <div className="text-xs text-[#475569]">
                    Owner: <strong>{req.ownerName}</strong> · {req.email}
                  </div>
                  <div className="text-xs text-[#475569]">
                    {req.phone || "No phone"} · {req.address || "No address"}
                  </div>
                  {req.notes && <div className="text-xs text-[#475569] italic">"{req.notes}"</div>}
                </div>
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => rejectRequestMutation.mutate(req.id)}
                    disabled={rejectRequestMutation.isPending}
                    className="text-xs text-[#B91C1C] border-[#FECACA] hover:bg-[#FEF2F2] gap-1"
                  >
                    <XCircle className="h-3.5 w-3.5" /> Reject
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => approveRequestMutation.mutate(req.id)}
                    disabled={approveRequestMutation.isPending}
                    className="text-xs bg-[#0F766E] hover:bg-[#115E59] text-white gap-1"
                  >
                    <KeyRound className="h-3.5 w-3.5" /> Approve &amp; Generate ID/Pass
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Issued Credentials Modal (Copy & Send to Customer) */}
      <Dialog open={!!issuedCreds} onOpenChange={(open) => !open && setIssuedCreds(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-[#0F766E]">
              <KeyRound className="h-5 w-5" /> Issued Login Credentials
            </DialogTitle>
          </DialogHeader>
          {issuedCreds && (
            <div className="space-y-4 pt-2">
              <p className="text-xs text-[#475569]">
                Share these login details with <strong>{issuedCreds.pharmacyName}</strong>:
              </p>
              <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 space-y-2 text-sm font-mono">
                <div><span className="text-[#475569]">Username:</span> <strong>{issuedCreds.username}</strong></div>
                <div><span className="text-[#475569]">Password:</span> <strong>{issuedCreds.password}</strong></div>
                {issuedCreds.endDate && (
                  <div className="text-xs font-sans text-[#047857]">
                    1-Month Free Trial active until: <strong>{new Date(issuedCreds.endDate).toLocaleDateString()}</strong>
                  </div>
                )}
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setIssuedCreds(null)}>Close</Button>
                <Button onClick={copyCreds} className="bg-[#0F766E] hover:bg-[#115E59] text-white gap-1.5">
                  <Copy className="h-4 w-4" /> Copy Credentials
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Reset / Edit ID & Password Modal */}
      <Dialog open={!!credPharmacy} onOpenChange={(open) => !open && setCredPharmacy(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Control ID &amp; Password — {credPharmacy?.name}</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (credPharmacy) {
                updateCredsMutation.mutate({ id: credPharmacy.id, ...credForm });
              }
            }}
            className="space-y-4 pt-2"
          >
            <div>
              <label className="text-xs font-semibold text-foreground">Admin Login ID / Username</label>
              <Input
                required
                value={credForm.username}
                onChange={(e) => setCredForm((p) => ({ ...p, username: e.target.value }))}
                className="mt-1"
              />
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={credForm.autoGenerate}
                onChange={(e) => setCredForm((p) => ({ ...p, autoGenerate: e.target.checked }))}
              />
              Auto-generate strong password (recommended)
            </label>
            {!credForm.autoGenerate && (
              <div>
                <label className="text-xs font-semibold text-foreground">New Password</label>
                <Input
                  required
                  type="text"
                  placeholder="Minimum 6 characters"
                  value={credForm.password}
                  onChange={(e) => setCredForm((p) => ({ ...p, password: e.target.value }))}
                  className="mt-1"
                />
              </div>
            )}
            <div className="pt-2 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setCredPharmacy(null)}>Cancel</Button>
              <Button type="submit" disabled={updateCredsMutation.isPending} className="bg-[#0F766E] hover:bg-[#115E59] text-white">
                {updateCredsMutation.isPending ? "Saving..." : "Save Credentials"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Pharmacy Modal */}
      <Dialog open={!!editingPharmacy} onOpenChange={(open) => !open && setEditingPharmacy(null)}>
        <DialogContent className="sm:max-w-md max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Pharmacy Details</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              editPharmacyMutation.mutate(editForm);
            }}
            className="space-y-4 pt-2"
          >
            <div>
              <label className="text-xs font-semibold text-foreground">Pharmacy Name</label>
              <Input required value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} className="mt-1" />
            </div>
            <LogoUploadField value={editForm.logo} onChange={(dataUrl) => setEditForm({ ...editForm, logo: dataUrl })} label="Pharmacy Logo Photo" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-foreground">Phone</label>
                <Input value={editForm.phone} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} className="mt-1" />
              </div>
              <div>
                <label className="text-xs font-semibold text-foreground">Address</label>
                <Input value={editForm.address} onChange={(e) => setEditForm({ ...editForm, address: e.target.value })} className="mt-1" />
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-foreground">Pharmacy Email</label>
              <Input type="email" value={editForm.email} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} className="mt-1" />
            </div>
            <div className="pt-4 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setEditingPharmacy(null)}>Cancel</Button>
              <Button type="submit" disabled={editPharmacyMutation.isPending} className="font-bold">
                {editPharmacyMutation.isPending ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Filter Bar */}
      <div className="max-w-sm relative">
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Search pharmacy by name or admin..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
      </div>

      {/* Pharmacies Table */}
      <div className="bg-card border border-border rounded-xl overflow-x-auto shadow-sm">
        <table className="w-full min-w-[780px] text-left text-sm">
          <thead className="bg-muted/50 font-semibold text-muted-foreground border-b border-border">
            <tr>
              <th className="p-3.5">Pharmacy</th>
              <th className="p-3.5">Admin Login ID</th>
              <th className="p-3.5">Plan / Trial</th>
              <th className="p-3.5">Status</th>
              <th className="p-3.5">Created</th>
              <th className="p-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {isLoading ? (
              <tr><td colSpan={6} className="p-8 text-center text-muted-foreground">Loading pharmacy tenants...</td></tr>
            ) : filtered?.length === 0 ? (
              <tr><td colSpan={6} className="p-8 text-center text-muted-foreground">No pharmacies found.</td></tr>
            ) : (
              filtered?.map((p: any) => (
                <tr key={p.id} className="hover:bg-muted/30 transition-colors">
                  <td className="p-3.5 font-bold text-foreground">
                    <div className="flex items-center gap-3">
                      {p.logo ? (
                        <img src={p.logo} alt={p.name} className="h-9 w-9 rounded-lg object-contain border border-border bg-white shadow-xs" />
                      ) : (
                        <div className="h-9 w-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center font-bold text-xs">
                          <Building className="h-4 w-4" />
                        </div>
                      )}
                      <div>
                        <div className="font-bold text-foreground text-sm">{p.name}</div>
                        <div className="text-xs text-muted-foreground font-normal">{p.address || "No address"}</div>
                      </div>
                    </div>
                  </td>
                  <td className="p-3.5 text-muted-foreground font-mono text-xs">{p.adminEmail}</td>
                  <td className="p-3.5">
                    <div className="font-medium text-xs text-[#0F172A]">{p.planName}</div>
                    <div className="text-[11px] text-[#475569] flex items-center gap-1 mt-0.5 tabular-nums">
                      <Clock className="h-3 w-3" />
                      {p.subscriptionStatus}
                      {p.daysRemaining !== null && p.daysRemaining !== undefined && (
                        <span>({p.daysRemaining > 0 ? `${p.daysRemaining}d left` : "Expired"})</span>
                      )}
                    </div>
                  </td>
                  <td className="p-3.5">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                        p.status === "ACTIVE" ? "bg-emerald-500/10 text-emerald-600" : "bg-rose-500/10 text-rose-600"
                      }`}
                    >
                      {p.status === "ACTIVE" ? <CheckCircle className="h-3 w-3" /> : <AlertTriangle className="h-3 w-3" />}
                      {p.status}
                    </span>
                  </td>
                  <td className="p-3.5 text-xs text-muted-foreground tabular-nums">
                    {new Date(p.createdAt).toLocaleDateString()}
                  </td>
                  <td className="p-3.5 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <Button size="sm" variant="outline" onClick={() => openCredModal(p)} className="h-8 px-2.5 text-xs gap-1 font-semibold">
                        <KeyRound className="h-3.5 w-3.5" /> ID/Pass
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => openEditModal(p)} className="h-8 px-2 text-xs gap-1 font-semibold text-muted-foreground hover:text-foreground">
                        <Edit3 className="h-3.5 w-3.5" /> Edit
                      </Button>
                      {p.status === "ACTIVE" ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => updateStatusMutation.mutate({ id: p.id, status: "SUSPENDED" })}
                          className="h-8 text-rose-500 hover:text-rose-600 hover:bg-rose-500/10 text-xs font-semibold"
                        >
                          Suspend
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => updateStatusMutation.mutate({ id: p.id, status: "ACTIVE" })}
                          className="h-8 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-500/10 text-xs font-semibold"
                        >
                          Activate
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
