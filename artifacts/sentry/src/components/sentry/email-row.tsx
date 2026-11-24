import { Link } from "wouter";
import type { Email } from "@workspace/api-client-react";
import { CornerUpLeft, Paperclip } from "lucide-react";
import { cn } from "@/lib/utils";
import { shortTime } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";
import { Avatar, CategoryChip, PriorityMeter } from "./bits";

export function EmailRow({ email, index = 0, showSummary = true }: { email: Email; index?: number; showSummary?: boolean }) {
  const { to } = useWorkspace();
  return (
    <Link
      href={to(`/emails/${email.id}`)}
      data-testid={`row-email-${email.id}`}
      className="group relative flex gap-3 md:gap-4 px-4 py-3.5 transition-colors hover:bg-secondary/50 rise"
      style={{ animationDelay: `${Math.min(index, 10) * 30}ms` }}
    >
      {email.isUnread && <span className="absolute left-1.5 top-5 h-1.5 w-1.5 rounded-full bg-signal" aria-label="Unread" />}
      <Avatar name={email.sender} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className={cn("truncate text-sm", email.isUnread ? "font-semibold" : "font-medium text-foreground/90")}>{email.sender}</span>
          {email.requiresReply && (
            <span className="inline-flex items-center gap-1 text-[11px] text-warning" title="Requires reply">
              <CornerUpLeft className="h-3 w-3" /> <span className="hidden sm:inline">Reply</span>
            </span>
          )}
          {email.attachments.length > 0 && <Paperclip className="h-3 w-3 text-muted-foreground" />}
          <span className="ml-auto font-mono text-[11px] text-muted-foreground shrink-0">{shortTime(email.receivedAt)}</span>
        </div>
        <div className={cn("truncate text-sm mt-0.5", email.isUnread ? "text-foreground" : "text-foreground/80")}>{email.subject}</div>
        {showSummary && <p className="text-[13px] text-muted-foreground mt-1 line-clamp-1 group-hover:line-clamp-2">{email.summary || email.snippet}</p>}
        <div className="flex items-center gap-3 mt-2">
          <CategoryChip category={email.category} />
          <PriorityMeter score={email.priorityScore} />
        </div>
      </div>
    </Link>
  );
}
