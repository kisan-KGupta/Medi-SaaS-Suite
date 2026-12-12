import { useState } from "react";
import { PublicNavbar } from "@/components/public/PublicNavbar";
import { PublicFooter } from "@/components/public/PublicFooter";
import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import {
  Zap,
  ShieldCheck,
  Package,
  Users,
  CheckCircle,
  ArrowRight,
  Clock,
  Key,
  Building2,
  UserPlus,
  Lock
} from "lucide-react";

export default function Home() {
  const [, setLocation] = useLocation();
  const { login } = useAuth();
  const { toast } = useToast();
  const [creating, setCreating] = useState(false);
  const [accountForm, setAccountForm] = useState({
    pharmacyName: "",
    adminName: "",
    email: "",
    phone: "",
    address: "",
    password: "",
  });

  const handleQuickCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountForm.pharmacyName.trim() || !accountForm.adminName.trim() || !accountForm.email.trim() || !accountForm.password.trim()) {
      toast({ variant: "destructive", title: "Missing fields", description: "Please fill in pharmacy name, owner name, email, and password." });
      return;
    }
    if (accountForm.password.trim().length < 6) {
      toast({ variant: "destructive", title: "Weak password", description: "Password must be at least 6 characters." });
      return;
    }
    setCreating(true);
    try {
      const res = await fetch("/api/public/register-pharmacy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...accountForm,
          pharmacyName: accountForm.pharmacyName.trim(),
          adminName: accountForm.adminName.trim(),
          email: accountForm.email.trim(),
          password: accountForm.password.trim(),
          phone: accountForm.phone.trim(),
          address: accountForm.address.trim(),
        }),
      });
      const rawText = await res.text();
      let data: any = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        data = {};
      }
      if (!res.ok) {
        throw new Error(data.error || `Could not create pharmacy account (${res.status})`);
      }
      if (data.token) {
        login(data.token);
      }
      toast({ title: "Pharmacy Account Created!", description: `Welcome to ${accountForm.pharmacyName}. Redirecting to your dashboard...` });
      setLocation("/dashboard");
    } catch (err: any) {
      toast({ variant: "destructive", title: "Registration Failed", description: err.message || "Unexpected error" });
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-background selection:bg-primary/20">
      <PublicNavbar />

      {/* 3D Looping Video Hero Section */}
      <section className="relative overflow-hidden min-h-[82svh] flex items-center bg-[#f4f8f7] border-b border-border/40">
        {/* Background Looping 3D Pharmacy ERP Video */}
        <video
          src="/hero-pharmacy.mp4"
          autoPlay
          loop
          muted
          playsInline
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover object-right pointer-events-none select-none"
        />

        {/* Subtle left-side gradient scrim for crisp text readability */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#f4f8f7]/95 via-[#f4f8f7]/75 to-transparent lg:from-[#f4f8f7]/80 lg:via-[#f4f8f7]/25 lg:to-transparent pointer-events-none"
        />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full py-16 lg:py-24">
          <div className="max-w-xl space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-xs font-semibold text-primary backdrop-blur-sm">
              <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
              Next-Gen Cloud Pharmacy SaaS
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-slate-950 leading-[1.08]">
              Modern pharmacy,{" "}
              <span className="text-primary">simplified.</span>
            </h1>

            <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
              Empower your pharmacy with lightning-fast keyboard-first POS billing, automatic batch expiry alerts, granular staff permissions, and real-time cloud analytics.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3.5">
              <a href="#create-account">
                <Button size="lg" className="font-bold px-7 gap-2 shadow-lg shadow-primary/25 rounded-full">
                  Create Pharmacy Account <ArrowRight className="h-4 w-4" />
                </Button>
              </a>
              <Link href="/pricing">
                <Button size="lg" variant="outline" className="font-semibold px-7 rounded-full bg-white/80 backdrop-blur-sm border-slate-200 hover:bg-white">
                  View Pricing Plans
                </Button>
              </Link>
            </div>

            <div className="pt-4 flex flex-wrap items-center gap-x-6 gap-y-2.5 text-xs font-medium text-slate-600">
              <span className="flex items-center gap-1.5">
                <CheckCircle className="h-4 w-4 text-emerald-500" /> No credit card required
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle className="h-4 w-4 text-emerald-500" /> Setup in under 2 minutes
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle className="h-4 w-4 text-emerald-500" /> Isolated tenant security
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 3D Dynamic Interactive Showcase of Live Dashboard Image */}
      <section className="pb-20 pt-2 bg-background">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-5xl mx-auto group perspective-1000">
            <div className="relative rounded-2xl border border-primary/20 bg-card/80 p-3 sm:p-5 shadow-2xl shadow-primary/10 backdrop-blur-xl transition-all duration-700 ease-out transform-gpu group-hover:[transform:rotateX(3deg)_rotateY(-3deg)_scale(1.02)] group-hover:shadow-primary/25 group-hover:border-primary/40">
              
              {/* Top Browser Bar */}
              <div className="rounded-xl border border-border/80 bg-muted/90 px-4 py-3 border-b border-border flex items-center justify-between text-xs font-mono text-muted-foreground backdrop-blur-md">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-rose-500/90 shadow-sm" />
                  <div className="w-3 h-3 rounded-full bg-amber-500/90 shadow-sm" />
                  <div className="w-3 h-3 rounded-full bg-emerald-500/90 shadow-sm" />
                  <span className="ml-2 font-semibold text-foreground flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    Medi-SaaS — Real-Time Cloud Pharmacy Workspace
                  </span>
                </div>
                <div className="hidden sm:flex items-center gap-3">
                  <span className="px-2.5 py-0.5 rounded-full bg-primary/10 text-primary font-semibold text-[11px] border border-primary/20">
                    LIVE SaaS DASHBOARD
                  </span>
                </div>
              </div>

              {/* 3D Showcase Image Container */}
              <div className="relative rounded-xl overflow-hidden border border-border/60 bg-slate-950 mt-2 shadow-inner group/img">
                <img
                  src="/dashboard-preview.png"
                  alt="Medi-SaaS Pharmacy Dashboard Preview"
                  className="w-full h-auto object-cover rounded-xl transition-all duration-700 ease-out group-hover/img:scale-[1.01]"
                />
                
                {/* 3D Glass Light Reflection Sheen Effect */}
                <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/5 to-primary/10 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-700" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Core Features Overview */}
      <section className="py-16 sm:py-24 bg-card/40 border-y border-border/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto space-y-3 mb-16">
            <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Everything Your Pharmacy Needs to Thrive
            </h2>
            <p className="text-muted-foreground text-base">
              Built specifically for modern retail and wholesale pharmacies, with zero compromise on security or billing speed.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="p-6 rounded-2xl bg-card border border-border/80 shadow-sm space-y-4 hover:border-primary/50 transition-colors">
              <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                <Zap className="h-6 w-6" />
              </div>
              <h3 className="text-xl font-bold text-foreground">Keyboard-First POS Billing</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Scan barcodes, search generic & brand names, adjust quantity, and complete cash or credit checkout in seconds without touching the mouse.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-card border border-border/80 shadow-sm space-y-4 hover:border-primary/50 transition-colors">
              <div className="w-12 h-12 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
                <Clock className="h-6 w-6" />
              </div>
              <h3 className="text-xl font-bold text-foreground">Batch & Expiry Management</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Never sell an expired medicine. Automated 30/60/90-day expiry alert thresholds keep stock compliant and prevent inventory loss.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-card border border-border/80 shadow-sm space-y-4 hover:border-primary/50 transition-colors">
              <div className="w-12 h-12 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
                <Key className="h-6 w-6" />
              </div>
              <h3 className="text-xl font-bold text-foreground">Dynamic RBAC & Roles</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Create custom staff roles (Pharmacist, Cashier, Inventory Manager) with granular permissions for sales, purchases, medicine deletion, and reports.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-card border border-border/80 shadow-sm space-y-4 hover:border-primary/50 transition-colors">
              <div className="w-12 h-12 rounded-xl bg-sky-500/10 text-sky-600 flex items-center justify-center">
                <Package className="h-6 w-6" />
              </div>
              <h3 className="text-xl font-bold text-foreground">Inventory & Purchase Tracking</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Log purchases from suppliers with invoice tracking. Automatic stock increments when receiving shipments and auto-decrement on sales.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-card border border-border/80 shadow-sm space-y-4 hover:border-primary/50 transition-colors">
              <div className="w-12 h-12 rounded-xl bg-purple-500/10 text-purple-600 flex items-center justify-center">
                <Users className="h-6 w-6" />
              </div>
              <h3 className="text-xl font-bold text-foreground">Customer & Credit Ledgers</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Track customer purchase history and credit balances. Record partial or full credit payments with invoice generation.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-card border border-border/80 shadow-sm space-y-4 hover:border-primary/50 transition-colors">
              <div className="w-12 h-12 rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <h3 className="text-xl font-bold text-foreground">Multi-Tenant Cloud Security</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Strict backend tenant isolation ensures your pharmacy data, invoices, and sales reports remain 100% private and inaccessible to other pharmacies.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section className="py-16 sm:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto space-y-3 mb-16">
            <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Get Started in 3 Simple Steps
            </h2>
            <p className="text-muted-foreground text-base">
              No software installations or complex server setups required. Access your pharmacy from any browser.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 relative">
            <div className="flex flex-col items-center text-center p-6 rounded-xl bg-card border border-border space-y-4">
              <div className="w-12 h-12 rounded-full bg-primary text-primary-foreground font-bold text-lg flex items-center justify-center shadow-lg shadow-primary/20">
                1
              </div>
              <h3 className="text-lg font-bold text-foreground">Create Your Pharmacy</h3>
              <p className="text-sm text-muted-foreground">
                Sign up with your store name, contact email, and address in less than 60 seconds.
              </p>
            </div>

            <div className="flex flex-col items-center text-center p-6 rounded-xl bg-card border border-border space-y-4">
              <div className="w-12 h-12 rounded-full bg-primary text-primary-foreground font-bold text-lg flex items-center justify-center shadow-lg shadow-primary/20">
                2
              </div>
              <h3 className="text-lg font-bold text-foreground">Set Up Staff & Roles</h3>
              <p className="text-sm text-muted-foreground">
                Assign default roles (Pharmacy Admin, Pharmacist, Cashier) or define custom permission matrices.
              </p>
            </div>

            <div className="flex flex-col items-center text-center p-6 rounded-xl bg-card border border-border space-y-4">
              <div className="w-12 h-12 rounded-full bg-primary text-primary-foreground font-bold text-lg flex items-center justify-center shadow-lg shadow-primary/20">
                3
              </div>
              <h3 className="text-lg font-bold text-foreground">Start Billing & Tracking</h3>
              <p className="text-sm text-muted-foreground">
                Add your medicine stock, scan barcodes, and generate sales invoices effortlessly.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Create Pharmacy Account Section */}
      <section id="create-account" className="py-16 sm:py-24 bg-gradient-to-b from-background via-primary/5 to-background border-t border-border/60">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5 space-y-5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-xs font-semibold text-primary">
                <UserPlus className="h-3.5 w-3.5" /> Instant Pharmacy Onboarding
              </div>
              <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground leading-tight">
                Create an Account for Your Pharmacy Dashboard
              </h2>
              <p className="text-muted-foreground text-base leading-relaxed">
                Want a dedicated dashboard for your pharmacy? Register your store and admin login here in seconds and get immediate access to POS billing, inventory, and expiry tracking.
              </p>
              <ul className="space-y-3 text-sm text-foreground/85 pt-2">
                <li className="flex items-center gap-2.5">
                  <CheckCircle className="h-4 w-4 text-emerald-500 shrink-0" />
                  Isolated workspace for your pharmacy data &amp; staff
                </li>
                <li className="flex items-center gap-2.5">
                  <CheckCircle className="h-4 w-4 text-emerald-500 shrink-0" />
                  14-day free trial with full Professional features
                </li>
                <li className="flex items-center gap-2.5">
                  <CheckCircle className="h-4 w-4 text-emerald-500 shrink-0" />
                  Instant access — sign in directly to your dashboard
                </li>
              </ul>
              <div className="pt-2">
                <Link href="/register" className="text-sm font-semibold text-primary hover:underline inline-flex items-center gap-1">
                  Prefer the step-by-step plan wizard? Open full registration <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7">
              <form onSubmit={handleQuickCreate} className="rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-xl shadow-primary/5 space-y-5">
                <div className="flex items-center justify-between border-b border-border pb-4">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                      <Building2 className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-foreground">New Pharmacy Registration</h3>
                      <p className="text-xs text-muted-foreground">Creates your pharmacy workspace and admin account</p>
                    </div>
                  </div>
                  <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600">
                    <Lock className="h-3 w-3" /> Secure
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">Pharmacy Name *</label>
                    <Input
                      required
                      placeholder="e.g. Solution Pharmacy"
                      value={accountForm.pharmacyName}
                      onChange={(e) => setAccountForm((p) => ({ ...p, pharmacyName: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">Owner / Admin Name *</label>
                    <Input
                      required
                      placeholder="e.g. Dr. Aarav Sharma"
                      value={accountForm.adminName}
                      onChange={(e) => setAccountForm((p) => ({ ...p, adminName: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">Login Email / Username *</label>
                    <Input
                      required
                      type="email"
                      placeholder="owner@pharmacy.com"
                      value={accountForm.email}
                      onChange={(e) => setAccountForm((p) => ({ ...p, email: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">Phone Number</label>
                    <Input
                      placeholder="+977 9800000000"
                      value={accountForm.phone}
                      onChange={(e) => setAccountForm((p) => ({ ...p, phone: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">Address</label>
                    <Input
                      placeholder="City, Street Address"
                      value={accountForm.address}
                      onChange={(e) => setAccountForm((p) => ({ ...p, address: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">Password (min 6 chars) *</label>
                    <Input
                      required
                      type="password"
                      placeholder="Create a strong password"
                      value={accountForm.password}
                      onChange={(e) => setAccountForm((p) => ({ ...p, password: e.target.value }))}
                    />
                  </div>
                </div>

                <Button type="submit" size="lg" className="w-full h-11 font-semibold gap-2 shadow-md shadow-primary/20" disabled={creating}>
                  {creating ? "Creating Your Pharmacy..." : "Create Pharmacy & Open Dashboard"}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </form>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Banner */}
      <section className="py-16 bg-primary text-primary-foreground">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            Ready to Upgrade Your Pharmacy Operations?
          </h2>
          <p className="text-primary-foreground/85 text-base sm:text-lg max-w-2xl mx-auto">
            Join hundreds of pharmacy owners who trust Medi-SaaS for fast billing, inventory compliance, and multi-staff control.
          </p>
          <div className="pt-2 flex justify-center gap-4">
            <Link href="/register">
              <Button size="lg" variant="secondary" className="h-12 px-8 text-base font-bold gap-2">
                Start Free Trial Now <ArrowRight className="h-5 w-5" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      <PublicFooter />
    </div>
  );
}
