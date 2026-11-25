import type { Analytics, Category, Dashboard, Draft, Email, EmailPage, ListEmailsParams, Settings } from "@workspace/api-client-react";

const now = Date.now();
const h = (hours: number) => new Date(now - hours * 3600_000).toISOString();

type Seed = Omit<Email, "id" | "recipient" | "processedAt" | "snippet"> & { snippet?: string };

const seeds: Seed[] = [
  {
    sender: "Marisol Okafor", senderEmail: "marisol@halvorsen-capital.com", subject: "Term sheet redlines due before 4pm today",
    body: "Hi Dana,\n\nLegal returned the redlines on the Series B term sheet. Two items need your sign-off before 4pm today or we lose the slot with the partners on Thursday:\n\n1. Liquidation preference language in section 4.2\n2. The pro-rata carve-out for the strategic investor\n\nCan you confirm both, or flag what you want changed? I have attached the marked-up PDF.\n\nThanks,\nMarisol",
    receivedAt: h(0.6), category: "Urgent", priorityScore: 94, urgencyLevel: "Critical",
    summary: "Series B redlines need your sign-off on two clauses by 4pm today to keep Thursday's partner meeting.",
    keyPoints: ["Liquidation preference wording in section 4.2", "Pro-rata carve-out for strategic investor", "Partner slot on Thursday at risk"],
    importantDates: ["Today, 4:00 PM — sign-off deadline", "Thursday — partner meeting"], requiresReply: true,
    recommendedAction: "Review section 4.2 and the carve-out, then confirm or request changes before 4pm.",
    replyReasoning: "A direct question with a same-day deadline is blocking a financing milestone.", isUnread: true,
    attachments: [{ filename: "TermSheet_SeriesB_redline_v3.pdf", mimeType: "application/pdf", size: 418_302 }],
  },
  {
    sender: "Theo Lindqvist", senderEmail: "theo@northwind-logistics.io", subject: "Production outage postmortem — need exec summary",
    body: "Dana,\n\nThe postmortem for Saturday's checkout outage is drafted. Customers saw failures for 47 minutes. Root cause was an expired certificate on the payments gateway.\n\nThe board asked for a one-paragraph executive summary by tomorrow morning. Could you review the draft and add your remediation commitments?\n\nTheo",
    receivedAt: h(2.1), category: "Urgent", priorityScore: 88, urgencyLevel: "High",
    summary: "Checkout outage postmortem is ready; board needs your exec summary and remediation commitments by tomorrow morning.",
    keyPoints: ["47-minute checkout outage on Saturday", "Root cause: expired payments-gateway certificate", "Board wants exec summary"],
    importantDates: ["Tomorrow morning — exec summary due"], requiresReply: true,
    recommendedAction: "Review the postmortem draft and add remediation commitments.",
    replyReasoning: "Board-facing request with explicit deadline addressed to you.", isUnread: true, attachments: [],
  },
  {
    sender: "Priya Ramanathan", senderEmail: "priya.r@clearline-health.org", subject: "Partnership pilot: kickoff date options",
    body: "Hi Dana,\n\nGreat to connect last week. Our team is ready to begin the 8-week pilot. We could kick off on either the 14th or the 21st. Which works better on your side?\n\nAlso, could you share the name of your technical lead so our engineers can coordinate access?\n\nBest,\nPriya",
    receivedAt: h(5.4), category: "Important", priorityScore: 76, urgencyLevel: "Medium",
    summary: "Clearline wants to start the 8-week pilot on the 14th or 21st and needs your technical lead's name.",
    keyPoints: ["8-week pilot ready to start", "Two kickoff options: 14th or 21st", "Needs technical lead contact"],
    importantDates: ["14th — kickoff option A", "21st — kickoff option B"], requiresReply: true,
    recommendedAction: "Pick a kickoff date and introduce your technical lead.", replyReasoning: "Two direct questions from an active partner.",
    isUnread: false, attachments: [],
  },
  {
    sender: "Hollis Grant", senderEmail: "hollis@grant-avery.law", subject: "Signed NDA — Meridian acquisition talks",
    body: "Dana,\n\nAttached is the countersigned mutual NDA with Meridian. It is effective immediately and runs for 24 months. No action needed unless you want to circulate it internally.\n\nRegards,\nHollis Grant",
    receivedAt: h(8.2), category: "Important", priorityScore: 68, urgencyLevel: "Medium",
    summary: "Countersigned Meridian NDA is in effect for 24 months. No action required.",
    keyPoints: ["Mutual NDA countersigned", "Effective immediately, 24-month term"], importantDates: ["Effective today for 24 months"],
    requiresReply: false, recommendedAction: "File the NDA; optionally share with the deal team.", replyReasoning: "Informational, explicitly no action needed.",
    isUnread: false, attachments: [{ filename: "Meridian_MNDA_executed.pdf", mimeType: "application/pdf", size: 201_557 }],
  },
  {
    sender: "Kenji Watanabe", senderEmail: "kenji@studio-arc.jp", subject: "Q3 brand refresh — first concepts",
    body: "Hello Dana,\n\nWe have uploaded three concept directions for the brand refresh to the shared folder. We would love your feedback on direction B in particular before Friday's review.\n\nKind regards,\nKenji",
    receivedAt: h(11), category: "Important", priorityScore: 61, urgencyLevel: "Medium",
    summary: "Three brand refresh concepts are ready; feedback on direction B requested before Friday.",
    keyPoints: ["Three concept directions uploaded", "Focus feedback on direction B"], importantDates: ["Friday — concept review"],
    requiresReply: true, recommendedAction: "Review direction B and send feedback before Friday.", replyReasoning: "Specific feedback request with a review date.",
    isUnread: true, attachments: [],
  },
  {
    sender: "Ana Ferreira", senderEmail: "ana@peoplesync.co", subject: "Offsite agenda — final draft",
    body: "Hi all,\n\nHere is the final draft agenda for next month's leadership offsite. Sessions run 9:00 to 17:30 both days. Dinner on day one is at Harbor House.\n\nComments welcome by end of week.\n\nAna",
    receivedAt: h(19), category: "Normal", priorityScore: 44, urgencyLevel: "Low",
    summary: "Final offsite agenda shared; two full days with dinner at Harbor House. Comments open until end of week.",
    keyPoints: ["Two days, 9:00 to 17:30", "Day one dinner at Harbor House"], importantDates: ["End of week — comments close"],
    requiresReply: false, recommendedAction: "Skim the agenda; reply only if you have changes.", replyReasoning: "Group email, comments optional.",
    isUnread: false, attachments: [{ filename: "Offsite_agenda_final.docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", size: 58_112 }],
  },
  {
    sender: "Calendar", senderEmail: "calendar-noreply@workspace.example", subject: "Updated: 1:1 with Theo moved to 3:30pm",
    body: "Your 1:1 with Theo Lindqvist has been moved from 2:00pm to 3:30pm today. Location: Room Fjord / video link unchanged.",
    receivedAt: h(23), category: "Normal", priorityScore: 39, urgencyLevel: "Low",
    summary: "Today's 1:1 with Theo moved to 3:30pm; same room and link.", keyPoints: ["New time: 3:30pm"], importantDates: ["Today, 3:30 PM — 1:1 with Theo"],
    requiresReply: false, recommendedAction: "No action; calendar already updated.", replyReasoning: "Automated notification.", isUnread: false, attachments: [],
  },
  {
    sender: "Rowan Achebe", senderEmail: "rowan@finops.northwind-logistics.io", subject: "Expense report approved — reimbursement Friday",
    body: "Hi Dana, your March expense report ($1,284.60) was approved and will be reimbursed in Friday's payroll run.",
    receivedAt: h(30), category: "Normal", priorityScore: 31, urgencyLevel: "Low",
    summary: "March expenses of $1,284.60 approved; paid out Friday.", keyPoints: ["Amount: $1,284.60", "Paid in Friday payroll"], importantDates: ["Friday — reimbursement"],
    requiresReply: false, recommendedAction: "None.", replyReasoning: "Confirmation only.", isUnread: false, attachments: [],
  },
  {
    sender: "The Fieldnote", senderEmail: "digest@thefieldnote.news", subject: "This week: AI regulation in the EU, explained",
    body: "Your weekly digest. Five stories on AI policy, a long read on chip supply chains, and a reader Q&A on data residency.",
    receivedAt: h(36), category: "Low Priority", priorityScore: 18, urgencyLevel: "None",
    summary: "Weekly newsletter on EU AI regulation and chip supply chains.", keyPoints: ["EU AI policy roundup", "Chip supply chain long read"], importantDates: [],
    requiresReply: false, recommendedAction: "Read later or archive.", replyReasoning: "Newsletter.", isUnread: true, attachments: [],
  },
  {
    sender: "GitHub", senderEmail: "noreply@github.com", subject: "[northwind/checkout] 3 new dependabot alerts",
    body: "Dependabot found 3 moderate vulnerabilities in northwind/checkout. Review the alerts in the security tab.",
    receivedAt: h(41), category: "Low Priority", priorityScore: 27, urgencyLevel: "Low",
    summary: "Three moderate dependency alerts on the checkout repo.", keyPoints: ["3 moderate severity alerts"], importantDates: [],
    requiresReply: false, recommendedAction: "Forward to the engineering on-call if not already triaged.", replyReasoning: "Automated alert.", isUnread: false, attachments: [],
  },
  {
    sender: "Lumen Air", senderEmail: "offers@lumenair.travel", subject: "Your fare alert: Lisbon from $412",
    body: "Fares to Lisbon dropped. Round trips from $412 for travel in May. Offer ends Sunday.",
    receivedAt: h(52), category: "Promotional", priorityScore: 8, urgencyLevel: "None",
    summary: "Promotional fare alert for Lisbon from $412.", keyPoints: ["Lisbon round trips from $412"], importantDates: ["Sunday — offer ends"],
    requiresReply: false, recommendedAction: "Ignore or archive.", replyReasoning: "Marketing email.", isUnread: true, attachments: [],
  },
  {
    sender: "Kestrel Coffee Co.", senderEmail: "hello@kestrelcoffee.shop", subject: "New single origin: Huila, Colombia",
    body: "Our new Huila lot is in. Notes of red apple and panela. Subscribers get 15% off this week.",
    receivedAt: h(70), category: "Promotional", priorityScore: 5, urgencyLevel: "None",
    summary: "Coffee subscription promotion, 15% off a new single origin.", keyPoints: ["15% off for subscribers"], importantDates: [],
    requiresReply: false, recommendedAction: "Archive.", replyReasoning: "Marketing email.", isUnread: false, attachments: [],
  },
];

export const DEMO_EMAILS: Email[] = seeds.map((s, i) => ({
  ...s,
  id: 1001 + i,
  recipient: "dana@northwind-logistics.io",
  snippet: s.snippet ?? s.body.replace(/\s+/g, " ").slice(0, 140),
  processedAt: new Date(new Date(s.receivedAt).getTime() + 90_000).toISOString(),
}));

export const DEMO_DRAFTS: Draft[] = [
  {
    id: 501, emailId: 1001, subject: "Re: Term sheet redlines due before 4pm today", recipient: "marisol@halvorsen-capital.com", tone: "Professional", status: "edited", gmailDraftId: null,
    content: "Hi Marisol,\n\nThanks for turning these around quickly. I approve the liquidation preference language in 4.2 as drafted. On the pro-rata carve-out, I would like to cap it at 5% of the round; happy to discuss if the strategic pushes back.\n\nPlease let the partners know we are on for Thursday.\n\nBest,\nDana",
    createdAt: h(0.4), updatedAt: h(0.3),
  },
  {
    id: 502, emailId: 1003, subject: "Re: Partnership pilot: kickoff date options", recipient: "priya.r@clearline-health.org", tone: "Friendly", status: "saved_to_gmail", gmailDraftId: "r-demo",
    content: "Hi Priya,\n\nWonderful news. The 21st works best for us. Our technical lead is Sam Oduya (sam@northwind-logistics.io), and I have copied them here so your engineers can coordinate access.\n\nLooking forward to it,\nDana",
    createdAt: h(5), updatedAt: h(4.8),
  },
  {
    id: 503, emailId: 1005, subject: "Re: Q3 brand refresh — first concepts", recipient: "kenji@studio-arc.jp", tone: "Concise", status: "local", gmailDraftId: null,
    content: "Hi Kenji,\n\nThanks. Direction B is the strongest. Please push the typography further and test it on dark backgrounds before Friday.\n\nDana",
    createdAt: h(10), updatedAt: h(10),
  },
];

const CATS: Category[] = ["Urgent", "Important", "Normal", "Low Priority", "Promotional"];
function distribution(list: Email[]) {
  return CATS.map((category) => ({ category, count: list.filter((e) => e.category === category).length }));
}

export const DEMO_DASHBOARD: Dashboard = {
  totalProcessed: DEMO_EMAILS.length,
  urgentCount: DEMO_EMAILS.filter((e) => e.category === "Urgent").length,
  requiresReplyCount: DEMO_EMAILS.filter((e) => e.requiresReply).length,
  draftsCount: DEMO_DRAFTS.length,
  distribution: distribution(DEMO_EMAILS),
  recentEmails: DEMO_EMAILS.slice(0, 6),
  lastProcessedAt: h(0.5),
};

export const DEMO_SETTINGS: Settings = {
  name: "Dana Whitcombe", defaultTone: "Professional", summaryLength: "balanced", prioritySensitivity: "balanced",
  batchLimit: 20, automaticProcessing: false, theme: "light", model: "gpt-5.4-mini",
};

export function demoAnalytics(days: number): Analytics {
  const activity = Array.from({ length: days }, (_, i) => {
    const d = new Date(now - (days - 1 - i) * 86400_000);
    const wave = Math.sin(i / 2.3) * 6 + Math.cos(i / 5.1) * 4;
    const weekday = d.getDay() === 0 || d.getDay() === 6 ? 0.35 : 1;
    const processed = Math.max(1, Math.round((17 + wave + (i % 7)) * weekday));
    return { date: d.toISOString().slice(0, 10), processed, urgent: Math.max(0, Math.round(processed * 0.13 + ((i * 7) % 3) - 1)), drafts: Math.round(processed * 0.21) };
  });
  const total = activity.reduce((a, p) => a + p.processed, 0);
  const urgent = activity.reduce((a, p) => a + p.urgent, 0);
  const drafts = activity.reduce((a, p) => a + p.drafts, 0);
  const important = Math.round(total * 0.22);
  const promo = Math.round(total * 0.19);
  const low = Math.round(total * 0.17);
  return {
    days, totalProcessed: total, urgentCount: urgent, requiresReplyCount: Math.round(total * 0.27), draftsCount: drafts, activity,
    distribution: [
      { category: "Urgent", count: urgent }, { category: "Important", count: important },
      { category: "Normal", count: Math.max(0, total - urgent - important - promo - low) },
      { category: "Low Priority", count: low }, { category: "Promotional", count: promo },
    ],
  };
}

export const PAGE_SIZE = 8;

export function demoListEmails(params: ListEmailsParams): EmailPage {
  let list = [...DEMO_EMAILS];
  const q = params.search?.trim().toLowerCase();
  if (q) list = list.filter((e) => [e.subject, e.sender, e.senderEmail, e.summary, e.body].some((f) => f.toLowerCase().includes(q)));
  if (params.category) list = list.filter((e) => e.category === params.category);
  if (params.requiresReply) list = list.filter((e) => e.requiresReply);
  if (params.sort === "priority") list.sort((a, b) => b.priorityScore - a.priorityScore);
  else if (params.sort === "oldest") list.sort((a, b) => +new Date(a.receivedAt) - +new Date(b.receivedAt));
  else list.sort((a, b) => +new Date(b.receivedAt) - +new Date(a.receivedAt));
  const page = params.page ?? 1;
  return { items: list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), total: list.length, page, pageSize: PAGE_SIZE };
}
