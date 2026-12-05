import { Link, useLocation } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import { ChevronRight, ExternalLink, FileText, Map as MapIcon, Settings, Shield, ShieldCheck } from "lucide-react";
import { useAuth } from "@/context/auth";
import { Button } from "@/components/ui/button";
import { firstName } from "@/utils/greeting";

const CLAIM_LINKS = [
  { title: "FDOT damage claims", description: "State roads in Florida", url: "https://www.fdot.gov/legal/claims/claimshomepage.shtm", icon: FileText },
  { title: "FDOT claim form (PDF)", description: "Official reimbursement form", url: "https://pdl.fdot.gov/api/form/downloadAttachment/10980094", icon: FileText },
  { title: "State Farm", description: "Auto claims", url: "https://www.statefarm.com/claims/auto", icon: Shield },
  { title: "GEICO", description: "Auto claims", url: "https://www.geico.com/claims/", icon: Shield },
  { title: "Progressive", description: "Auto claims", url: "https://www.progressive.com/claims/", icon: Shield },
  { title: "Allstate", description: "Auto claims", url: "https://www.allstate.com/claims", icon: Shield },
];

function QuickAction({ to, icon: Icon, title, description }: { to: string; icon: LucideIcon; title: string; description: string }) {
  return (
    <li>
      <Link to={to} className="group flex min-h-16 items-center gap-4 rounded-lg border border-border bg-card p-4 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span className="rounded-md bg-primary/10 p-2 text-primary" aria-hidden="true"><Icon className="h-5 w-5" /></span>
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{title}</span>
          <span className="block text-sm text-muted-foreground">{description}</span>
        </span>
        <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </Link>
    </li>
  );
}

export default function HomePage() {
  const { user, isLoading } = useAuth();
  const accountDeleted = Boolean((useLocation().state as { accountDeleted?: boolean } | null)?.accountDeleted);

  return (
    <main className="flex-1">
      <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:py-16">
        {accountDeleted && (
          <p role="status" className="mb-6 rounded-md border border-border bg-muted p-3 text-sm">
            Your account was deleted. Thanks for helping map potholes.
          </p>
        )}

        {isLoading ? (
          <div className="h-24" aria-busy="true" />
        ) : user ? (
          <section aria-labelledby="greeting">
            <h1 id="greeting" className="break-words text-3xl font-bold sm:text-4xl">Hi, {firstName(user.username)}</h1>
            <p className="mt-2 text-muted-foreground">What would you like to do?</p>
            <ul className="mt-6 grid gap-3">
              <QuickAction to="/map" icon={MapIcon} title="Open the map" description="See potholes nearby, plan a route, or turn on camera mode." />
              <QuickAction to="/profile#settings" icon={Settings} title="Profile and settings" description="Password, notifications, and privacy." />
              {user.role === "admin" && <QuickAction to="/admin" icon={ShieldCheck} title="Review reports" description="Approve or reject new pothole reports." />}
            </ul>
          </section>
        ) : (
          <section aria-labelledby="greeting" className="text-center">
            <h1 id="greeting" className="text-3xl font-bold sm:text-4xl">Find and report potholes</h1>
            <p className="mx-auto mt-3 max-w-xl text-muted-foreground">See potholes reported by drivers near you, and help fix your roads by reporting new ones.</p>
            <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
              <Button asChild size="lg"><Link to="/map">Open the map</Link></Button>
              <Button asChild size="lg" variant="outline"><Link to="/signup">Create an account</Link></Button>
            </div>
            <p className="mt-4 text-sm text-muted-foreground">Already have one? <Link to="/login" className="underline">Log in</Link></p>
          </section>
        )}

        <section aria-labelledby="claims" className="mt-14">
          <h2 id="claims" className="text-xl font-semibold">Hit a pothole?</h2>
          <p className="mt-1 text-sm text-muted-foreground">Photograph the damage and the pothole, keep repair receipts, and file a claim soon.</p>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {CLAIM_LINKS.map(({ title, description, url, icon: Icon }) => (
              <li key={url}>
                <a href={url} target="_blank" rel="noopener noreferrer"
                  className="flex items-center gap-3 rounded-md border border-border p-3 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <Icon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">{title}</span>
                    <span className="block text-xs text-muted-foreground">{description}</span>
                  </span>
                  <ExternalLink className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted-foreground">OpenPotholeMap is not affiliated with these agencies or insurers and does not file claims for you.</p>
        </section>
      </div>
    </main>
  );
}
