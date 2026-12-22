import { useState } from "react";
import { PublicNavbar } from "@/components/public/PublicNavbar";
import { PublicFooter } from "@/components/public/PublicFooter";
import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { customFetch } from "@workspace/api-client-react";
import {
  Zap,
  ShieldCheck,
  Package,
  Users,
  CheckCircle2,
  ArrowRight,
  BarChart3,
  LayoutDashboard,
  ShoppingCart,
  AlertTriangle,
  Truck,
  FileText,
  Settings,
  Plus,
  Search,
  Lock,
  Building2,
} from "lucide-react";

export default function Home() {
  const { toast } = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [accountForm, setAccountForm] = useState({
    pharmacyName: "",
    adminName: "",
    email: "",
    phone: "",
    address: "",
    notes: "",
  });

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !accountForm.pharmacyName.trim() ||
      !accountForm.adminName.trim() ||
      !accountForm.email.trim()
    ) {
      toast({
        variant: "destructive",
        title: "Missing required fields",
        description: "Please fill in pharmacy name, owner name, and email.",
      });
      return;
    }
    setSubmitting(true);
    try {
      await customFetch<any>("/api/public/request-pharmacy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pharmacyName: accountForm.pharmacyName.trim(),
          ownerName: accountForm.adminName.trim(),
          email: accountForm.email.trim(),
          phone: accountForm.phone.trim(),
          address: accountForm.address.trim(),
          notes: accountForm.notes.trim(),
        }),
      });
      setSubmitted(true);
      toast({
        title: "Request Submitted",
        description: "We received your 1-month free trial request. Our team will send your login ID & password shortly.",
      });
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "Request Failed",
        description: err?.data?.error || err?.message || "Unexpected error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#334155]">
      <PublicNavbar />

      {/* Hero Section — Option 1 Premium Medical SaaS */}
      <section className="relative overflow-hidden bg-gradient-to-br from-white via-[#F0FDFA] to-[#CCFBF1]/45 border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left Copy */}
            <div className="lg:col-span-5 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#CCFBF1] border border-[#0D9488]/20 text-xs font-semibold text-[#0F766E]">
                <Package className="h-3.5 w-3.5" /> Modern Pharmacy ERP
              </div>

              <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-[#0F172A] leading-[1.1]">
                Run Your Pharmacy Smarter with{" "}
                <span className="text-[#0F766E]">AushadhiOS.</span>
              </h1>

              <p className="text-base sm:text-lg text-[#475569] leading-relaxed">
                A complete cloud ERP for pharmacies — manage billing, inventory, expiry alerts, supplier payments and real-time business analytics in one powerful platform.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a href="#create-account">
                  <Button
                    size="lg"
                    className="h-11 px-6 rounded-lg bg-[#0F766E] hover:bg-[#115E59] active:bg-[#134E4A] text-white font-semibold gap-2 shadow-sm"
                  >
                    Create Pharmacy Account <ArrowRight className="h-4 w-4" />
                  </Button>
                </a>
                <Link href="/pricing">
                  <Button
                    size="lg"
                    variant="outline"
                    className="h-11 px-6 rounded-lg bg-white border-[#E2E8F0] text-[#0F172A] hover:bg-[#F8FAFC] font-semibold"
                  >
                    View Pricing
                  </Button>
                </Link>
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-[#475569]">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#047857]" /> No credit card required
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#047857]" /> Setup in under 2 minutes
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#047857]" /> Secure & cloud-based
                </span>
              </div>
            </div>

            {/* Right Product Dashboard Preview */}
            <div className="lg:col-span-7">
              <div className="rounded-2xl border border-[#E2E8F0] bg-white shadow-xl overflow-hidden">
                {/* Browser Top Bar */}
                <div className="h-9 bg-[#F8FAFC] border-b border-[#E2E8F0] px-4 flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#E2E8F0]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#E2E8F0]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#E2E8F0]" />
                  </div>
                  <div className="text-[11px] font-medium text-[#475569] bg-white border border-[#E2E8F0] rounded px-3 py-0.5">
                    aushadhios.khojinfo.com/dashboard
                  </div>
                  <div className="w-10" />
                </div>

                {/* App Shell Preview */}
                <div className="grid grid-cols-12 min-h-[360px]">
                  {/* Dark Navy Sidebar */}
                  <div className="hidden sm:flex sm:col-span-3 bg-[#0F172A] text-slate-300 flex-col p-3 justify-between">
                    <div className="space-y-4">
                      <div className="flex items-center gap-2 px-1.5 py-1">
                        <img src="/logo-icon.svg" alt="AushadhiOS" className="w-6 h-6 rounded" />
                        <span className="text-xs font-bold text-white">AushadhiOS</span>
                      </div>
                      <div className="space-y-1 text-[11px]">
                        {[
                          { label: "Dashboard", icon: LayoutDashboard, active: true },
                          { label: "Billing / POS", icon: ShoppingCart },
                          { label: "Medicines", icon: Package },
                          { label: "Expiry Alerts", icon: AlertTriangle },
                          { label: "Purchases", icon: Truck },
                          { label: "Reports", icon: FileText },
                          { label: "Settings", icon: Settings },
                        ].map((item) => (
                          <div
                            key={item.label}
                            className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg ${
                              item.active
                                ? "bg-[#0F766E]/25 text-[#2DD4BF] font-semibold border border-[#2DD4BF]/25"
                                : "text-slate-400"
                            }`}
                          >
                            <item.icon className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">{item.label}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="text-[10px] text-slate-500 px-2">Tenant Isolated</div>
                  </div>

                  {/* Main Workspace Preview */}
                  <div className="col-span-12 sm:col-span-9 bg-[#F8FAFC] p-4 space-y-3.5">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-xs font-bold text-[#0F172A]">Dashboard Overview</div>
                        <div className="text-[11px] text-[#475569]">Live pharmacy summary</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-1 rounded-md bg-white border border-[#E2E8F0] text-[10px] font-medium text-[#334155]">
                          This Month
                        </span>
                        <span className="w-6 h-6 rounded-full bg-[#0F766E] text-white text-[10px] font-bold flex items-center justify-center">
                          PA
                        </span>
                      </div>
                    </div>

                    {/* 4 KPI Cards */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      <div className="rounded-xl bg-white border border-[#E2E8F0] p-2.5">
                        <div className="text-[10px] text-[#475569] font-medium">Today's Revenue</div>
                        <div className="text-sm font-bold text-[#0F172A] tabular-nums mt-0.5">NPR 14,130</div>
                        <div className="text-[10px] font-semibold text-[#047857] mt-0.5">+12.5%</div>
                      </div>
                      <div className="rounded-xl bg-white border border-[#E2E8F0] p-2.5">
                        <div className="text-[10px] text-[#475569] font-medium">Total Profit</div>
                        <div className="text-sm font-bold text-[#0F172A] tabular-nums mt-0.5">NPR 3,420</div>
                        <div className="text-[10px] font-semibold text-[#047857] mt-0.5">+8.2%</div>
                      </div>
                      <div className="rounded-xl bg-white border border-[#E2E8F0] p-2.5">
                        <div className="text-[10px] text-[#475569] font-medium">Total Medicines</div>
                        <div className="text-sm font-bold text-[#0F172A] tabular-nums mt-0.5">1,248</div>
                        <div className="text-[10px] text-[#475569] mt-0.5">In catalog</div>
                      </div>
                      <div className="rounded-xl bg-white border border-[#E2E8F0] p-2.5">
                        <div className="text-[10px] text-[#475569] font-medium">Low Stock</div>
                        <div className="text-sm font-bold text-[#B91C1C] tabular-nums mt-0.5">12</div>
                        <div className="text-[10px] font-medium text-[#B45309] mt-0.5">Needs attention</div>
                      </div>
                    </div>

                    {/* Chart + Quick Actions */}
                    <div className="grid grid-cols-12 gap-2.5">
                      <div className="col-span-12 md:col-span-7 rounded-xl bg-white border border-[#E2E8F0] p-3">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[11px] font-semibold text-[#0F172A]">Sales Overview</span>
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[#0F766E] text-white tabular-nums">
                            NPR 14,130
                          </span>
                        </div>
                        <svg viewBox="0 0 260 80" className="w-full h-20 overflow-visible">
                          <defs>
                            <linearGradient id="chartFill" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#0D9488" stopOpacity="0.22" />
                              <stop offset="100%" stopColor="#0D9488" stopOpacity="0.0" />
                            </linearGradient>
                          </defs>
                          <path
                            d="M 0 62 C 35 55, 55 40, 85 45 C 115 50, 140 28, 175 34 C 205 40, 230 16, 260 12 L 260 80 L 0 80 Z"
                            fill="url(#chartFill)"
                          />
                          <path
                            d="M 0 62 C 35 55, 55 40, 85 45 C 115 50, 140 28, 175 34 C 205 40, 230 16, 260 12"
                            fill="none"
                            stroke="#0F766E"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                          />
                          <circle cx="260" cy="12" r="4" fill="#0F766E" />
                        </svg>
                      </div>

                      <div className="col-span-12 md:col-span-5 rounded-xl bg-white border border-[#E2E8F0] p-3 space-y-2">
                        <div className="text-[11px] font-semibold text-[#0F172A]">Quick Actions</div>
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#0F766E] text-white text-[11px] font-medium">
                            <span className="flex items-center gap-1.5"><ShoppingCart className="h-3 w-3" /> Open Billing / POS</span>
                            <ArrowRight className="h-3 w-3" />
                          </div>
                          <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#F0FDFA] border border-[#CCFBF1] text-[#0F766E] text-[11px] font-medium">
                            <span className="flex items-center gap-1.5"><Plus className="h-3 w-3" /> Add Medicine</span>
                            <ArrowRight className="h-3 w-3" />
                          </div>
                          <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-[#334155] text-[11px] font-medium">
                            <span className="flex items-center gap-1.5"><Package className="h-3 w-3" /> View Inventory</span>
                            <ArrowRight className="h-3 w-3" />
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Bottom Alerts */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="rounded-xl bg-white border border-[#E2E8F0] p-2.5 flex items-center justify-between">
                        <div>
                          <div className="text-[11px] font-semibold text-[#0F172A]">Paracetamol 500mg</div>
                          <div className="text-[10px] text-[#B91C1C]">Expires in 15 days</div>
                        </div>
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[#FEF2F2] text-[#B91C1C]">
                          15 days
                        </span>
                      </div>
                      <div className="rounded-xl bg-white border border-[#E2E8F0] p-2.5 flex items-center justify-between">
                        <div>
                          <div className="text-[11px] font-semibold text-[#0F172A]">Amoxicillin 250mg</div>
                          <div className="text-[10px] text-[#B45309]">Only 8 remaining</div>
                        </div>
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[#FFFBEB] text-[#B45309]">
                          Low Stock
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4-Column Feature Strip */}
      <section className="bg-white border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                icon: Zap,
                title: "Fast Billing & POS",
                desc: "Create bills in seconds with a clean, keyboard-friendly checkout interface.",
              },
              {
                icon: Package,
                title: "Smart Inventory",
                desc: "Real-time stock levels, batch tracking, low-stock alerts, and expiry management.",
              },
              {
                icon: Users,
                title: "Staff & Access Control",
                desc: "Granular role-based permissions for pharmacy owner, pharmacist, and cashier.",
              },
              {
                icon: BarChart3,
                title: "Reports & Analytics",
                desc: "Track daily sales, profit margins, inventory valuation, and top medicines.",
              },
            ].map((f) => (
              <div
                key={f.title}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/60 p-5 hover:border-[#0D9488]/40 transition-colors"
              >
                <div className="w-10 h-10 rounded-lg bg-[#CCFBF1] text-[#0F766E] flex items-center justify-center mb-3.5">
                  <f.icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-bold text-[#0F172A] mb-1.5">{f.title}</h3>
                <p className="text-sm text-[#475569] leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Billing & POS Demonstration Section */}
      <section className="py-16 lg:py-20 bg-[#F8FAFC] border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            {/* POS Mockup */}
            <div className="lg:col-span-6 order-2 lg:order-1">
              <div className="rounded-2xl border border-[#E2E8F0] bg-white shadow-lg p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
                  <div className="flex items-center gap-2 font-bold text-sm text-[#0F172A]">
                    <ShoppingCart className="h-4 w-4 text-[#0F766E]" /> Point of Sale
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-[#475569] bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-2.5 py-1">
                    <Search className="h-3.5 w-3.5" /> Barcode / Name Search
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    {[
                      { name: "Paracetamol 500mg", price: "NPR 12.00", stock: "150 in stock" },
                      { name: "Amoxicillin 250mg", price: "NPR 45.00", stock: "84 in stock" },
                      { name: "Cetirizine 10mg", price: "NPR 18.00", stock: "62 in stock" },
                    ].map((med) => (
                      <div
                        key={med.name}
                        className="rounded-xl border border-[#E2E8F0] p-2.5 flex items-center justify-between hover:border-[#0F766E]/40 transition-colors"
                      >
                        <div>
                          <div className="text-xs font-semibold text-[#0F172A]">{med.name}</div>
                          <div className="text-[11px] text-[#475569] tabular-nums">{med.price}</div>
                        </div>
                        <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-[#F0FDFA] text-[#0F766E]">
                          + Add
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 flex flex-col justify-between space-y-3">
                    <div>
                      <div className="text-xs font-bold text-[#0F172A] mb-2">Current Bill (3 items)</div>
                      <div className="space-y-1.5 text-xs">
                        <div className="flex justify-between">
                          <span className="text-[#334155]">Paracetamol × 2</span>
                          <span className="font-semibold text-[#0F172A] tabular-nums">NPR 24.00</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[#334155]">Amoxicillin × 1</span>
                          <span className="font-semibold text-[#0F172A] tabular-nums">NPR 45.00</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[#334155]">Cetirizine × 1</span>
                          <span className="font-semibold text-[#0F172A] tabular-nums">NPR 18.00</span>
                        </div>
                      </div>
                    </div>
                    <div className="border-t border-[#E2E8F0] pt-2.5 space-y-2">
                      <div className="flex justify-between text-sm font-bold text-[#0F172A]">
                        <span>Total</span>
                        <span className="tabular-nums">NPR 87.00</span>
                      </div>
                      <div className="w-full py-2 rounded-lg bg-[#0F766E] text-white text-xs font-semibold text-center">
                        Complete Checkout
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Description */}
            <div className="lg:col-span-6 space-y-5 order-1 lg:order-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#CCFBF1] text-xs font-semibold text-[#0F766E]">
                <ShoppingCart className="h-3.5 w-3.5" /> Billing / POS
              </div>
              <h2 className="text-3xl font-extrabold text-[#0F172A] tracking-tight">
                Powerful & Simple Billing
              </h2>
              <p className="text-base text-[#475569] leading-relaxed">
                Handle daily counter sales, apply item or bill-level discounts, print clean invoices, and keep your medicine inventory synchronized automatically.
              </p>
              <ul className="space-y-2.5 text-sm text-[#334155]">
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-[#0F766E] shrink-0" /> Quick medicine search & barcode support
                </li>
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-[#0F766E] shrink-0" /> Discount, VAT, and cash/credit payment options
                </li>
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-[#0F766E] shrink-0" /> Atomic stock deduction with concurrency protection
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Core Modules Grid */}
      <section className="py-16 bg-white border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <h2 className="text-3xl font-extrabold text-[#0F172A] tracking-tight">
              Everything Your Pharmacy Needs
            </h2>
            <p className="text-base text-[#475569] mt-2">
              Built for single-store pharmacies and multi-counter teams with strict multi-tenant data isolation.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                icon: AlertTriangle,
                title: "Batch & Expiry Tracking",
                desc: "Group expiring stock into 30, 60, and 90-day windows so you can act before medicines expire.",
              },
              {
                icon: Truck,
                title: "Suppliers & Purchases",
                desc: "Log supplier invoices, update batch numbers and purchase prices, and auto-restock inventory.",
              },
              {
                icon: Lock,
                title: "Multi-Tenant Security",
                desc: "Every pharmacy operates in an isolated tenant workspace with server-enforced RBAC and audit logs.",
              },
            ].map((item) => (
              <div key={item.title} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-6 space-y-3">
                <div className="w-10 h-10 rounded-lg bg-[#CCFBF1] text-[#0F766E] flex items-center justify-center">
                  <item.icon className="h-5 w-5" />
                </div>
                <h3 className="text-lg font-bold text-[#0F172A]">{item.title}</h3>
                <p className="text-sm text-[#475569] leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Quick Request Pharmacy Account Section */}
      <section id="create-account" className="py-16 lg:py-20 bg-[#F0FDFA]/60">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-[#E2E8F0] bg-white shadow-lg p-6 sm:p-10">
            <div className="text-center max-w-xl mx-auto mb-8 space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#CCFBF1] text-xs font-semibold text-[#0F766E]">
                <Building2 className="h-3.5 w-3.5" /> 1-Month Free Trial
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A]">
                Request Your Pharmacy Account
              </h2>
              <p className="text-sm text-[#475569]">
                Submit your pharmacy details for a 1-month free trial. Our team will verify and issue your Login ID & Password.
              </p>
            </div>

            {submitted ? (
              <div className="text-center py-6 space-y-4">
                <div className="w-12 h-12 rounded-full bg-[#ECFDF5] text-[#047857] mx-auto flex items-center justify-center">
                  <CheckCircle2 className="h-7 w-7" />
                </div>
                <h3 className="text-xl font-bold text-[#0F172A]">Trial Request Received!</h3>
                <p className="text-sm text-[#475569] max-w-md mx-auto">
                  Thank you, <strong>{accountForm.adminName}</strong>. Our administrator will verify <strong>{accountForm.pharmacyName}</strong> and send your Login ID &amp; Password to <strong>{accountForm.email}</strong>.
                </p>
                <Button
                  variant="outline"
                  onClick={() => {
                    setSubmitted(false);
                    setAccountForm({ pharmacyName: "", adminName: "", email: "", phone: "", address: "", notes: "" });
                  }}
                  className="rounded-lg border-[#E2E8F0]"
                >
                  Submit Another Request
                </Button>
              </div>
            ) : (
              <form onSubmit={handleRequestSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-[#0F172A]">Pharmacy / Store Name *</label>
                  <Input
                    required
                    placeholder="e.g. Himalayan Care Pharmacy"
                    value={accountForm.pharmacyName}
                    onChange={(e) => setAccountForm((p) => ({ ...p, pharmacyName: e.target.value }))}
                    className="mt-1 border-[#E2E8F0]"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#0F172A]">Owner / Admin Name *</label>
                  <Input
                    required
                    placeholder="e.g. Dr. Aarav Sharma"
                    value={accountForm.adminName}
                    onChange={(e) => setAccountForm((p) => ({ ...p, adminName: e.target.value }))}
                    className="mt-1 border-[#E2E8F0]"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#0F172A]">Work Email *</label>
                  <Input
                    required
                    type="email"
                    placeholder="owner@pharmacy.com"
                    value={accountForm.email}
                    onChange={(e) => setAccountForm((p) => ({ ...p, email: e.target.value }))}
                    className="mt-1 border-[#E2E8F0]"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#0F172A]">Phone Number *</label>
                  <Input
                    required
                    placeholder="+977 9800000000"
                    value={accountForm.phone}
                    onChange={(e) => setAccountForm((p) => ({ ...p, phone: e.target.value }))}
                    className="mt-1 border-[#E2E8F0]"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#0F172A]">Address</label>
                  <Input
                    placeholder="City, Nepal"
                    value={accountForm.address}
                    onChange={(e) => setAccountForm((p) => ({ ...p, address: e.target.value }))}
                    className="mt-1 border-[#E2E8F0]"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#0F172A]">Notes (Optional)</label>
                  <Input
                    placeholder="Number of counters or special requirements"
                    value={accountForm.notes}
                    onChange={(e) => setAccountForm((p) => ({ ...p, notes: e.target.value }))}
                    className="mt-1 border-[#E2E8F0]"
                  />
                </div>

                <div className="sm:col-span-2 pt-2 flex flex-col sm:flex-row items-center justify-between gap-4">
                  <span className="text-xs text-[#475569] flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4 text-[#047857]" /> Includes 1-month (30-day) free trial with full features
                  </span>
                  <Button
                    type="submit"
                    size="lg"
                    disabled={submitting}
                    className="w-full sm:w-auto px-8 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white font-semibold gap-2"
                  >
                    {submitting ? "Submitting Request..." : "Request 1-Month Free Trial"} <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>
      </section>

      <PublicFooter />
    </div>
  );
}
