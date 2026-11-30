# SENTRY — AI-Powered Email Management

SENTRY is an AI-powered email management platform designed to make inbox management smarter, faster, and more organized.

Instead of manually going through every email, SENTRY helps users understand their inbox, identify important messages, analyze email content, and generate editable AI-assisted replies — while keeping the user in control.

## ✨ Features

- **Smart Inbox Management** — View and organize emails through a centralized dashboard.
- **AI-Powered Email Analysis** — Process emails and generate AI-assisted classifications and summaries.
- **Priority-Based Inbox** — Identify emails that deserve attention.
- **AI Reply Generation** — Generate editable reply suggestions.
- **Gmail Integration** — Connect an individual Gmail account through Google OAuth.
- **Draft Management** — Create, edit, and update Gmail drafts.
- **Analytics Dashboard** — View email activity and inbox insights.
- **Secure Authentication** — User authentication and account management using Clerk.
- **Privacy Controls** — Manage account data and analysis records.

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript |
| Build Tool | Vite |
| Styling | Tailwind CSS |
| Backend | Node.js, Express 5 |
| Database | PostgreSQL |
| ORM | Drizzle ORM |
| Authentication | Clerk |
| Email Integration | Gmail API, Google OAuth 2.0 |
| AI Integration | OpenAI integration |
| Package Manager | pnpm |

## 🏗️ Project Architecture

```text
SENTRY/
├── artifacts/
│   ├── sentry/                  # React frontend
│   └── api-server/              # Express backend
├── lib/
│   ├── db/                      # Database schemas and ORM
│   ├── api-client-react/        # Frontend API client
│   ├── api-spec/                # API specifications
│   ├── api-zod/                 # Shared validation
│   └── integrations-openai-ai-server/
├── docs/
│   └── GMAIL_SETUP.md           # Gmail integration guide
├── scripts/
├── package.json
├── pnpm-workspace.yaml
├── pnpm-lock.yaml
└── render.yaml
```

## 🔐 Security & Privacy

SENTRY is designed with user control and data protection in mind.

- Individual Gmail account authorization.
- Encrypted OAuth token storage using AES-256-GCM.
- User-specific data access and isolation.
- Email content treated as untrusted input during AI processing.
- AI-generated replies remain editable drafts.
- No automatic email sending.
- No automatic email processing in this release.

**Important:** Users remain responsible for reviewing AI-generated replies before sending them through Gmail.

## 🚀 Getting Started

### Prerequisites

- Node.js
- pnpm
- PostgreSQL database
- Clerk application credentials
- Google Cloud project with Gmail API enabled
- Required AI integration credentials

### Installation

Clone the repository:

```bash
git clone https://github.com/ashaunticX/sentry-ai-email-management.git
cd sentry-ai-email-management
```

Install dependencies:

```bash
corepack enable
pnpm install
```

Configure the required environment variables for authentication, database connectivity, Google OAuth, token encryption and AI integration.

Build the project:

```bash
pnpm build
```

Start the API server using its production start script:

```bash
pnpm --filter @workspace/api-server start
```

Refer to `docs/GMAIL_SETUP.md` for Gmail OAuth configuration and integration details.

## 🌐 Deployment

SENTRY includes a Render deployment configuration in `render.yaml`.

The application is designed to run with a Node.js backend, a production-built React frontend, and a PostgreSQL database.

Production deployment requires correctly configured environment variables, database connectivity, Clerk authentication and Google OAuth callback URLs.

## ⚠️ Current Limitations

- Gmail access requires an authorized Google OAuth connection.
- Gmail restricted-scope verification and applicable security assessment requirements must be addressed before unrestricted public access.
- AI-generated content should always be reviewed by the user.
- Live Gmail mailbox workflows require production integration testing.

## 🎯 Project Goal

The goal of SENTRY is simple:

**Spend less time managing emails. Spend more time on what actually matters.**

---

Built with curiosity, engineering, and a little help from AI.

**SENTRY — Your inbox, under control.**
