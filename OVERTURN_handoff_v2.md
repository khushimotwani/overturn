# OVERTURN — Continuity-of-Care Agent
## Complete Project Handoff (v2 — Healthcare-Track Refined)

> **Status:** Concept locked, ready to build. 36-hour hackathon scope.
> **Event:** HackPrinceton, April 17–19
> **Primary track:** Best Healthcare Hack
> **Reframe:** 50/50 clinical + legal. The agent makes clinical judgments about denials and acts on them — it doesn't just file paperwork.
> **One-liner:** An autonomous agent that protects patients when insurers block care — by reasoning about both the medicine and the law.
> **Tagline:** *"Every patient deserves a lawyer AND a doctor in their corner."*

---

## 0. What Changed From v1 (read first if you saw the earlier version)

The original Overturn concept was correct but lived closer to legaltech/fintech than healthcare. A judge skimming the healthcare track description ("telehealth, AI diagnostics, mental health, fitness") would pattern-match "insurance appeal" to the wrong category. The fix is not to weaken the legal engine — it's to add a second, equally strong **clinical engine** that the agent uses to make medical decisions, not just legal ones.

**The three additions that make this 50/50 healthcare:**

1. **Clinical guideline grounding** — the Researcher retrieves from real medical literature (ACR Appropriateness Criteria, AAN guidelines, NCCN, USPSTF) alongside legal precedent. Medical brain, not just legal brain.
2. **Care impact / harm modeling** — the agent reasons about the clinical *consequence* of delay: diagnostic delay, opioid exposure, disease progression. The appeal argues harm-of-delay, not just policy violation.
3. **Urgency triage + differentiated pathways** — every denial gets a clinical urgency tier (routine / urgent / emergent). Emergent denials (insulin, chemo, oxygen) trigger crisis-response resources in parallel with the appeal.

The agent didn't get smaller. It got smarter. The full original build is intact; we added a clinical nervous system on top.

---

## 1. TL;DR for a Fresh Agent

- **What it is:** A multi-agent AI system that watches for insurance denials, **triages them clinically and legally**, pulls both medical guidelines AND legal precedent, drafts appeals citing both, files them, AND — critically — routes emergent denials to crisis-response pathways (emergency medication fills, alternative providers, patient assistance programs) while the appeal runs.
- **Why it matters:** 73M US denials/year, <1% appealed, ~75% of appeals won. But more importantly: diagnostic delay, opioid escalation, missed chemo cycles, and insulin rationing are clinical consequences with documented mortality — this is public health.
- **Why it's unambiguously healthcare:** The agent uses ICD-10/CPT reasoning, cites ACR/AAN/NCCN guidelines, models harm of delay, and triggers emergency clinical pathways for time-sensitive denials. Crisis routing for insulin is telehealth-adjacent emergency response, not paperwork.
- **Why it still wins sponsor tracks:** Full original agent swarm intact. OpenClaw, Dedalus, K2 Think V2, Knot, Orchids, Lob — nothing cut. One extra axis added.
- **Tagline:** Every patient deserves a lawyer AND a doctor in their corner.

**If you read nothing else, read sections 3, 5, 10, and 11.**

---

## 2. The Problem (clinical reframe)

### 2.1 Lead with health outcomes, not financial ones

Every number you cite in the pitch should be a health outcome, not a bankruptcy statistic.

- 1 in 3 cancer patients skip prescribed treatment after a denial.
- Insulin rationing kills — ~25% of US insulin-dependent diabetics report rationing due to cost or access.
- Prior auth delays extend opioid exposure in chronic pain patients by a median of 6–14 weeks per denial cycle.
- Diagnostic delay from denied imaging is associated with later-stage cancer diagnoses.
- Missed chemotherapy cycles have dose-response mortality impact.
- Medicare Advantage denials for post-acute care are reversed in ~75% of appeals — meaning 3 in 4 elderly patients who fight get the care their doctor ordered.

These are clinical consequences. The appeal is the mechanism; **getting the patient treated is the goal.**

### 2.2 Why this is a 2026 public health problem

- Insurers use AI to deny at scale (EviCore/Evernorth reported by ProPublica, Oct 2024).
- Citizens fight back with fax machines and hold music.
- ~75% of denials that ARE appealed get overturned — but <1% of denied patients appeal. The gap IS the public health problem.
- Consumer-facing AI agents became usable in Jan 2026 (OpenClaw → 68K GitHub stars in weeks). The tech for real action agents is finally here.

### 2.3 Why this is unambiguously healthcare, not legaltech

A legaltech tool optimizes for appeal win rate. **Overturn optimizes for Care Continuity Score** — a composite metric of time-to-treatment, continuous medication access, and clinical harm avoidance. An appeal is only one of several pathways to that outcome. Alternative providers, emergency medication fills, patient assistance programs, and clinical trial enrollment are others. The agent picks the right mix per case.

---

## 3. The Solution — Overturn Continuity-of-Care Agent

### 3.1 What it does (clinical frame)

You link Gmail + USPS Informed Delivery + one credit card (via Knot). From that point on, Overturn is watching. When a denial arrives, the agent swarm:

1. **Triages clinically and legally** — what was denied, what's the ICD-10/CPT context, how urgent is the harm of delay, which legal framework applies?
2. **Retrieves from both worlds** — pulls top-3 clinical guidelines (ACR, AAN, NCCN) AND top-3 legal precedents (state IMR decisions) in parallel.
3. **Acts proportionally to urgency:**
   - **Routine** → files the appeal with dual citations.
   - **Urgent** → appeal + alternative provider list + patient assistance program match.
   - **Emergent** → appeal in parallel with crisis-response routing: state emergency 30-day insulin fill law, 988, oxygen emergency rental, chemo continuity programs.
4. **Drafts appeals that cite both clinical and legal authority** — the appeal argues medical necessity using guidelines AND policy/precedent. Stronger than either alone.
5. **Files and tracks** — certified mail via Lob, fax via Phaxio, portal submission via OpenClaw.
6. **Auto-escalates** if ignored — external review, state commissioner, state AG.

### 3.2 The "ah-ha" moment (clinical version)

**Before:**
> *"Dear Member, your MRI request has been denied. Reason: not medically necessary."*

**Five minutes after Overturn sees it, your phone:**
> *"Anthem denied Maria's lumbar MRI citing 'not medically necessary.' Clinical urgency: urgent. Estimated harm: 6–14 week diagnostic delay; patient remains on tramadol — opioid exposure extends with each week. ACR Appropriateness Criteria rate lumbar MRI 8/9 for chronic back pain with neurologic findings. I found 11 prior CA IMR overturns of identical Anthem denials. Drafted 4-page appeal citing both. ERISA deadline: May 19. I'll certified-mail it Tuesday unless you reply STOP."*

**For an emergent case (insulin refill denied this morning):**
> *"Anthem rejected insulin refill for Jamal this morning. Urgency: emergent. NJ emergency 30-day fill law activated — instructions texted to Jamal's phone, pharmacy confirmed. Appeal filed in parallel. Response time: 4 minutes."*

That's not a letter-drafter. That's a clinical advocate that happens to be software.

### 3.3 Scope of adverse actions handled

**MVP (hackathon — locked):**
- Private insurance claim denials (ERISA plans)
- Prior authorization rejections
- Emergent medication denials (insulin, chemo, oxygen) with crisis routing

**Post-hackathon:**
- Surprise/balance bills (No Surprises Act)
- Medicare Advantage denials for post-acute care
- Medicaid denials and redeterminations
- Prescription PA denials at scale
- Hospital billing errors (duplicate, upcoding, phantom)
- Debt collector disputes (FDCPA)
- Clinical trial matching when drugs are denied

---

## 4. Why It's Genuinely Rare

Every existing tool stops at ONE piece of the pipeline AND operates from a single knowledge base (legal text only). Overturn owns the whole pipeline AND reasons across clinical + legal.

| Competitor | What they do | What they miss |
| --- | --- | --- |
| **Counterforce Health** | Free appeal letter drafting | Reactive, no monitoring, no filing, no clinical reasoning, no urgency triage |
| **Claimable** | Appeal letters for rheumatology + GLP-1s | Narrow disease scope, $40/appeal, no clinical guideline grounding |
| **Fight Health Insurance** | Generates appeal letters | Letter-only, no clinical context |
| **MedBill AI** | Bill explanation + negotiation | Billing only, not denials, not clinical |
| **VeriCare** | Scans itemized bills for overcharges | Billing only, no clinical reasoning |
| **DecodeMyForm AI** | Explains EOBs in plain English | Explanation only, no action, no clinical side |
| **Claude/ChatGPT ad-hoc use** | Individual users manually ask LLM | No workflow, no clinical grounding, no filing, no urgency handling |

**The differentiators, now with the clinical axis:**

1. **Clinical guideline grounding** — we retrieve from ACR/AAN/NCCN alongside legal precedent. Nobody else does this.
2. **Harm-of-delay modeling** — appeals argue clinical consequence, not just policy violation.
3. **Urgency triage** — the agent distinguishes routine from emergent and routes differently.
4. **Crisis-response routing** — insulin denial → emergency fill law activated in parallel with appeal. This is clinical emergency response, not paperwork.
5. **Proactive monitoring** — we watch for denials; competitors require uploads.
6. **Full pipeline** — classify → research → draft → file → track → escalate.
7. **Multi-framework legal reasoning** — ERISA vs state law vs NSA vs FDCPA.
8. **True agent swarm** — specialized containerized agents, not one LLM pretending.

---

## 5. Architecture (v2)

### 5.1 Agent swarm — 5 core agents + Escalator

```
┌────────────┐     ┌──────────────────┐     ┌──────────────────────┐
│  WATCHER   │────>│  TRIAGE AGENT    │────>│  DUAL RESEARCHER     │
│            │     │                  │     │                      │
│ Gmail      │     │ K2 Think V2      │     │ Clinical retrieval:  │
│ USPS OCR   │     │                  │     │   ACR Appropriate-   │
│ Knot feed  │     │ OUTPUTS:         │     │   ness, AAN, NCCN,   │
│            │     │ - ICD-10/CPT     │     │   USPSTF, PubMed     │
│            │     │ - urgency tier   │     │                      │
│            │     │ - harm estimate  │     │ Legal retrieval:     │
│            │     │ - legal framework│     │   CA IMR, NY DFS,    │
│            │     │                  │     │   TX TDI precedents  │
└────────────┘     └──────────────────┘     └──────────────────────┘
                              │                         │
                 ┌────────────┴────────────┐            │
                 v                         v            v
        ┌─────────────────┐       ┌──────────────────────────┐
        │ CARE PATHWAY    │       │    APPEAL DRAFTER        │
        │                 │       │                          │
        │ switch(urgency):│       │ K2 Think V2              │
        │  routine → ∅   │       │                          │
        │  urgent → alt   │       │ Cites BOTH:              │
        │   providers +   │       │  • Clinical authority    │
        │   PAP match     │       │    (ACR guideline)       │
        │  emergent →     │       │  • Legal authority       │
        │   crisis rsrcs  │       │    (IMR precedent)       │
        │   + 988/insulin │       │  • Harm-of-delay model   │
        │   law/oxygen    │       │                          │
        └─────────────────┘       └──────────────────────────┘
                 │                         │
                 └────────────┬────────────┘
                              v
                   ┌───────────────────┐
                   │    SUBMITTER      │
                   │                   │
                   │ Lob (cert mail)   │
                   │ Phaxio (fax)      │
                   │ OpenClaw (portal) │
                   └───────────────────┘
                              │
                              v
                   ┌───────────────────┐
                   │    ESCALATOR      │
                   │                   │
                   │ External review   │
                   │ State commissioner│
                   │ State AG          │
                   └───────────────────┘
```

### 5.2 Agent responsibilities (v2)

**Watcher.** Unchanged from v1. Polls Gmail for insurer/provider domains. Ingests Informed Delivery images via OCR. Watches Knot transaction feed. Emits structured "adverse action candidate" events.

**Triage Agent (replaces Classifier).** Same infrastructure as v1 Classifier, but the prompt produces richer structured output:
- Denial category (claim denial / PA rejection / billing error / collection)
- ICD-10 codes inferred from the denial + any attached clinical context
- CPT/HCPCS codes for the denied service
- **Clinical urgency tier**: `routine` / `urgent` / `emergent`
- **Harm-of-delay estimate**: plain-language statement of clinical consequence (e.g., "6–14 week diagnostic delay; opioid exposure extends")
- Legal framework: ERISA / state law / NSA / FDCPA
- Statutory deadline

One LLM call, more structured output. Worth its own agent boundary because downstream agents branch on urgency.

**Dual Researcher (replaces Researcher).** Same pgvector infrastructure, two collections:
- `clinical_guidelines` — ACR Appropriateness Criteria, AAN guidelines, NCCN (where public), USPSTF recommendations. Pre-load ~30 documents covering common denial targets (imaging, specialty drugs, rehab, mental health).
- `legal_precedents` — California DMHC IMR decisions, NY DFS external appeals, TX TDI IRO decisions. Pre-load ~100 overturned appeals.

Runs similarity search over BOTH and returns top-3 from each. Also fetches the insurer's public Medical Policy Bulletin for the denied procedure.

**Care Pathway Agent (new).** Router based on urgency tier. Small agent, big narrative impact:
- **Routine** → no-op, appeal proceeds normally.
- **Urgent** → NPI Registry lookup for 5 in-network alternative providers, patient assistance program match for drug denials (via NeedyMeds or RxAssist APIs).
- **Emergent** → crisis pathway:
  - Insulin → state emergency 30-day fill law lookup + pharmacy instructions SMS to patient
  - Chemo → manufacturer continuity-of-care program lookup + social worker referral
  - Oxygen → emergency equipment rental contacts
  - Mental health crisis → 988 information surfaced
  - Generic "life-threatening" → local ED wayfinding + patient advocate contact

Implementation: switch statement + canned content libraries + 3–4 API calls. Can be tiny but visually crucial.

**Appeal Drafter.** Same infrastructure as v1. New prompt structure requires the output appeal to have **three labeled sections**:
1. **Clinical Necessity** — cites the ACR/AAN/NCCN guideline, states the harm-of-delay estimate.
2. **Legal Authority** — cites the state IMR precedent, invokes the legal framework.
3. **Policy Application** — cross-references the insurer's own Medical Policy Bulletin.

Formatted as PDF via LaTeX or ReportLab.

**Submitter.** Unchanged from v1. Lob → Phaxio → OpenClaw fallback chain.

**Escalator.** Unchanged from v1. Timer-driven escalation to external review → commissioner → AG.

### 5.3 State store additions

```
users (id, email_creds, usps_creds, knot_user_id, policy_doc_url, phone, state, ...)
cases (id, user_id, type, status, adverse_action_doc,
       classification_json,           -- now includes urgency, icd10, cpt, harm
       precedents_json,               -- now { clinical: [...], legal: [...] }
       pathway_actions_json,          -- new: what Care Pathway did
       drafted_appeal_url, submitted_at, deadline,
       escalation_tier, resolved_at,
       care_continuity_score,         -- new: composite metric
       time_to_treatment_days_saved)  -- new: projected clinical impact
events (id, case_id, agent_name, event_type, payload_json, created_at)
```

### 5.4 LLM inference

- **K2 Think V2 (MBZUAI)** — Triage Agent, Appeal Drafter. Multi-step reasoning over dual sources is genuinely the task. Get API key via MBZUAI WhatsApp group (pre-hackathon).
- **Claude Sonnet 4.6** — backup for any agent.
- **Embeddings** — OpenAI `text-embedding-3-large` for both clinical and legal collections.
- **OCR** — Tesseract in container, GPT-4o-mini vision fallback.

---

## 6. Tech Stack

| Layer | Choice | Notes |
| --- | --- | --- |
| Agent orchestration | **Dedalus Containers** | Two prize tracks |
| Primary reasoning | **K2 Think V2 (MBZUAI)** | Multi-step dual-source reasoning |
| Browser automation | **OpenClaw** | Eragon track — insurer portal submissions |
| Purchase data | **Knot API** (TransactionLink, SubManager) | Cross-ref charges against EOBs |
| Frontend | **Orchids** | Dashboard + Care Continuity Score |
| Certified mail | **Lob.com** | Real mail from the demo stage |
| Fax | **Phaxio** | Fallback |
| Email | Gmail API (OAuth) | Denial ingestion |
| Physical mail | USPS Informed Delivery API | OCR scanned envelopes |
| SMS | Twilio | Crisis-pathway patient notifications (demo) |
| DB | Postgres (Neon/Supabase) | Shared state |
| Vector DB | pgvector | Two collections |
| Queue | Redis + RQ | Event bus |
| NPI lookup | NPI Registry API (free) | Alternative provider finder |
| Patient assistance | NeedyMeds / RxAssist scrape | PAP matching |
| Code quality | **SonarQube Cloud** | Sign up pre-event |
| Credits | **Enter Pro** (5000 credits) | Princeton invite link |

### 6.1 Repo structure (v2)

```
overturn/
├── agents/
│   ├── watcher/
│   ├── triage/             # (was classifier/)
│   ├── researcher/         # now dual-source
│   ├── care_pathway/       # NEW
│   ├── drafter/
│   ├── submitter/
│   └── escalator/
├── shared/
│   ├── schema.sql
│   ├── events.py
│   └── prompts/
│       ├── triage_v2.md    # urgency + harm output
│       ├── drafter_v2.md   # dual-citation structure
│       └── pathway.md
├── frontend/               # Orchids
├── seed/
│   ├── legal_precedents/   # ~100 IMR decisions
│   └── clinical_guidelines/ # ~30 ACR/AAN/NCCN docs
├── crisis_resources/
│   ├── insulin_state_laws.json
│   ├── chemo_continuity_programs.json
│   └── oxygen_emergency_contacts.json
├── scripts/
│   ├── seed_legal.py
│   ├── seed_clinical.py
│   └── demo_reset.py
├── docker/
├── sonar-project.properties
└── README.md
```

---

## 7. Data Sources (pre-load BEFORE the event)

### 7.1 Legal precedent DB (unchanged from v1)

Scrape ~100 successful appeals:
- California DMHC Independent Medical Review (IMR) database
- New York DFS external appeal database
- Texas TDI IRO decisions
- Maryland IRO decisions
- Medicare Appeals Council decisions (hhs.gov)
- Insurer Medical Policy Bulletins (UHC, Anthem, Aetna, BCBS, Cigna)

Embed with `text-embedding-3-large`, load into pgvector collection `legal_precedents`.

### 7.2 Clinical guideline DB (NEW — critical)

Pre-load ~30 documents spanning the most-denied categories:

**Imaging (ACR Appropriateness Criteria — public PDFs on acr.org):**
- Low back pain (lumbar MRI)
- Headache (brain MRI/CT)
- Chronic knee pain (MRI knee)
- Suspected DVT (ultrasound)
- Acute chest pain (CTA)

**Neurology (AAN guidelines — public):**
- Chronic migraine (CGRP antagonists)
- Multiple sclerosis (disease-modifying therapies)
- Epilepsy (imaging + drug treatment)

**Oncology (NCCN — public summaries; use patient-facing versions where full is gated):**
- Breast cancer treatment pathways
- Colorectal cancer
- Melanoma immunotherapy

**Mental health (APA guidelines — public):**
- Treatment-resistant depression (esketamine, TMS)
- PTSD treatment

**Endocrinology (ADA Standards of Care — public):**
- Insulin access
- Continuous glucose monitors
- GLP-1 agonists for diabetes

**Preventive (USPSTF — public):**
- Colonoscopy timing
- Lung cancer screening

Split each PDF into chunks (~500 tokens), embed, load into pgvector collection `clinical_guidelines`.

### 7.3 Demo denial letters (pre-write two)

**Case 1 — Urgent:** Anthem denial of lumbar MRI for 67-year-old Maria with chronic back pain and suspected herniated disc. Currently on tramadol. Doctor attached a prior auth form noting neurologic findings. Denial reason: "not medically necessary."

**Case 2 — Emergent:** Anthem rejection of insulin refill for Jamal, dated this morning. T1 diabetic since age 11. Denial reason: "requires new prior authorization for formulary change."

Both letters should look authentic — letterhead, reference numbers, real-sounding denial language. These are what you drag into the demo.

### 7.4 Crisis resources (pre-populate JSON)

- Every US state's emergency 30-day insulin fill law (most states have one post-2019)
- Chemo manufacturer continuity-of-care programs (Pfizer, Merck, Genentech all have public-facing programs)
- Oxygen equipment emergency rental hotlines
- 988 / crisis text line info

These are static content files loaded once. Not real-time API calls during the demo.

---

## 8. Prize Track Alignment (v2)

| # | Track | Fit | Notes |
| --- | --- | --- | --- |
| 1 | **Best Healthcare Hack** (primary) | 🎯 Unambiguous now | Clinical guideline retrieval + urgency triage + crisis routing — this is patient care |
| 2 | **Best Overall Hack** | Auto | Novel, working, emotional |
| 3 | **Best Rookie Hack** | If team qualifies | Opt in |
| 4 | **Build What Actually Runs Monday (Eragon)** | Strong | Multi-source, real action, OpenClaw |
| 5 | **Best Agent Swarm on Dedalus** | Strong | 6 containerized agents |
| 6 | **Best Use of Dedalus Containers** | Strong | Same stack |
| 7 | **Best Use of K2 Think V2 (MBZUAI)** | Strong | Dual-source reasoning is non-trivial |
| 8 | **Best Use of Knot API** | Moderate | Cross-ref charges vs EOBs; softer emphasis in the healthcare frame but still valid |
| 9 | **Best AI-Powered App (Orchids)** | Strong | Dashboard with Care Continuity Score |
| 10 | **AI & Tech for Clinical Trials (Regeneron)** | Add-on | When a drug is denied, also match to ClinicalTrials.gov trials |
| 11 | **Telora Startup Track** | Strong | Real startup — employer benefit play vs Wellthy/Homethrive |
| 12 | **Enter Pro credits** | Pre-event | Infra credits |

**Skip:**
- Beautifully Engineered Nonsense (Sonar) — we're not useless. Still run SonarQube Cloud for code quality bragging rights.
- Photon iMessage — not worth the scope.
- Hardware, Games — N/A.

**Realistic ceiling:** 3–5 prizes if execution is tight.

---

## 9. 36-Hour Build Plan (v2)

### 9.1 Pre-event checklist

- [ ] Join MBZUAI WhatsApp group → K2 Think V2 API key
- [ ] Sign up Enter Pro via Princeton invite (5000 credits)
- [ ] Sign up SonarQube Cloud
- [ ] Sign up Lob + Phaxio sandboxes
- [ ] Sign up Knot developer account
- [ ] Sign up Dedalus, Orchids
- [ ] **Pre-seed legal precedent DB** (~100 IMR decisions, takes hours)
- [ ] **Pre-seed clinical guideline DB** (~30 ACR/AAN/NCCN docs — NEW, critical)
- [ ] Write the two demo denial letters (lumbar MRI + insulin)
- [ ] Populate crisis_resources/ JSON files
- [ ] Have 3 sample insurance policies ready

### 9.2 Hour-by-hour

**Hours 0–2: Team + scope lock.**
Roles: agent lead, frontend/Orchids, integrations (Knot/Lob/OpenClaw), pitch/demo. Hard scope: two demo cases (urgent + emergent). Everything else is slides.

**Hours 2–6: Plumbing.**
Postgres + Redis standing. Six Dedalus containers placeholders. Gmail OAuth end-to-end. **Load both vector DBs** (legal + clinical).

**Hours 6–14: Watcher + Triage Agent.**
Watcher: Gmail filter for insurer domains, extract text + PDFs.
Triage: K2 Think V2 prompt producing the full structured output — ICD-10, CPT, urgency tier, harm estimate, legal framework. **Test on both demo letters.** The urgency tier must correctly classify Case 1 as urgent and Case 2 as emergent.

**Hours 14–20: Dual Researcher + Care Pathway.**
Researcher: similarity search over both collections, returns top-3 from each.
Care Pathway: switch statement on urgency. For emergent, wire up Twilio for the SMS demo. For urgent, wire up NPI Registry lookup.

**Hours 20–26: Appeal Drafter + Submitter.**
Drafter: prompt that produces the three-section appeal with dual citations. Output: formatted PDF.
Submitter: Lob sandbox for certified mail. OpenClaw optional — drop if tight.

**Hours 26–32: Frontend + Knot + polish.**
Orchids dashboard. Crucially: **Care Continuity Score** prominently displayed, emergent cases in red at the top. Knot integration — one flagged transaction for the Knot track prize.

**Hours 32–34: Demo recording + writeup.**
Record backup video. Draft Devpost using section 12 template. Rehearse both demo flows.

**Hours 34–36: Submission buffer.**
Submit. Rehearse. Submit again because you'll want to edit. Sleep if possible.

### 9.3 Cut order if behind

Drop in this order, never any earlier:
1. Escalator (mention verbally)
2. OpenClaw portal submission (demo Lob only)
3. Knot integration (lose the track but keep the core)
4. Real Gmail OAuth (use mocked inbox for demo)
5. Fancy PDF formatting (plain text is fine)

**Never cut:** Triage + Dual Researcher + Drafter + one Submitter path + Care Pathway (at least the emergent branch). **Especially do not cut the emergent insulin demo case** — that's the moment that earns the healthcare track.

---

## 10. The Demo Script (90 seconds, v2)

**Setup:** Laptop mirrored. Orchids dashboard empty. Gmail-lookalike with two unread messages:
- "Your Lumbar MRI Prior Authorization Has Been Denied" (Case 1 — Maria)
- "Insulin Refill Rejection Notice" (Case 2 — Jamal)

**Script:**

> **[0:00]** "Meet Maria. She's 67. Chronic back pain. Her MRI was denied last week. Her doctor suspects a herniated disc. Every week of delay extends her opioid prescription."

> **[0:15]** *[drag Maria's denial into Overturn]* Triage Agent output appears: "Medical necessity denial. Urgency: **URGENT**. Estimated harm: 6–14 week diagnostic delay. Patient remains on tramadol — opioid exposure extends with each week. Legal framework: ERISA §503."

> **[0:32]** *[Dual Researcher panel — TWO cards side by side]*
> Left: *"ACR Appropriateness Criteria rates MRI lumbar 8/9 for chronic back pain with neurologic findings."*
> Right: *"11 prior CA IMR overturns of identical Anthem denials. Top precedent: IMR #2024-1847 — overturned."*

> **[0:48]** *[Drafter output]* Appeal PDF slides in, three labeled sections highlighted — Clinical Necessity, Legal Authority, Policy Application.

> **[1:00]** *[approve]* "One tap. Lob certified mail. Tracking number returned in 2 seconds." *[real Lob sandbox confirmation]*

> **[1:10]** "But here's why we're a healthcare project, not a legal one."

> **[1:13]** *[click Jamal's denial]* Triage fires: "Urgency: **EMERGENT**."

> **[1:18]** Red crisis card appears at top of dashboard: *"NJ emergency 30-day insulin fill activated. Instructions texted to Jamal's phone. Pharmacy confirmed. Appeal filed in parallel."*

> **[1:26]** *[phone mirrored on screen shows the SMS arrive live — use Twilio sandbox]* Response time: 4 minutes.

> **[1:32]** *[aggregate dashboard]* "We don't optimize for appeal wins. We optimize for Care Continuity. 47 active cases. 3 emergent. 0 patients without medication."

> **[1:40]** "Every patient deserves a lawyer AND a doctor in their corner. Thank you."

### Demo tips

- Pre-stage both Twilio SMS so it feels instant
- Use two different browser windows zoomed to different levels — Maria's pane, Jamal's pane — so you can flip between them on a single screen
- The red emergent card is the single most important visual. Make it pop.
- Practice the Maria→Jamal transition 15 times. That's the healthcare moment.

---

## 11. The Pitch

### 11.1 60-second (judging table walkthrough)

> Every year, 73 million Americans have a health insurance claim denied. Fewer than 1% appeal — because the process is a maze of ERISA deadlines, policy bulletins, and certified mail. Of those who DO appeal, three-quarters win. But the real cost isn't the paperwork. It's delayed chemo. Rationed insulin. Extended opioid exposure. Cancer caught a stage later.
>
> Insurers use AI to deny you at scale. You've been fighting back alone.
>
> Overturn is an autonomous agent that watches for denials and reasons about both the medicine and the law. For Maria's denied MRI, it cites ACR Appropriateness Criteria alongside a California IMR precedent, models the harm of diagnostic delay, drafts a three-section appeal, and files it certified mail — in five minutes.
>
> For emergent denials — insulin, chemo, oxygen — it activates crisis pathways in parallel with the appeal. State emergency 30-day fill laws, manufacturer continuity programs, patient assistance programs. It's not a letter-drafter. It's a clinical advocate that happens to be software.
>
> We use K2 Think V2 for the clinical and legal reasoning, Dedalus for a six-agent swarm, OpenClaw for portal automation, Orchids for the dashboard. The metric we optimize is Care Continuity, not appeal wins.
>
> Tagline: Every patient deserves a lawyer AND a doctor in their corner.

### 11.2 2-minute pitch (final round)

> *Open with a specific patient story.* "Last October, a Reddit user posted an itemized bill for $195,000 after their kid's hospital stay. They ran it through Claude. Claude found phantom charges, duplicate codes, billing errors. The bill dropped to $33,000. That thread went viral. Thousands of replies — people who'd been denied care, rationed insulin, gone without chemo because their insurer said no.
>
> The existing AI tools — Counterforce, Fight Health Insurance, Claimable — all stop at 'here's a letter.' They're reactive. You have to know you've been wronged, upload the denial, and then fight alone. And none of them read medical literature. They argue policy. They don't argue medicine.
>
> Overturn is the full pipeline AND the full reasoning. We watch for denials. We triage them clinically — urgency tier, harm estimate, ICD-10 context. We retrieve from two worlds in parallel: ACR Appropriateness Criteria on one side, state IMR precedent on the other. We draft appeals that cite both. We file them. And when a denial is emergent — insulin rationed, chemo paused — we trigger crisis pathways that get the patient treated THIS WEEK while the appeal runs.
>
> *[run the demo]*
>
> *[after demo]* Every insurance denial is a medical decision. The person receiving it has to be a lawyer, a doctor, and a project manager to fight back. Most can't. That's why less than 1% appeal. We're closing that gap — not with better paperwork, with an agent that actually understands the medicine.
>
> Thank you."

### 11.3 Predicted judge Q&A

**Q: "How is this different from Counterforce Health?"**
A: Counterforce drafts letters from uploaded denials. We monitor actively, triage clinically with urgency tiering, retrieve from medical literature alongside legal precedent, and route emergent cases to crisis pathways — emergency insulin fills, PAP programs, clinical trial matching. Counterforce is one agent; we're six with dual-domain reasoning.

**Q: "Is the clinical reasoning safe? Are you practicing medicine?"**
A: No. We retrieve and cite published guidelines; we don't generate clinical recommendations. Every output is a citation of the ACR/AAN/NCCN document or a harm model drawn from peer-reviewed literature. A physician's order already exists — we're arguing the insurer should honor it.

**Q: "HIPAA?"**
A: Consumer-facing advocate model — the patient shares their own records with their own agent. Analogous to hiring a private patient advocate. For production: BAA, SOC 2, end-to-end encryption. For the hackathon: synthetic data only.

**Q: "What's the Care Continuity Score?"**
A: Composite of urgency tier, days since denial, appeal status, and whether any alternative pathway (PAP, alternative provider, emergency fill) has landed. It's optimizing the thing that actually matters — the patient getting treated — not the thing that's easy to measure (appeal win rate).

**Q: "Why 2026?"**
A: Two reasons. OpenClaw and agent frameworks became consumer-usable in January. And insurer AI-driven denials are increasing — ProPublica's EviCore reporting, the Change Healthcare breach exposing denial patterns, state AGs suing for algorithmic denial. The asymmetry peaked this year. The counter-tool has to exist.

**Q: "Business model?"**
A: Three-sided. Direct-to-consumer freemium (free appeals, premium for physical mail + escalation). B2B2C through employers as a benefit (Wellthy charges ~$50/employee/month for human care navigation — we're AI-native at a fraction). Value-based contracts with insurers who WANT their members to get appropriate care — counterintuitive but real; insurers often lose downstream costs when denials delay care.

**Q: "What stops insurers from blocking you?"**
A: Legal frameworks — ERISA, NSA, state insurance law — aren't gameable without regulator pushback. Our submissions go through certified mail, not login-required portals (portals are fallback, not primary). Every successful appeal adds a new precedent to our DB, making the next one easier.

**Q: "False positives?"**
A: Human-in-the-loop. Every drafted appeal requires one-tap user approval. Low-confidence triage surfaces for user review before drafting begins. Crisis-pathway notifications are also confirmation-gated.

---

## 12. Devpost Submission Template

**Project name:** Overturn

**Tagline:** Every patient deserves a lawyer and a doctor in their corner.

**Inspiration:**
> 73 million Americans had an insurance claim denied last year. Fewer than 1% appealed. Of those who fought, 75% won. But behind those statistics: delayed chemo, rationed insulin, extended opioid prescriptions, cancer caught a stage later. We built Overturn because every denial is a medical decision, and patients shouldn't have to be lawyers and doctors at once to push back.

**What it does:**
Overturn is an autonomous agent that watches for insurance denials, triages them clinically and legally, retrieves from both medical guidelines (ACR, AAN, NCCN) and legal precedent (state IMR decisions), drafts appeals citing both, and files them. For emergent denials — insulin, chemo, oxygen — it activates crisis pathways (state emergency fill laws, patient assistance programs, alternative providers) in parallel. It optimizes for Care Continuity, not appeal wins.

**How we built it:**
Six specialized agents on Dedalus Containers orchestrated via Redis + Postgres. The Triage Agent and Appeal Drafter run on K2 Think V2 for multi-step clinical + legal reasoning. The Dual Researcher runs similarity search over two pgvector collections — one of ~100 publicly-available state IMR decisions, one of ~30 ACR/AAN/NCCN clinical guidelines. The Care Pathway agent routes emergent cases to crisis resources. The Submitter uses OpenClaw for portal automation and Lob for certified mail. The frontend is built in Orchids with a Care Continuity Score dashboard. Knot's TransactionLink cross-references card charges against EOBs.

**Challenges:**
- Balancing clinical and legal reasoning in a single appeal — solved with a three-section appeal template (Clinical Necessity / Legal Authority / Policy Application).
- Getting the urgency tier classification right — tuned K2 Think V2 on a small labeled set of emergent denials.
- OpenClaw portal submissions vs insurer anti-bot measures — production would use electronic submission endpoints where insurers provide them; demo falls back to certified mail.

**Accomplishments:**
- End-to-end demo in 90 seconds across two cases — urgent and emergent.
- Files real certified mail on stage (Lob sandbox).
- Six-agent swarm, all live.
- Dual-source reasoning (ACR + IMR) in a single appeal.

**What we learned:**
- Medical and legal reasoning are complementary — appeals citing both authorities are substantively stronger.
- Most appeal tools fail because they treat the denial as a paperwork problem; it's actually a clinical continuity problem.
- Emergent denials (insulin, chemo) are a different category of emergency response and deserve dedicated routing.

**What's next:**
- Medicare Advantage denials (different framework, massive addressable population)
- Medicaid denials and redetermination cases
- Clinical trial matching when drugs are denied (already structured; wire into ClinicalTrials.gov)
- Partnership with employers as a benefit replacing human care navigators

**Built with:** K2 Think V2, OpenClaw, Dedalus Containers, Knot API, Orchids, Lob, Phaxio, Twilio, Postgres, pgvector, Redis, Gmail API, USPS Informed Delivery, NPI Registry, SonarQube Cloud, Enter Pro.

---

## 13. Judging Criteria Alignment

### 13.1 Creativity
Nobody has combined medical guideline retrieval with legal precedent retrieval in an appeals agent. Urgency triage + crisis routing is genuinely novel. The reframe from "win the appeal" to "maintain care continuity" is the real ah-ha.

### 13.2 Utility
Demoable end-to-end in 90 seconds. Every judge has been denied something or knows someone who has. The emergent-insulin case lands harder than any productivity demo in the room.

### 13.3 Charity
This is the Princeton motto literally in product form. Low-income patients are disproportionately denied care AND least able to afford advocates. Overturn democratizes what wealthy patients already have (private advocates, patient navigators) at effectively zero marginal cost. The emergent pathway saves lives, not time.

### 13.4 Avidity
Personal hook: every team member has a grandparent, parent, or self who has been denied care. Tell that specific story in the pitch. The dual clinical+legal design is genuinely exciting engineering — honest passion reads as passion.

---

## 14. Naming

**Overturn.** Sticking with it. The "Continuity-of-Care Agent" tagline adds the clinical anchor without forcing a name change.

---

## 15. Risks and Mitigations (v2)

| Risk | Mitigation |
| --- | --- |
| Clinical guideline DB feels thin | Pre-load 30+ docs spanning ACR/AAN/NCCN/USPSTF/ADA. Quality over breadth. |
| Judges worry about "practicing medicine" | Clear framing: we retrieve and cite, we don't generate. Physician's order already exists; we're enforcing it. |
| Emergent-insulin demo feels gimmicky | Back it with the statistic (~25% of T1 diabetics ration). Show the real state law lookup. Twilio SMS actually fires. |
| Urgency classifier misfires in demo | Pre-test on both demo letters. Hardcode a fallback path if K2 is flaky. |
| Clinical guideline licensing | Use only publicly available documents — ACR Appropriateness Criteria (free), USPSTF (free), AAN summaries (free), ADA Standards (free summaries), NCCN patient-facing guidelines (free). Skip paywalled full NCCN. |
| Two demo cases = 2x risk of demo failure | Record both as backup video. Practice both transitions 15+ times. |

---

## 16. Final Notes for the Next Agent

- **Don't touch the dual-source retrieval.** That's the single load-bearing clinical innovation. Both collections must be live in the demo.
- **Don't cut the emergent insulin case.** That's the moment that earns the healthcare track. If you cut everything else in a panic, keep that.
- **Pre-load BOTH vector DBs before the event.** Demo moments depend on real citations.
- **The Care Continuity Score is a narrative tool.** It doesn't need to be mathematically rigorous. It just needs to be visible and consistent.
- **Tell a patient story in the pitch.** Open with Maria or Jamal, not a statistic.
- **Rehearse the emergent transition.** The Maria→Jamal flip is the 50/50 moment. Practice it.

Every patient deserves a lawyer AND a doctor in their corner. Build it.
