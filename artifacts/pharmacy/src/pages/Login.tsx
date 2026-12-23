import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useLogin } from "@workspace/api-client-react";
import { useAuth } from "@/lib/auth";
import { Link, useLocation } from "wouter";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Stethoscope, ShieldCheck, TrendingUp, Package, ArrowRight, Building2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const loginSchema = z.object({
  username: z.string().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export default function Login() {
  const [_, setLocation] = useLocation();
  const { login } = useAuth();
  const { toast } = useToast();
  const loginMutation = useLogin();

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { username: "", password: "" },
  });

  const onSubmit = (data: LoginFormValues) => {
    loginMutation.mutate({ data }, {
      onSuccess: (response) => {
        login(response.token);
        setLocation("/dashboard");
      },
      onError: (err: any) => {
        toast({
          variant: "destructive",
          title: "Login Failed",
          description: err?.data?.error ?? err?.message ?? "Please check your credentials.",
        });
      }
    });
  };

  return (
    <div className="min-h-screen flex">
      {/* Left brand panel */}
      <div className="hidden lg:flex lg:w-1/2 xl:w-[55%] flex-col justify-between p-12 relative overflow-hidden"
        style={{ background: "linear-gradient(145deg, hsl(173,75%,26%) 0%, hsl(192,82%,18%) 100%)" }}>
        <div className="flex items-center justify-between">
          <Link href="/">
            <div className="flex items-center gap-3 cursor-pointer">
              <img
                src="/logo-icon.svg"
                alt="AushadhiOS"
                className="w-10 h-10 object-contain rounded-xl shadow-sm"
              />
              <span className="text-white font-bold text-xl tracking-tight">AushadhiOS</span>
            </div>
          </Link>
          <span className="text-xs font-semibold px-3 py-1 rounded-full bg-white/10 text-white/85 border border-white/15">
            Cloud Pharmacy Suite
          </span>
        </div>

        <div className="space-y-6">
          <h1 className="text-4xl xl:text-5xl font-bold text-white leading-tight">
            Pharmacy<br />Management<br />Made Simple
          </h1>
          <p className="text-white/75 text-lg leading-relaxed max-w-md">
            Manage inventory, fast POS billing, supplier purchases, and live analytics — all in one multi-tenant workspace for your pharmacy.
          </p>
          <div className="grid grid-cols-3 gap-4 pt-4">
            {[
              { icon: Package, label: "Inventory", desc: "Batch & expiry" },
              { icon: TrendingUp, label: "Analytics", desc: "Live reports" },
              { icon: ShieldCheck, label: "Billing", desc: "Fast POS" },
            ].map(({ icon: Icon, label, desc }) => (
              <div key={label} className="bg-white/10 border border-white/10 rounded-xl p-4 backdrop-blur-sm">
                <Icon className="w-5 h-5 text-white/90 mb-2" />
                <div className="text-white text-sm font-semibold">{label}</div>
                <div className="text-white/65 text-xs">{desc}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between text-white/50 text-sm">
          <span>Multi-Tenant Pharmacy Cloud Platform</span>
          <Link href="/" className="text-white/80 hover:text-white underline-offset-4 hover:underline">
            Back to website
          </Link>
        </div>
      </div>

      {/* Right form panel */}
      <div className="flex-1 flex items-center justify-center p-6 bg-background">
        <div className="w-full max-w-sm space-y-6">
          {/* Mobile logo */}
          <div className="lg:hidden flex items-center gap-3 justify-center">
            <img
              src="/logo-icon.svg"
              alt="AushadhiOS"
              className="w-10 h-10 object-contain rounded-xl"
            />
            <span className="text-primary font-bold text-xl">AushadhiOS</span>
          </div>

          <div>
            <h2 className="text-2xl font-bold text-foreground">Welcome back</h2>
            <p className="text-muted-foreground mt-1 text-sm">Sign in to your workspace to continue</p>
          </div>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
              <FormField
                control={form.control}
                name="username"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-sm font-medium">Username</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Enter username"
                        className="h-11 bg-card border-border focus-visible:ring-primary"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-sm font-medium">Password</FormLabel>
                    <FormControl>
                      <Input
                        type="password"
                        placeholder="Enter password"
                        className="h-11 bg-card border-border focus-visible:ring-primary"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button
                type="submit"
                className="w-full h-11 text-base font-semibold mt-2 shadow-md"
                disabled={loginMutation.isPending}
              >
                {loginMutation.isPending ? "Signing in..." : "Sign in"}
              </Button>
            </form>
          </Form>

          {import.meta.env.DEV && (
            <div className="rounded-xl border bg-card p-4 text-xs text-muted-foreground space-y-2">
              <div className="font-semibold text-foreground/60 uppercase tracking-wider text-[10px]">Demo credentials</div>
              <div className="flex items-center justify-between">
                <span>Admin</span>
                <span className="font-mono bg-muted px-2 py-0.5 rounded text-foreground">admin / admin123</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Cashier</span>
                <span className="font-mono bg-muted px-2 py-0.5 rounded text-foreground">cashier / cashier123</span>
              </div>
            </div>
          )}

          <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Building2 className="h-4 w-4 text-primary shrink-0" />
              <div className="text-xs">
                <div className="font-semibold text-foreground">New pharmacy?</div>
                <div className="text-muted-foreground">Create your own dashboard account</div>
              </div>
            </div>
            <Link href="/register">
              <Button size="sm" variant="outline" className="shrink-0 gap-1 border-primary/30 text-primary hover:bg-primary hover:text-primary-foreground">
                Create <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
