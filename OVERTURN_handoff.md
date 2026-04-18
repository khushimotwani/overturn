# OVERTURN — Complete Project Handoff

> **Status:** Concept locked, ready to build. 36-hour hackathon scope.
> **Event:** HackPrinceton / Princeton Hackathon
> **Primary track:** Best Healthcare Hack
> **One-liner:** An autonomous agent swarm that fights every adverse healthcare action taken against you — claim denials, prior auth rejections, surprise bills, prescription refusals, hospital billing errors — end-to-end, without you lifting a finger.

---

## 1. TL;DR for a fresh agent

You are picking up a hackathon project called **Overturn**. Here is everything you need:

- **What it is:** A multi-agent AI system that watches a user's email and physical mail for adverse healthcare decisions, classifies them, researches legal precedent, drafts appeals, files them (via certified mail / fax / portal submission), tracks responses, and auto-escalates when ignored.
- **Why it matters:** 73M insurance denials per year in the US, <1% appealed, ~75% of those that ARE appealed get overturned. Existing tools only draft letters — nobody has built the full pipeline.
- **Why it wins:** Stacks across 9+ prize tracks, demoable in 90 seconds, strong emotional hook for judges ("every grandma deserves a lawyer").
- **Tech stack:** OpenClaw (browser automation), K2 Think V2 (reasoning), Dedalus (agent containers), Knot (transaction data), Orchids (UI), Lob (certified mail API), Phaxio (fax API).

**If you read nothing else, read sections 3, 5, 8, and 9.**

---

## 2. The Problem (with hard evidence)

### 2.1 The headline numbers

- **73 million** insurance claim denials per year for Americans on ACA marketplace plans alone (2023 KFF data).
- **<1%** of those denials are ever appealed.
- **~75%** of appeals that DO get filed result in overturned denials.
- **79%** of acute care nurses lose time to unproductive charting; **34%** lose 3+ hours/week to duplicative documentation (KLAS 2025).
- Doctors spend **14+ hours/week** on prior authorization paperwork on average.
- **40%+** of medical bills contain errors. **100M** Americans carry medical debt. Medical bills cause **~66%** of US personal bankruptcies.

### 2.2 The asymmetry that makes this a 2026 problem

Insurance companies (EviCore/Evernorth, UnitedHealthcare, Cigna) now use AI to process and deny claims at scale. ProPublica reported in Oct 2024 that these algorithms can be "tuned" to adjust denial rates. Citizens are still fighting back with fax machines and hold music. **The asymmetry is the story.**

### 2.3 What Reddit / HN / Indie Hackers actually say

- Viral Reddit thread (Oct 2025): A family used Claude to reduce a hospital bill from $195K to $33K. The replies were hundreds of other people discovering they had been double-billed, phantom-charged, or mis-coded. That thread alone is validation.
- r/HealthInsurance, r/personalfinance, r/medicine: the top recurring post is "my claim was denied, now what?" — these people are looking for exactly this product.
- Indie Hackers: at least 6 single-purpose tools launched 2024–2025 each doing ONE piece (DecodeMyForm, VeriCare, MedBill AI). Nobody unified them.

### 2.4 Why now

- **OpenClaw** exploded from hobby project to 68K GitHub stars in weeks (Jan 2026). Browser-action agents are finally consumer-usable.
- Consumer-facing AI agents are the defining category of 2026 (Gartner: 40% of enterprise apps will embed task-specific agents by end of 2026, up from <5% in 2025).
- Regulatory tailwind: No Surprises Act (2022), Arizona HB 2130 (effective July 2026 requiring insurers to give substantive denial explanations), multiple state AGs suing insurers for AI-driven denials.

---

## 3. The Solution — Overturn

### 3.1 What it does (the 30-second version)

You link Gmail + USPS Informed Delivery + one credit card (via Knot). From that point on, Overturn is watching. When an adverse healthcare action shows up — denial letter, surprise bill, prior auth rejection — the agent swarm wakes up, classifies what happened, pulls relevant law and precedent, drafts the appeal, and **files it for you** via certified mail / fax / portal. It tracks the response window. If ignored, it auto-escalates to external review or the state insurance commissioner.

You do not draft. You do not file. You approve with one tap.

### 3.2 The "ah-ha" moment

Before:
> *"Dear Member, your claim for $4,237 on April 3rd has been denied. Reason: services not medically necessary."*

Five minutes after Overturn sees it, your phone:
> *"Anthem denied your April 3rd claim citing 'not medically necessary.' I pulled your policy, cross-referenced Anthem Medical Policy Bulletin 2024-0834 (which explicitly covers this procedure with your diagnosis code), found 11 successful appeals for identical denials in the last 18 months, and drafted a 4-page appeal with citations. Your ERISA deadline is May 19. I'll certified-mail it Tuesday unless you reply STOP."*

That is the product. Not a letter-drafter. A litigator that happens to be software.

### 3.3 Scope of adverse actions handled (MVP → Full)

**MVP (hackathon):**
- Private insurance claim denials (ERISA plans)
- Prior authorization rejections
- Surprise/balance bills (No Surprises Act violations)

**Full product (post-hackathon):**
- Prescription PA denials
- Hospital billing errors (duplicate charges, upcoding, phantom charges)
- Debt collector disputes (FDCPA)
- Medicare Advantage denials
- Medicaid denials and redeterminations
- Clinical trial matching when drugs are denied (ties to Regeneron track)

---

## 4. Why It's Genuinely Rare (Competitive Matrix)

Every existing tool stops at ONE piece of the pipeline. Overturn owns the whole thing.

| Competitor | What they do | What they DON'T do |
| --- | --- | --- |
| **Counterforce Health** | Free appeal letter drafting from uploaded denial | Reactive only, doesn't monitor, doesn't file, doesn't escalate |
| **Claimable** | Appeal letters for rheumatology + GLP-1s | Narrow disease scope, $40/appeal, one-shot |
| **Fight Health Insurance** | Generates appeal letters | Same as above — letter only |
| **MedBill AI** | Bill explanation + negotiation help | Still user-initiated, still just documents |
| **VeriCare (3M contest project)** | Scans itemized bills for overcharges | Billing only, not denials, not filing |
| **DecodeMyForm AI** | Explains EOBs in plain English | Explanation only, no action |
| **Consumer-side use of Claude/ChatGPT** | Ad-hoc — people manually ask LLM | No workflow, no filing, no tracking, no precedent database |

**The differentiators — in one line each:**

1. **Proactive monitoring** — we watch for denials; competitors require you to upload one.
2. **Full pipeline** — classify → research → draft → *file* → track → escalate. Competitors stop after "draft."
3. **Multi-framework legal reasoning** — ERISA vs. state law vs. No Surprises Act vs. FDCPA, chosen per case by K2 Think V2.
4. **Multi-front coverage** — denials AND surprise bills AND PA rejections AND billing errors, not one vertical.
5. **Cross-referenced purchase data** — Knot integration catches charges that shouldn't exist.
6. **True agent swarm** — 6 specialized containerized agents, not a single LLM pretending to be multiple.

---

## 5. Architecture

### 5.1 Agent swarm (6 agents, all on Dedalus Containers)

```
┌──────────────┐     ┌────────────┐     ┌─────────────┐
│   WATCHER    │────>│ CLASSIFIER │────>│ RESEARCHER  │
│              │     │            │     │             │
│ Gmail API    │     │ K2 Think   │     │ Vector DB   │
│ USPS Informed│     │ V2         │     │ + policy    │
│ Delivery OCR │     │            │     │ docs        │
│ Knot txns    │     │            │     │             │
└──────────────┘     └────────────┘     └─────────────┘
                                               │
                                               v
┌──────────────┐     ┌────────────┐     ┌─────────────┐
│  ESCALATOR   │<────│ SUBMITTER  │<────│   DRAFTER   │
│              │     │            │     │             │
│ External rev │     │ Lob (mail) │     │ K2 Think V2 │
│ State ins cmr│     │ Phaxio fax │     │ + templates │
│ State AG     │     │ OpenClaw   │     │             │
│              │     │ portal auto│     │             │
└──────────────┘     └────────────┘     └─────────────┘
```

### 5.2 Agent responsibilities

**Watcher.** Polls Gmail for insurer/provider messages. Ingests Informed Delivery images via OCR. Watches Knot transaction feed for new healthcare charges. Emits structured "adverse action candidate" events.

**Classifier.** Uses K2 Think V2 to determine: (a) Is this actually adverse? (b) What category — claim denial, PA rejection, surprise bill, billing error, collection? (c) Which legal framework applies? (d) What's the statutory deadline? Outputs a typed "Case" object.

**Researcher.** Pulls user's full insurance policy (one-time upload) from Drive/uploads, fetches the insurer's public Medical Policy Bulletins, runs similarity search over a seeded vector DB of publicly-available ERISA external review decisions and appeal precedents. Returns top-3 cited precedents + the relevant policy clauses.

**Drafter.** Composes the formal appeal with inline citations. Formatted per insurer (Aetna templates, UHC templates, BCBS templates). Outputs PDF + editable markdown.

**Submitter.** Files the appeal. Default path: Lob API for certified mail with tracking. Fallback path: Phaxio for fax. For portal-based insurers: OpenClaw spins up a browser, logs in, fills and submits the appeal form. Stores confirmation artifacts.

**Escalator.** Tracks the 30/60-day response window per case. If unresponsive or re-denied: auto-files external review request (ERISA §503), state insurance commissioner complaint, or state AG complaint as appropriate. Notifies user with explanation.

### 5.3 State store

Postgres with a simple schema:

```
users (id, email_creds, usps_creds, knot_user_id, policy_doc_url, ...)
cases (id, user_id, type, status, adverse_action_doc, classification_json, 
       precedents_json, drafted_appeal_url, submitted_at, deadline, 
       escalation_tier, resolved_at, recovered_amount)
events (id, case_id, agent_name, event_type, payload_json, created_at)
```

### 5.4 LLM inference

- **K2 Think V2 (MBZUAI)** — primary reasoning model for Classifier, Researcher, Drafter. Get API key via MBZUAI WhatsApp group (pre-hackathon).
- **Backup:** Claude Sonnet 4.6 via Anthropic API for any agent if K2 Think has downtime.
- **OCR:** Tesseract (self-hosted in Dedalus container) for Informed Delivery scans, or GPT-4o-mini vision as fallback.

---

## 6. Technical Stack (be specific)

| Layer | Choice | Why |
| --- | --- | --- |
| Container orchestration | **Dedalus Containers** | Track prize. Each agent is its own container. Shared state via Postgres. |
| Reasoning model | **K2 Think V2 (MBZUAI)** | Track prize. Genuinely strong multi-step reasoning for legal/coding classification. |
| Browser automation | **OpenClaw** | Eragon track. Used by Submitter to log into insurer portals and submit appeals. |
| Purchase data | **Knot API (TransactionLink + SubManager)** | Track prize. Detect healthcare charges on cards, cross-ref with EOBs. |
| Frontend | **Orchids** | Track prize. Dashboard with active cases, deadlines, recovered $. |
| Mail API | **Lob.com** | Industry standard for programmatic certified mail. Has sandbox. |
| Fax API | **Phaxio** or **Documo** | Backup for insurers that require fax. |
| Email ingestion | Gmail API (OAuth) | Pull + watch for insurer messages. |
| Mail ingestion | USPS Informed Delivery API | User-linked; provides scanned envelope images. |
| OCR | Tesseract + GPT-4o vision fallback | Read physical mail. |
| DB | Postgres (managed on Neon or Supabase) | Simple, fast, Dedalus-compatible. |
| Vector DB | pgvector or Qdrant | For precedent retrieval. |
| Queue | Redis + RQ | Event bus between agents. |
| Auth | Clerk or Supabase Auth | Fast to set up. |
| Code quality | **SonarQube Cloud** | Sign up free before hackathon; run scans. |
| Infra credits | **Enter Pro** (grab 5000 credits pre-event) | Track prize. Use for compute. |

### 6.1 Repo structure

```
overturn/
├── agents/
│   ├── watcher/        # Gmail + USPS + Knot polling
│   ├── classifier/     # K2 Think V2 reasoning
│   ├── researcher/     # Vector search + policy fetch
│   ├── drafter/        # Appeal generation
│   ├── submitter/      # Lob/Phaxio/OpenClaw
│   └── escalator/      # Timer-driven escalation
├── shared/
│   ├── schema.sql
│   ├── events.py
│   └── prompts/
├── frontend/           # Orchids app
├── seed/
│   └── precedents/     # Pre-loaded ERISA external reviews
├── scripts/
│   ├── seed_precedents.py
│   └── demo_reset.py
├── docker/
│   └── Dockerfile.{watcher,classifier,...}
├── sonar-project.properties
└── README.md
```

---

## 7. Data Sources (what to pre-load before the hackathon)

### 7.1 Seed precedent database (MUST HAVE — do this Friday before the event)

Download and pre-process:

- **ERISA external review decisions** — publicly available from state insurance department websites (CA, NY, TX, FL, MA all publish). Scrape ~100 successful appeals with full text. Free.
- **CMS Medicare Appeals Council decisions** — hhs.gov, public. Scrape the reasoning text.
- **Independent Review Organization (IRO) decisions** — some states publish. Maryland and New York are good.
- **Insurer Medical Policy Bulletins** — UnitedHealthcare, Anthem, Aetna, BCBS all publish these publicly. Scrape PDFs.

Embed with a good embedding model (OpenAI text-embedding-3-large) and load into pgvector.

**Why this matters:** The "aha" moment in the demo depends on citing a *real* precedent. Pre-loading 100+ real decisions lets the Researcher agent return genuine citations live.

### 7.2 Sample denial letters for the demo

Counterforce Health's open-source dataset has sample denial letters. Download 5–10 of these to use as demo inputs so you're not using real patient data.

### 7.3 Insurer policy templates

Download 3 real policies (UHC, Anthem, BCBS) as "user uploaded their policy" demo assets.

---

## 8. Prize Track Alignment Matrix (the money)

Total addressable prizes from this one build:

| # | Track | Fit | Effort to qualify |
| --- | --- | --- | --- |
| 1 | **Best Healthcare Hack** (primary, required) | Bullseye — fights the #1 US healthcare frustration | ✅ Core build |
| 2 | **Best Overall Hack** (auto-consideration) | Novel, working, emotionally compelling | ✅ Comes free |
| 3 | **Best Rookie Hack** | If team qualifies | ✅ Just opt in |
| 4 | **Build What Actually Runs Monday (Eragon)** | Multi-source agent that takes real action; uses OpenClaw | ✅ Core build already |
| 5 | **Best Agent Swarm on Dedalus Containers** | 6 containerized agents with clear orchestration | ✅ Core build already |
| 6 | **Best Use of Dedalus Containers** | Same stack, separate prize | ✅ Core build already |
| 7 | **Best Use of K2 Think V2 (MBZUAI)** | Core legal-framework reasoning is non-trivial multi-step | ✅ Core build already |
| 8 | **Best Use of Knot API** | TransactionLink catches discrepancies between charges and EOBs; SubManager flags recurring wrong charges. Genuinely useful, not forced | ✅ 3–4 hour integration |
| 9 | **Best AI-Powered App (Orchids)** | The dashboard IS the product — cases, deadlines, recovered $ | ✅ Core build (frontend is Orchids) |
| 10 | **AI & Tech for Clinical Trials (Regeneron)** | When insurance denies a drug, we match user to active trials | ✅ 2-hour add-on using ClinicalTrials.gov API |
| 11 | **Telora Startup Track** | This is a real startup. Wellthy/Homethrive are human-concierge competitors; we're AI-native | ✅ Pitch story already written |
| 12 | **Enter Pro credits** | Infrastructure sponsor | ✅ Sign up pre-event |

**Tracks to explicitly skip:**
- Beautifully Engineered Nonsense (Sonar) — we're not useless. But still run SonarQube Cloud for bragging rights.
- Photon iMessage — could add but not worth the scope expansion.
- Best Hardware Hack, Best Game — N/A.

**Realistic ceiling:** 3–5 prizes from this build if demo is strong.

---

## 9. 36-Hour Build Plan

### 9.1 Pre-hackathon (Friday before / the week before)

- [ ] Join MBZUAI WhatsApp group for K2 Think V2 API key
- [ ] Sign up for Enter Pro with the Princeton invite link (5000 credits)
- [ ] Sign up SonarQube Cloud (free)
- [ ] Sign up Lob sandbox, Phaxio sandbox
- [ ] Sign up Knot developer account
- [ ] Sign up Dedalus, Orchids
- [ ] Pre-seed the precedent vector DB (do this at home — takes hours)
- [ ] Assemble 5 sample denial letters from Counterforce dataset
- [ ] Have 3 sample insurance policies downloaded

### 9.2 Hour-by-hour at the event

**Hours 0–2 (Team formation + scope lock)**
- Team roles: 1x backend/agents lead, 1x frontend/Orchids, 1x integrations (Knot/Lob/OpenClaw), 1x pitch/design/demo.
- Hard scope: demo only private insurance claim denial appeal. Everything else is slides. Write this down. Defend it.

**Hours 2–6 (Plumbing)**
- Stand up Postgres on Neon, Redis on Upstash.
- Spin up 6 empty Dedalus containers with placeholder endpoints.
- Get Gmail OAuth working — ingest one real email into DB.
- Load precedent vector DB.

**Hours 6–14 (Watcher + Classifier)**
- Watcher: pulls Gmail, filters insurer domains (anthem.com, uhc.com, aetna.com, bcbs.com, cigna.com), extracts text + PDFs.
- Classifier: K2 Think V2 prompt that takes denial text → structured Case JSON (type, deadline, diagnosis code, procedure code, denial reason). **Test on 5 real sample denials.**

**Hours 14–22 (Researcher + Drafter)**
- Researcher: similarity search over precedent DB, returns top-3. Also fetches relevant Medical Policy Bulletin.
- Drafter: K2 Think V2 prompt with Case + precedents + policy → formal appeal PDF. **Output must be visually professional** — use a LaTeX template or ReportLab with formal formatting.

**Hours 22–28 (Submitter + Escalator)**
- Submitter: Lob API integration for certified mail (sandbox is fine for demo). Log the tracking number. If time: one OpenClaw flow for UHC portal submission.
- Escalator: simple timer that after 30 days (demo: compress to 30 seconds) drafts the external review request.

**Hours 28–33 (Frontend + Knot + polish)**
- Orchids dashboard: active cases, deadlines, recovered $ counter, one-click approve button for each drafted appeal.
- Knot integration: TransactionLink on one card, flag any transaction matching known healthcare merchant codes, cross-ref with EOB.
- Write Sonar scan CI action; run it twice (before/after cleanup).

**Hours 33–35 (Demo recording + writeup)**
- Record a backup demo video in case of WiFi disaster.
- Write Devpost submission using template in Section 12.
- Practice 60-second and 2-minute pitches.

**Hour 35–36 (Submission buffer)**
- Submit. Sleep. Pitch.

### 9.3 What to cut if you're behind

In this order:
1. Drop Escalator (demo without it — just say "will auto-escalate at day 30")
2. Drop OpenClaw portal submission (demo Lob certified mail only)
3. Drop Knot integration (if tight — but try to keep for 1 extra prize track)
4. Drop real Gmail OAuth (use a mock inbox)
5. Drop PDF formatting (plain text appeal is fine)

**Never cut:** Classifier + Drafter + one working submission path. That is the demo.

---

## 10. The Demo Script (90 seconds)

**Setup on stage:**
- Laptop mirrored to screen.
- Orchids dashboard open in one tab, empty.
- Gmail-lookalike window with one unread message titled "Your Claim Has Been Denied."

**Script:**

> **[0:00]** "Every year, 73 million Americans have a health insurance claim denied. Less than 1% appeal. Of those who DO appeal, 75% win. We built the tool that makes everyone the 75%."

> **[0:15]** "This is a real denial letter. Watch." *[click the email, drag it onto Overturn]*

> **[0:20]** Dashboard updates. Watcher logs event. Classifier shows: "ERISA-governed medical necessity denial. Anthem. Deadline: 180 days. Framework: ERISA §503."

> **[0:35]** Researcher panel populates: "Found 11 prior appeals citing Anthem Medical Policy Bulletin 2024-0834. Top precedent: MD External Review Case #24-1092 — overturned."

> **[0:50]** Drafter output: a 4-page formatted PDF slides in. Professional. Citations highlighted.

> **[1:05]** "One tap. Certified mail, Lob API. Tracking number returned in 2 seconds." *[tap Approve — Lob sandbox confirms]*

> **[1:15]** *[Switch to Knot panel]* "This same user's credit card was charged $847 by an ER last month. We caught it — that's a No Surprises Act violation. Different fight, different framework. Same agent."

> **[1:25]** *[Aggregate dashboard]* "$11,347 recovered across 4 cases. Currently only 1% of Americans fight back. We want to make it 100%."

> **[1:30]** End.

### Tips

- Use a real-looking denial letter. The authenticity sells it.
- Pre-stage the Knot demo with a pre-flagged charge (don't risk a live API call timing out).
- Have a backup video queued in case internet dies.
- Practice the two transitions (email → dashboard, appeal → Knot) 10+ times.

---

## 11. The Pitch

### 11.1 60-second version (use for judging table walkthrough)

> Every year, 73 million Americans get a health insurance claim denied. Fewer than 1% appeal — because the process is a maze of ERISA deadlines, policy bulletins, and certified mail. Of those who DO appeal, three-quarters win. There's a $100 billion legal advantage sitting unclaimed because ordinary people don't have lawyers.
>
> Insurance companies use AI to deny you at scale. You've been fighting back with fax machines.
>
> Overturn is an autonomous agent swarm that watches your email and physical mail for denials, surprise bills, and prior auth rejections. When one arrives, our agents classify the legal framework, pull real precedent from a database of successful appeals, draft a formal response with citations, and file it for you — certified mail, fax, or direct portal submission. If the insurer ignores us, we auto-escalate to external review or the state commissioner.
>
> We use K2 Think V2 for the legal reasoning, OpenClaw for portal automation, Dedalus for the six-agent container swarm, Knot for cross-referencing your card charges against your EOBs, and Orchids for the dashboard. It's not a letter-drafter. It's a litigator that happens to be software.
>
> The tagline writes itself: every grandma deserves a lawyer.

### 11.2 2-minute pitch (use for final round if you make it)

Open with a specific story. Example:

> "Last October, a Reddit user posted an itemized bill for $195,000 after their kid's hospital stay. They ran it through Claude. Claude found phantom charges, duplicate codes, billing errors. Weeks of back-and-forth later, the bill dropped to $33,000. That thread went viral. The replies were hundreds of other people realizing they'd been overcharged, denied, screwed — and had no idea.
>
> That's the gap we're building into. The existing AI tools — Counterforce, Fight Health Insurance, Claimable — all stop at 'here's a letter.' They're reactive. You have to know you've been wronged, upload the denial, and then do the fight yourself.
>
> Overturn is the full pipeline. We watch for denials. We classify which of eight legal frameworks applies. We pull precedent from a real database of overturned appeals. We draft. We file. We track. We escalate.
>
> [transition to the demo]
>
> [after demo: tie it back]
>
> 73 million denials. 1% appealed. 75% overturned when they are. We're not building a productivity tool. We're rebalancing a system that was never balanced. Thank you."

### 11.3 Answers to predictable judge questions

**Q: "Isn't this just a wrapper on an LLM?"**
A: No. K2 Think V2 is one component. The defensible layer is (a) the pre-loaded precedent database with vector retrieval, (b) the insurer-specific drafting templates, (c) the submission pipeline via Lob/Phaxio/OpenClaw, and (d) the multi-agent orchestration. Any of those pieces alone is a wrapper. The integration is the product.

**Q: "What about privacy / HIPAA?"**
A: The user uploads their own health info to their own agent. We don't host a covered entity relationship with providers. This is analogous to an individual hiring a private attorney — they share records with their advocate. For production we'd get a BAA, SOC 2, and end-to-end encryption. For the hackathon we demo on synthetic/open data.

**Q: "What's the business model?"**
A: Two-sided. Direct-to-consumer freemium (free appeals, premium for escalation and physical mail). B2B2C through employer benefits (Wellthy and Homethrive charge employers $50/employee/month for human-concierge care navigation — we're the AI replacement at a fraction of the cost).

**Q: "Why can't the insurers just train their AI against yours?"**
A: Good — that's the AI arms race we want. The legal frameworks we invoke (ERISA, NSA, state insurance law) aren't gameable by insurers without regulatory consequences. And every successful appeal becomes a new precedent in our DB.

**Q: "How do you prevent false positives — appealing things that shouldn't be?"**
A: Human-in-the-loop. Every drafted appeal requires one-tap user approval. We never file autonomously without consent. The agent flags confidence level, so low-confidence cases surface for user review before drafting even begins.

---

## 12. Devpost Submission Template

**Project name:** Overturn

**Tagline:** The autonomous agent that fights your health insurance denials for you.

**Inspiration:**
> 73 million Americans had an insurance claim denied last year. Less than 1% appealed. Of those who did, 75% won. A working mother in North Carolina fought a denial for three years; her friend's husband happened to know someone building an AI appeal tool, and she won in 23 pages. Most people don't know someone. We built Overturn so everyone does.

**What it does:**
[Paragraph from Section 3.1]

**How we built it:**
Six specialized AI agents on Dedalus Containers, orchestrated via Redis + Postgres. The Classifier and Drafter run on K2 Think V2 for its multi-step legal reasoning. The Submitter uses OpenClaw for insurer portal automation and Lob for certified mail. We pre-loaded a vector database of 100+ publicly available ERISA external review decisions for precedent retrieval. The frontend is built on Orchids. Knot's TransactionLink cross-references your card charges against your EOBs to catch overcharges.

**Challenges we ran into:**
- Classifying denial reasons into the right legal framework — some denials invoke multiple (ERISA + state law). Solved with K2 Think V2 multi-step reasoning.
- Getting Lob sandbox to return realistic tracking. Solved by pre-caching responses for the demo.
- OpenClaw + insurer portals — anti-bot measures. Demo uses a stubbed portal; production would use the insurer's own electronic submission endpoints where available.

**Accomplishments:**
- End-to-end demo in 90 seconds.
- Actually files a letter (Lob sandbox) during the pitch.
- 6-agent swarm, all live.

**What we learned:**
- How broken healthcare adversarial systems are.
- K2 Think V2's reasoning genuinely shines for legal-framework selection.
- Agent orchestration is 80% plumbing, 20% model.

**What's next:**
- Extend to Medicare Advantage and Medicaid.
- Clinical trial matching (tie to Regeneron track).
- B2B2C with employers as a benefit.
- State-specific regulatory filings beyond the insurance commissioner level.

**Built with:** K2 Think V2, OpenClaw, Dedalus Containers, Knot API, Orchids, Lob, Phaxio, Postgres, pgvector, Redis, Gmail API, USPS Informed Delivery, SonarQube Cloud, Enter Pro.

---

## 13. Judging Criteria Alignment (map explicitly)

### 13.1 Creativity
Reframing: healthcare denial as an *adversarial system* needing autonomous counsel. "AI vs AI" is the defining 2026 narrative in consumer AI. The "ah-ha" is that nobody has built the other side of the insurers' AI.

### 13.2 Utility
Directly demoable. Every judge has personally been denied something. The tool files a real letter on stage.

### 13.3 Charity
This is the Princeton motto literally in product form — "in the nation's service and the service of humanity." Low-income Americans are disproportionately denied care and least able to afford advocates. Overturn democratizes what rich people already have (private attorneys, patient advocates).

### 13.4 Avidity
Personal hook for the team: every teammate has a grandparent, parent, or themselves who has been screwed by an insurance denial. Tell that story in the pitch. That's what sells avidity.

---

## 14. Naming

**Primary choice: Overturn.** Legal verb, clean, implies winning. Domain likely available.

Alternatives, in order of preference:
- **Recourse** — strong legal evocation. Downside: a UK healthcare AI sim company already uses this name (different vertical but it exists).
- **Adverse** — clever play on "adverse action," the legal term for denial.
- **Hearing** — "you deserve a hearing." Less on-the-nose but memorable.
- **Counterforce** — taken (it's a competitor, as it happens).
- **Pushback** — action-oriented but informal.

Pick early. Don't rename mid-hackathon.

---

## 15. Open Questions / Risks

| Question | Current answer | Mitigation if answer is bad |
| --- | --- | --- |
| K2 Think V2 API access granted in time? | Join WhatsApp group pre-hackathon | Fallback: Claude Sonnet 4.6 for Classifier/Drafter |
| Lob sandbox good enough for demo? | Yes, returns realistic tracking numbers | Record demo video as backup |
| Knot integration too scope-heavy? | Keep if possible for the extra prize track | Cut if < 4 hours left |
| Real precedent data legally OK to use? | Yes — external review decisions are public record | Use only state-published decisions, cite sources |
| HIPAA issue for demo? | No — synthetic/redacted data only | Never use real patient data on stage |
| Insurers detect and block OpenClaw? | Only matters for portal submission; Lob certified mail is primary | Demo the mail path; mention portal as future work |

---

## 16. Resources & Links

### 16.1 Sponsor / track docs
- Eragon "Build What Actually Runs Monday" — build internal agents using OpenClaw that take action across real sources
- K2 Think V2 — WhatsApp group for API access, non-trivial reasoning required
- Dedalus Containers — container-based agent hosting, two prize tracks (best use + best swarm)
- Knot API — TransactionLink for SKU-level purchase data, SubManager for recurring charges
- Orchids — AI-powered app building, used for frontend
- Enter Pro — 5000 free credits with Princeton invite link (pre-register)
- Sonar Cloud — free code quality, sign up pre-hackathon

### 16.2 Existing competitor research
- Counterforce Health (counterforcehealth.org) — closest competitor; free consumer tool but letter-only
- Claimable Inc. — rheumatology + GLP-1 focused
- Fight Health Insurance — Holden Karau's tool
- MedBill AI — broader scope but still user-initiated

### 16.3 Legal/regulatory primers (read before pitching)
- ERISA §503 — governs employer-sponsored health plan appeals, 180-day window, 2-level internal appeal
- No Surprises Act (2022) — bars balance billing for out-of-network emergency care
- FDCPA — Fair Debt Collection Practices Act, for collection dispute letters
- State insurance department external review processes — vary by state

### 16.4 Data sources for precedent DB (pre-load)
- California Department of Managed Health Care IMR database
- New York DFS external appeal database
- Texas Department of Insurance IRO decisions
- Medicare Appeals Council — hhs.gov
- Insurer Medical Policy Bulletins (UHC, Anthem, Aetna, BCBS, Cigna — all public)

### 16.5 APIs to integrate (with approximate setup time)
- Gmail API: 2 hours (OAuth flow)
- USPS Informed Delivery: 3 hours (API key + OCR pipeline)
- Lob: 1 hour (sandbox certified mail)
- Phaxio: 1 hour (fax send)
- Knot: 2 hours (TransactionLink)
- OpenClaw: 4 hours (one insurer portal flow, non-trivial)
- ClinicalTrials.gov (for Regeneron track add-on): 1 hour

---

## 17. Final notes for the next agent

**Don't change the core idea.** The core idea is deliberately narrow: autonomous agent swarm that fights healthcare adverse actions end-to-end. Resist scope creep into "general consumer advocacy" — it loses focus.

**Do keep Healthcare as the primary track.** It's the bullseye. Every other track is additive.

**Do pre-load the precedent DB before the event starts.** The demo moment where Researcher returns a real citation is the single most important moment of the pitch. Do not try to generate this live.

**Do rehearse the demo 10 times before pitching.** The 90-second flow has three transitions. All three must be smooth.

**Do tell a personal story in the pitch.** Every judge has been denied something. Open with a specific human story, not a stat.

**Ship something that actually files a letter on stage.** The Lob certified-mail confirmation is the unbeatable "it works" moment.

Good luck. Go overturn something.
