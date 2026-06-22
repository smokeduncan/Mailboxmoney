# Risk Register

| Risk | Severity | Likelihood | Mitigation |
| --- | --- | --- | --- |
| MLM compliance claims create legal/platform risk. | High | High | Approved claims library, refusal rules, compliance review, audit logs. |
| Hermes takes unsafe autonomous action. | High | Medium | Policy engine, approval queue, revocation, audit logs. |
| SMS/voice outreach violates consent rules. | High | Medium | Consent ledger, approval-required outreach, opt-out handling. |
| Nas.com/Nas.io has no usable official API. | Medium | High | Treat Nas as optional; return `not_connected`; keep app source of truth. |
| Team tree attribution is incorrect. | High | Medium | Default sponsor tests, rep context tests, no Hermes tree modification. |
| RAG produces unsupported claims. | High | Medium | Grounded prompts, approved docs only, compliance filters, rebuttal library. |
| Marketing site takes too long before core funnel value. | Medium | Medium | Build marketing first for visual progress, then immediately QR funnel MVP. |
| Paid ad integrations create scope creep. | Medium | High | Campaign Studio drafts first; direct ad launching post-MVP. |
| App depends too heavily on external integrations. | Medium | Medium | Connector interfaces and internal source of truth. |
| Project status becomes hard to track. | Medium | Low | Maintain [[Project Status]], [[Decision Log]], and [[Open Questions]]. |
| Local database runtime conflicts with system Postgres. | Medium | Low | Use project-local Postgres on `5434`; keep `.env.example` aligned with `db:postgres:start`. |
