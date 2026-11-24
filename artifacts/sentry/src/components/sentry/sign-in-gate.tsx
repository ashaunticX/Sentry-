import { Link } from "wouter";
import { Lock } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useWorkspace } from "@/lib/workspace";

export function SignInGate() {
  const { gate, closeGate } = useWorkspace();
  return (
    <Dialog open={gate.open} onOpenChange={(o) => !o && closeGate()}>
      <DialogContent className="sm:max-w-md" data-testid="dialog-signin-gate">
        <DialogHeader>
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary border border-primary/25 mb-2">
            <Lock className="h-4 w-4" />
          </div>
          <DialogTitle>This is a sample workspace</DialogTitle>
          <DialogDescription>
            {gate.action ? `"${gate.action}" ` : "This action "}needs your own SENTRY account. Nothing here is connected to a real inbox, and no AI runs on sample emails.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col-reverse sm:flex-row gap-2 sm:justify-end mt-2">
          <Button variant="ghost" onClick={closeGate} data-testid="button-gate-dismiss">Keep exploring</Button>
          <Button variant="outline" asChild>
            <Link href="/sign-in" data-testid="link-gate-signin">Sign in</Link>
          </Button>
          <Button asChild>
            <Link href="/sign-up" data-testid="link-gate-signup">Get started</Link>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
