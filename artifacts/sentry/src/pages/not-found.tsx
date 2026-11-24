import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LogoMark } from "@/components/sentry/bits";
import { usePageMeta } from "@/lib/workspace";

export default function NotFound() {
  usePageMeta("Not found", "This page does not exist.");
  return (
    <div className="min-h-[100dvh] grid place-items-center bg-background grid-glow px-4">
      <div className="text-center">
        <LogoMark className="h-12 w-12 mx-auto text-foreground" />
        <div className="mono-label mt-6">Error 404</div>
        <h1 className="text-2xl font-semibold mt-2">Nothing filed here</h1>
        <p className="text-muted-foreground text-sm mt-2">The page you are looking for does not exist or has moved.</p>
        <Button asChild className="mt-6"><Link href="/" data-testid="link-home"><ArrowLeft className="h-4 w-4 mr-1.5" />Back to SENTRY</Link></Button>
      </div>
    </div>
  );
}
