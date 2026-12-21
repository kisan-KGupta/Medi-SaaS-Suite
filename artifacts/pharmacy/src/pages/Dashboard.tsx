import { useState } from "react";
import {
  useGetDashboardSummary,
  useGetTopMedicines,
  useGetMe,
} from "@workspace/api-client-react";
import AddMedicineDialog from "@/components/AddMedicineDialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/format";
import {
  AlertTriangle,
  TrendingUp,
  DollarSign,
  Package,
  PackageMinus,
  ShoppingBag,
  ArrowRight,
  ArrowUpRight,
  Plus,
  ShoppingCart,
  Building2,
  Crown,
} from "lucide-react";
import { Link } from "wouter";

function StatCard({
  title,
  value,
  icon: Icon,
  iconBg,
  iconColor,
  valueColor,
  sub,
}: {
  title: string;
  value: string;
  icon: React.ElementType;
  iconBg: string;
  iconColor: string;
  valueColor?: string;
  sub?: string;
}) {
  return (
    <Card className="relative overflow-hidden border border-border/60 shadow-sm bg-card transition-all hover:shadow-md hover:border-primary/25">
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div className="space-y-1 min-w-0 flex-1">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{title}</p>
            <p className={`text-2xl md:text-3xl font-bold tracking-tight tabular-nums truncate ${valueColor ?? "text-foreground"}`}>
              {value}
            </p>
            {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
          </div>
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ml-3 ${iconBg}`}>
            <Icon className={`w-5 h-5 ${iconColor}`} />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function AlertCard({
  title,
  count,
  icon: Icon,
  href,
  color,
  bg,
  border,
  label,
}: {
  title: string;
  count: number;
  icon: React.ElementType;
  href: string;
  color: string;
  bg: string;
  border: string;
  label: string;
}) {
  return (
    <Link href={href}>
      <Card className={`cursor-pointer transition-all hover:shadow-md border ${border} ${count > 0 ? "" : "opacity-60"}`}>
        <CardContent className="p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${bg}`}>
                <Icon className={`w-5 h-5 ${color}`} />
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{title}</p>
                <p className={`text-2xl font-bold ${color}`}>{count} <span className="text-sm font-medium">{label}</span></p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-muted-foreground" />
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}

export default function Dashboard() {
  const [showAddMedicine, setShowAddMedicine] = useState(false);
  const { data: summary } = useGetDashboardSummary();
  const { data: topMedicines } = useGetTopMedicines();
  const { data: user } = useGetMe();

  const isSuperAdmin = Boolean(user && (user as any).isSuperAdmin);
  const pharmacyName = (user as any)?.pharmacyName || "Your Pharmacy";

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <AddMedicineDialog
        open={showAddMedicine}
        onClose={() => setShowAddMedicine(false)}
      />

      {/* Welcome Banner */}
      <div className="rounded-2xl border border-border/70 bg-gradient-to-r from-card via-card to-primary/5 p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
            <Building2 className="h-3.5 w-3.5" />
            <span>{isSuperAdmin ? "SaaS Platform Workspace" : pharmacyName}</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Welcome back{user?.name ? `, ${user.name}` : ""}
          </h1>
          <p className="text-sm text-muted-foreground">
            Here is your live pharmacy overview for today.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {isSuperAdmin && (
            <Link href="/admin/pharmacies">
              <Button variant="outline" size="sm" className="gap-1.5 border-primary/30 text-primary hover:bg-primary/10">
                <Crown className="h-4 w-4" /> Manage Pharmacies
              </Button>
            </Link>
          )}
          <Button size="sm" variant="outline" onClick={() => setShowAddMedicine(true)} className="gap-1.5">
            <Plus className="h-4 w-4" /> Add Medicine
          </Button>
          <Link href="/billing">
            <Button size="sm" className="gap-1.5 shadow-sm">
              <ShoppingCart className="h-4 w-4" /> New Sale
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <StatCard
          title="Today's Revenue"
          value={formatCurrency(summary?.todaySales || 0)}
          icon={DollarSign}
          iconBg="bg-teal-50"
          iconColor="text-teal-600"
          sub="NPR"
        />
        <StatCard
          title="Today's Profit"
          value={formatCurrency(summary?.todayProfit || 0)}
          icon={TrendingUp}
          iconBg="bg-green-50"
          iconColor="text-green-600"
          valueColor="text-green-600"
          sub="NPR"
        />
        <StatCard
          title="Total Medicines"
          value={String(summary?.totalMedicines || 0)}
          icon={Package}
          iconBg="bg-blue-50"
          iconColor="text-blue-600"
          sub="in inventory"
        />
        <StatCard
          title="Inventory Value"
          value={formatCurrency(summary?.inventoryValue || 0)}
          icon={ShoppingBag}
          iconBg="bg-violet-50"
          iconColor="text-violet-600"
          sub="NPR at purchase price"
        />
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:gap-4">
        <Link href="/billing" className="group">
          <Card className="h-full border-0 bg-primary text-primary-foreground shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-lg">
            <CardContent className="flex items-center justify-between gap-4 p-5">
              <div className="flex items-center gap-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15">
                  <ShoppingCart className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-primary-foreground/70">
                    Quick action
                  </p>
                  <p className="mt-1 text-lg font-bold">Open Billing / POS</p>
                  <p className="mt-0.5 text-sm text-primary-foreground/75">
                    Start a new customer bill
                  </p>
                </div>
              </div>
              <ArrowUpRight className="h-5 w-5 shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </CardContent>
          </Card>
        </Link>

        <button
          type="button"
          onClick={() => setShowAddMedicine(true)}
          className="group text-left"
        >
          <Card className="h-full border border-blue-100 bg-blue-50/70 shadow-sm transition-all hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-lg">
            <CardContent className="flex items-center justify-between gap-4 p-5">
              <div className="flex items-center gap-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white">
                  <Plus className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-blue-700/70">
                    Quick action
                  </p>
                  <p className="mt-1 text-lg font-bold text-blue-950">Add Medicine</p>
                  <p className="mt-0.5 text-sm text-blue-900/65">
                    Add new stock to inventory
                  </p>
                </div>
              </div>
              <ArrowUpRight className="h-5 w-5 shrink-0 text-blue-700 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </CardContent>
          </Card>
        </button>

      </div>

      {/* Alert row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:gap-4">
        <AlertCard
          title="Low Stock Items"
          count={summary?.lowStockCount || 0}
          icon={PackageMinus}
          href="/inventory"
          color="text-amber-600"
          bg="bg-amber-50"
          border="border-amber-100"
          label="items"
        />
        <AlertCard
          title="Expiring / Expired"
          count={(summary?.expiringCount || 0) + (summary?.expiredCount || 0)}
          icon={AlertTriangle}
          href="/expiry"
          color="text-red-500"
          bg="bg-red-50"
          border="border-red-100"
          label="items"
        />
      </div>

      {/* Bottom row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Weekly & Monthly stats */}
        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Period Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between py-3 border-b">
              <div>
                <div className="text-xs text-muted-foreground">This Week</div>
                <div className="font-bold text-lg">{formatCurrency(summary?.weeklySales || 0)}</div>
              </div>
              <div className="text-right">
                <div className="text-xs text-muted-foreground">This Month</div>
                <div className="font-bold text-lg">{formatCurrency(summary?.monthlySales || 0)}</div>
              </div>
            </div>
            <div className="flex gap-3 text-sm">
              <div className="flex-1 bg-muted/50 rounded-lg p-3 text-center">
                <div className="text-muted-foreground text-xs mb-1">Expiring Soon</div>
                <div className="font-bold text-amber-600">{summary?.expiringCount || 0}</div>
              </div>
              <div className="flex-1 bg-muted/50 rounded-lg p-3 text-center">
                <div className="text-muted-foreground text-xs mb-1">Expired</div>
                <div className="font-bold text-destructive">{summary?.expiredCount || 0}</div>
              </div>
              <div className="flex-1 bg-muted/50 rounded-lg p-3 text-center">
                <div className="text-muted-foreground text-xs mb-1">Low Stock</div>
                <div className="font-bold text-amber-500">{summary?.lowStockCount || 0}</div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Top medicines */}
        <Card className="border-0 shadow-sm lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Top Selling Medicines</CardTitle>
          </CardHeader>
          <CardContent>
            {(!topMedicines || topMedicines.length === 0) ? (
              <div className="text-sm text-muted-foreground text-center py-8">No sales data yet</div>
            ) : (
              <div className="space-y-3">
                {topMedicines.map((med, idx) => (
                  <div key={med.id} className="flex items-center gap-3">
                    <div className="w-6 h-6 rounded-full bg-muted flex items-center justify-center text-[10px] font-bold text-muted-foreground shrink-0">
                      {idx + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-medium truncate">{med.name}</p>
                        <span className="text-sm font-bold shrink-0">{formatCurrency(med.revenue)}</span>
                      </div>
                      <div className="mt-1 h-1.5 bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{
                            width: `${Math.round((med.revenue / (topMedicines[0]?.revenue || 1)) * 100)}%`,
                            opacity: 0.7 + 0.3 * (1 - idx / topMedicines.length),
                          }}
                        />
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">{med.quantitySold} units sold</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
