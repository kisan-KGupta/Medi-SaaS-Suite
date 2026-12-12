import { Link, useLocation } from "wouter";
import { useGetDashboardSummary } from "@workspace/api-client-react";
import { useGetMe } from "@workspace/api-client-react";
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  AlertTriangle,
  History,
  Truck,
  Users,
  UsersRound,
  BarChart3,
  Stethoscope,
  Building,
  Shield,
  UserPlus,
  Crown,
  CreditCard,
  X,
  PanelLeftClose,
  ExternalLink,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface SidebarProps {
  open: boolean;
  onClose: () => void;
  hidden?: boolean;
  onToggleHide?: () => void;
}

export function Sidebar({ open, onClose, hidden = false, onToggleHide }: SidebarProps) {
  const [location] = useLocation();
  const { data: summary } = useGetDashboardSummary();
  const { data: user } = useGetMe();

  const isSuperAdmin = Boolean(user && (user as any).isSuperAdmin);
  const pharmacyName = (user as any)?.pharmacyName || "My Pharmacy";
  const pharmacyLogo = (user as any)?.pharmacyLogo || null;
  const alertCount = (summary?.expiringCount ?? 0) + (summary?.expiredCount ?? 0);

  const navGroups = [
    {
      label: "Main",
      items: [
        { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
        { name: "Billing / POS", href: "/billing", icon: ShoppingCart },
      ],
    },
    {
      label: "Inventory",
      items: [
        { name: "Medicines", href: "/inventory", icon: Package },
        { name: "Expiry Alerts", href: "/expiry", icon: AlertTriangle, alertKey: "expiring" as const },
      ],
    },
    {
      label: "Transactions",
      items: [
        { name: "Sales History", href: "/sales", icon: History },
        { name: "Purchases", href: "/purchases", icon: Truck },
      ],
    },
    {
      label: "People",
      items: [
        { name: "Suppliers", href: "/suppliers", icon: Users },
        { name: "Customers", href: "/customers", icon: UsersRound },
      ],
    },
    {
      label: "Reports",
      items: [
        { name: "Analytics", href: "/analytics", icon: BarChart3 },
      ],
    },
    {
      label: "Settings",
      items: [
        { name: "Pharmacy Store", href: "/settings/pharmacy", icon: Building },
        { name: "Staff & Users", href: "/settings/staff", icon: UserPlus },
        { name: "Roles & Permissions", href: "/settings/roles", icon: Shield },
      ],
    },
  ];

  if (isSuperAdmin) {
    navGroups.unshift({
      label: "SaaS Super Admin",
      items: [
        { name: "Platform Overview", href: "/admin/dashboard", icon: Crown },
        { name: "Pharmacies", href: "/admin/pharmacies", icon: Building },
        { name: "Plans", href: "/admin/plans", icon: CreditCard },
        { name: "Subscriptions", href: "/admin/subscriptions", icon: CreditCard },
      ],
    });
  }

  return (
    <>
      {/* Mobile overlay */}
      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar panel */}
      <aside
        className={cn(
          "fixed left-0 top-0 z-40 flex h-screen w-64 flex-col transition-transform duration-300 ease-in-out border-r border-white/10 shadow-xl",
          "bg-gradient-to-b from-[#0d1829] via-[#0f1d30] to-[#0a1422] text-slate-200",
          open ? "translate-x-0" : "-translate-x-full",
          hidden ? "lg:-translate-x-full" : "lg:translate-x-0"
        )}
      >
        {/* Brand */}
        <div className="flex h-16 items-center justify-between px-4 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-gradient-to-br from-teal-500/25 to-emerald-500/15 border border-teal-400/25 overflow-hidden shrink-0 shadow-sm">
              {pharmacyLogo ? (
                <img
                  src={pharmacyLogo}
                  alt={pharmacyName}
                  className="w-8 h-8 object-contain rounded-lg"
                  onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                />
              ) : (
                <img
                  src="/logo-icon.png"
                  alt={pharmacyName}
                  className="w-8 h-8 object-contain rounded-lg"
                />
              )}
            </div>
            <div className="overflow-hidden">
              <div className="text-[14px] font-bold tracking-tight text-white leading-tight truncate">
                {pharmacyName}
              </div>
              <div className="text-[10.5px] font-medium text-teal-300/70 leading-tight mt-0.5 truncate">
                {isSuperAdmin ? "Super Admin Portal" : "Medi-SaaS Workspace"}
              </div>
            </div>
          </div>
          {onToggleHide && (
            <button
              type="button"
              onClick={onToggleHide}
              title="Hide sidebar"
              aria-label="Hide sidebar"
              className="hidden lg:inline-flex rounded-lg p-1.5 text-slate-400 hover:text-white hover:bg-white/10 transition-colors shrink-0"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            className="rounded-lg p-1.5 text-slate-400 hover:text-white hover:bg-white/10 lg:hidden transition-colors shrink-0"
            onClick={onClose}
            aria-label="Close menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto sidebar-scroll py-4 px-3 space-y-5">
          {navGroups.map((group) => (
            <div key={group.label}>
              <div className="px-3 mb-2 text-[10.5px] font-bold uppercase tracking-[0.12em] text-slate-400/60 select-none">
                {group.label}
              </div>
              <div className="space-y-1">
                {group.items.map((item) => {
                  const isActive = location === item.href;
                  const badge = item.alertKey === "expiring" && alertCount > 0 ? alertCount : null;
                  return (
                    <Link key={item.name} href={item.href} onClick={onClose}>
                      <div
                        className={cn(
                          "group relative flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-[13.5px] transition-all duration-150",
                          isActive
                            ? "bg-gradient-to-r from-teal-500/20 to-emerald-500/10 text-teal-300 font-semibold border border-teal-400/25 shadow-sm"
                            : "text-slate-300/80 font-medium hover:bg-white/[0.06] hover:text-white border border-transparent"
                        )}
                      >
                        {isActive && (
                          <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-teal-400" />
                        )}
                        <item.icon
                          className={cn(
                            "h-4 w-4 shrink-0 transition-colors",
                            isActive ? "text-teal-300" : "text-slate-400 group-hover:text-slate-200"
                          )}
                        />
                        <span className="flex-1 leading-none truncate">{item.name}</span>
                        {badge && (
                          <span className="min-w-[20px] h-5 rounded-full bg-amber-500/90 text-white text-[10px] font-bold flex items-center justify-center px-1.5 shadow-xs">
                            {badge}
                          </span>
                        )}
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Bottom footer */}
        <div className="px-4 py-3.5 border-t border-white/10 bg-black/20 flex items-center justify-between gap-2 shrink-0">
          <div className="text-[11px] font-medium text-slate-400/75 truncate">
            Medi-SaaS Cloud
          </div>
          <Link href="/">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-400 hover:text-teal-300 transition-colors cursor-pointer shrink-0">
              Website <ExternalLink className="h-3 w-3" />
            </span>
          </Link>
        </div>
      </aside>
    </>
  );
}
