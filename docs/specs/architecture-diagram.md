# Rankhackers.io — Architecture Diagrams

> Canonical system design. Update this file when adding major features.
> Product requirements: `requirements.md`

---

## 1. End-to-end user journey

Prospects enter via QR. AI chat qualifies and routes. Fence-sitters get follow-up **and** optional AI voice outreach. Rebuttals ground every objection response (chat + voice). Hermes gates autonomous actions through owner permissions, approvals, consent, and compliance policies. All outcomes roll up to the Master Dashboard.

```mermaid
flowchart TB
  subgraph entry["① Entry"]
    QR["QR code scan"]
    QR --> Hook["The Hook<br/>landing page + live chat"]
  end

  subgraph brain["② AI engine"]
    Hook --> AI["AI agent"]
    KB["RAG / Knowledge Graph"]
    RB["Rebuttal library"]
    KB --> AI
    RB --> AI
    AI --> QRShare["QR on landing + in chat"]
  end

  subgraph outcomes["③ Outcomes"]
    AI --> Buy["Purchase product"]
    AI --> Biz["Business signup<br/><i>under sponsor</i>"]
    AI --> Nurture["Nurture / on the fence"]
  end

  subgraph escalation["④ Escalation"]
    Nurture --> Hermes["Hermes<br/>policy + approval engine"]
    Hermes --> Follow["Smart follow-up<br/>email / SMS"]
    Hermes --> AICall["AI calling"]
    Hermes --> Nas["Nas connector<br/><i>official API only</i>"]
    AICall --> RB
    AICall --> Nas
  end

  subgraph dash["⑤ Master Dashboard"]
    Buy --> Tree["Team tree<br/>sign-ups · volume · sale value"]
    Biz --> Tree
    AICall --> Tree
    Tree --> CallsPanel["AI Calls + Rebuttals + Hermes approvals<br/><i>below tree</i>"]
  end
```

**Default sponsor:** Business sign-ups attribute to **Benjamin Smokovich** unless the prospect arrived via a rep-specific QR code.

---

## 2. AI calling & rebuttal flow

Voice is an escalation path from nurture, not a replacement for chat. The same rebuttal engine powers chat objections and live call responses. Hermes and the Policy Engine must approve voice outreach before calls are scheduled.

```mermaid
sequenceDiagram
  participant P as Prospect
  participant Chat as AI chat
  participant Q as Nurture queue
  participant Voice as AI voice agent
  participant RB as Rebuttal engine
  participant KB as Knowledge base
  participant Hermes as Hermes policy engine
  participant D as Dashboard

  P->>Chat: Scans QR, expresses skepticism
  Chat->>RB: Detect objection (e.g. "scam", "no time")
  RB->>KB: Retrieve approved script
  RB-->>Chat: Grounded rebuttal text
  Chat->>Q: Tag session nurture + schedule follow-up

  alt No conversion after chat / follow-up
    Q->>Hermes: Request AI call
    Hermes-->>Q: allowed or approval_required
    Q->>Voice: Trigger approved outbound AI call
    P->>Voice: Answers phone
    Voice->>RB: Live objection detected
    RB-->>Voice: Spoken rebuttal (TTS)
    Voice->>D: Log call, outcome, rebuttals used, Hermes audit
  end

  D->>D: Tree metrics + Calls panel update
```

---

## 3. Master Dashboard layout

The dashboard is a single page. **Team tree** is the primary view; **AI Calls + Rebuttals**, Hermes approvals, recent Hermes actions, and integration health sit directly underneath.

```mermaid
flowchart TB
  subgraph page["/dashboard"]
    KPI["KPI row<br/>sign-ups · volume MTD · rank-ups"]
    KPI --> Tree["Team tree<br/>hierarchy · per-leg drill-down"]
    Tree --> Divider[" "]
    Divider --> Calls["AI Calls panel<br/>recent calls · status · recordings"]
    Calls --> Rebuttals["Rebuttal library<br/>objection tags · scripts · edit"]
    Rebuttals --> Approvals["Hermes approvals<br/>pending actions · owner decisions"]
    Approvals --> Integrations["Integration health<br/>Nas status · connector errors"]
  end
```

| Panel | What it shows |
|-------|----------------|
| **KPI row** | Org-wide aggregates (matches marketing mockup) |
| **Team tree** | Live hierarchy, volume, sign-ups per rep |
| **AI Calls** | Scheduled / completed calls, duration, outcome, link to session |
| **Rebuttals** | Objection categories, approved scripts, usage stats |
| **Hermes approvals** | Sensitive actions awaiting owner/admin approval |
| **Integration health** | Nas connector status and external sync errors |

---

## 4. Hermes policy and action flow

Hermes is a delegated operator. It can observe, draft, and recommend by default, but every execution request must pass through policy checks.

```mermaid
sequenceDiagram
  participant Owner as Business owner
  participant Hermes as Hermes
  participant Policy as Policy Engine
  participant Approval as Approval Queue
  participant Tool as Action Tool
  participant Audit as Audit Log

  Owner->>Hermes: Enables permissions and limits
  Hermes->>Policy: Submit action request
  Policy-->>Hermes: allowed / approval_required / blocked

  alt allowed
    Hermes->>Tool: Execute action
    Tool-->>Hermes: Result
    Hermes->>Audit: Record action and result
  else approval_required
    Hermes->>Approval: Create pending approval
    Owner->>Approval: Approve or reject
    Approval->>Audit: Record decision
  else blocked
    Hermes->>Audit: Record blocked decision
  end
```

---

## 5. Component map (implementation)

```mermaid
flowchart LR
  subgraph frontend
    LP["Marketing landing"]
    Funnel["/r/slug funnel"]
    DashUI["Dashboard page"]
  end

  subgraph api
    ChatAPI["/api/chat"]
    CallAPI["/api/calls"]
    RebuttalAPI["/api/rebuttals"]
    TreeAPI["/api/dashboard/tree"]
    HermesAPI["/api/hermes/*"]
    NasAPI["/api/integrations/nas/*"]
  end

  subgraph services
    RAG["lib/rag.ts"]
    RebuttalLib["lib/rebuttals.ts"]
    VoiceLib["lib/voice.ts"]
    HermesLib["lib/hermes.ts"]
    PolicyLib["lib/policy.ts"]
    NasConnector["integrations/nas"]
    Twilio["Twilio Voice webhook"]
  end

  Funnel --> ChatAPI
  ChatAPI --> RAG
  ChatAPI --> RebuttalLib
  CallAPI --> VoiceLib
  VoiceLib --> Twilio
  VoiceLib --> RebuttalLib
  DashUI --> TreeAPI
  DashUI --> CallAPI
  DashUI --> RebuttalAPI
  DashUI --> HermesAPI
  DashUI --> NasAPI
  RebuttalAPI --> RebuttalLib
  HermesAPI --> HermesLib
  HermesLib --> PolicyLib
  NasAPI --> NasConnector
  HermesLib --> NasConnector
```
