# Cempai.ai — Developer Handbook & Engineering Standards

Local implementation references are anchored to main at
e5b265fb9b4f8629c6b93dd1138d23fb5f8300e2. See
[Studio Lite Flow](06-STUDIO-LITE-FREE-TRIAL-FLOW.md) and
[Presets Architecture](09-STUDIO-LITE-PRESETS-ARCHITECTURE.MD) for approved
targets and current gaps. Read the [Developer Instructions](../AGENTS.md)
before working on the project.

## 1. Local development setup

- The client uses React, TypeScript, Vite and Tailwind. The server entry point
  is server/server.js and uses CommonJS. Node v26.13.0 was used for accepted
  local client verification. Establish a supported runtime range from the
  project toolchain before publishing one.
- Client configuration references are VITE_API_URL and VITE_GOOGLE_CLIENT_ID.
  The backend defaults to port 3030. Its database and mutation tests require
  an explicitly authorized, dedicated MongoDB target and appropriate
  transaction support. Client-only fixture checks can run without MongoDB.
- Source names for server configuration include PORT, MONGO_URI,
  AUTH_SESSION_SECRET and GOOGLE_CLIENT_ID. Gemini script and visual services
  use GEMINI_API_KEY, and ElevenLabs audio paths use ELEVENLABS_API_KEY.
  Consult the actual entry point for requirements. Keep server secrets out
  of the browser bundle, logs and fixtures. Any service startup, database
  operation, installation or provider call needs task-specific authority.
  Confirm the applicable FFmpeg/FFprobe binaries for media verification.

## 2. Git workflow and change control

Keep main stable. Use the workspace and branch assigned to the task. The
existing conventions are feat/, fix/ and docs/ branches and descriptive
commit messages such as feat(wizard): align Wizard steps and navigation.
Check the baseline, index, worktree, overlapping work, scope and integration
authority. Separate preparation, staging, commit and publication according
to the task authorization. Preserve other work and accepted evidence.

## 3. Core engineering rules

### Shared capability and reuse

Check authorized shared sources before adding or changing a value,
component, contract, or capability. Compare current consumers and
responsibilities before deciding where the change belongs.

- **Shared UI and Design Tokens.** Check existing components such as
  [InfoPopover](../client/src/components/ui/InfoPopover/InfoPopover.tsx)
  and the semantic theme tokens before adding a component or style value.
  Reuse compatible components through their existing interfaces and
  preserve each Studio's layout and translation needs.
- **Shared configuration and variables.** Check global defaults, shared
  catalogs and policy adapters. Read plan and credit values from
  [shared plan configuration](../server/config/studioLitePlans.json).
  Keep presentation fallbacks aligned with their authoritative sources.
- **Cempai Platform.** Reuse shared identity, access, eligibility, consent
  and commercial rules across consumers. Route proposals to move or
  change authority through CPIS.
- **Cempai Engine.** Reuse compatible generation, media, rendering and
  verification capabilities. Preserve technical admission, cost limits
  and cinematic intent across Studios.
- **Studio-specific responsibilities.** Keep product intent, workflow,
  compatible defaults and presentation at the Studio level. Apply shared
  policy through its existing interfaces.
- **Single Contract Principle.** Check the active contract and its
  consumers first. Use the existing validation path and preserve names,
  schemas and established behavior unless a migration is approved.
- **Avoid premature abstraction.** Keep distinct concepts separate.
  Propose shared ownership when current consumers use the same behavior
  and contract. Keep speculative reuse and unrelated refactoring out of
  the current change.

Report affected locations, consumers, proposed ownership and impact to
CPIS through Owner Leon when you find cross-Studio reuse opportunities,
duplicated sources of truth, or misplaced Platform or Engine
responsibilities. If a shared change needs approval, pause the affected
work and continue independent authorized tasks. Record non-blocking
findings in the existing task report.

### Active contract and responsibilities

- The Single Contract Principle means using the active request and validation
  path. StudioLiteWorkspaceWizard.tsx assembles the Workspace request and
  sends it to POST /api/pipeline/generate-video-project. The server derives
  identity and plan from its session and prepares validated settings before
  reservation and production. The alternative authenticated Studio Lite
  /generate-video route has a parameter-only dry-run branch. Client-side
  auth, credit and eligibility checks support UX. The server remains
  authoritative.
- client/src/utils/masterVideoPayload.ts and
  client/src/services/studioLiteService.ts remain in the repository. The
  active Workspace does not call these builders. Inspect callers and
  validate migration compatibility before adopting or removing a helper.
  Preserve existing fields, error keys, contracts and historic identifiers.
- [Vision §3 and §4](10-PRODUCT-AND-ARCHITECTURAL-VISION-2.0.md) establish the
  responsibility split. Platform owns identity, eligibility, rights,
  commercial policy, quotation, confirmation, wallet, payments, retention
  and access. Engine owns effective technical settings, admission,
  provider exposure, execution and output verification. Products own
  intent, UX, product validation and acceptance criteria. These logical
  responsibilities can share the current application structure.
- The approved production sequence includes rights and consent where
  required before sending data, quoting and confirming, reserving commercial
  value, controlling technical exposure, producing and verifying, settling
  or restoring, and delivering with an auditable record. The existing
  generationCredits.js and pipelineService.js cover portions of this
  sequence. Shared quotation and spend-control candidates are offline
  evidence only. CPIS supports governance and continuity independently
  of production runtime.

### Configuration, presentation and translation

- Use server/config/studioLitePlans.json for shared plan and credit
  configuration. client/src/config/plans.ts and server/config/globals.js
  project it for their callers. Shared subtitle records are in
  server/config/studioLiteSubtitles.json. Maintain server defaults and
  adapters in server/config/globals.js and server/config/params/ as
  applicable. Distinguish server-enforced policy from client fallbacks.
- Use [the interface locale registry](../client/src/i18n/locales.ts) for
  public enablement, fallback, selector order and date locales. Keep the
  existing `cempai_lang` preference. Missing, invalid and disabled values
  resolve to English. The public provider updates the document language.
- Use [the English dictionary](../client/src/i18n/en.ts) as the typed
  contract. Public lookup remains English and Spanish. The Italian, German,
  French and Portuguese drafts are accessible through
  [the internal dictionary entry point](../client/src/i18n/internal.ts)
  for offline verification. Each internal dictionary explicitly covers all
  789 keys in the current contract. Keep their values as JSON-compatible
  literals. Verify recursive key and placeholder parity, explicit coverage,
  and documented invariants where a value legitimately matches English.
  Keep the internal entry point out of the public application import graph.
- Keep production language independently typed as English or Spanish.
  Preserve production language and voice in saved drafts and generation
  requests when the interface changes. New Studio Lite drafts retain the
  existing EN/ES initialization from the interface.
- Before enabling another locale, complete native linguistic, legal,
  accessibility and browser review. Review remaining inline EN/ES copy in
  the landing navigation and footer, bilingual API catalog labels, and
  locale-specific date and number formatting.
  The legacy Studio Lite provider still requests its bilingual catalog
  using the public interface locale. The workspace Wizard requests the
  production-language catalog independently.
- Pair component styles with CSS Modules and reuse semantic variables.
  client/src/main.tsx imports index.css and styles/globals.css. Their
  token definitions overlap. Inspect both and ThemeContext.tsx before
  changing the cascade. Use the [Cempai.ai visual identity and design
  system](05-DESIGN-TOKEN.md) as the canonical reference for the approved
  visual direction. Its historical standards are preserved as a record.
  The current stylesheets and ThemeContext define runtime behavior. A
  single stylesheet requires a separately reviewed consolidation.
- Preserve explicit compatible selections first. Explain incompatibility
  and get a new selection when an existing one becomes invalid. Do not
  silently apply a preset, recommendation, profile or kit over an
  authorized choice. Preserve the meaning and approved handling of
  drafts and requests.
- Preserve Cinematic Pattern Library intent across scene technique,
  camera motion, editing, transitions and audio. Keep intentional holds
  and easing distinct from renderer artifacts. See Presets Architecture
  for the approved direction and the experimental evidence boundary.
- Use docs as code. Keep approval source, implementation state, evidence
  and pending work distinct. Update the document that owns the contract.

## 4. Proportional verification

| Change | Relevant verification |
| --- | --- |
| Documentation only | Scope, references, provenance and exact-copy integrity |
| Config or plan adapter | server/test/configIntegrity.test.js |
| Wizard payload, selection, media or subtitles | server/test/wizardContract.test.js with provider stubs, TypeScript and relevant UI checks |
| Wizard presentation | client/tests/wizard.browser.cjs, plus appropriate bilingual responsive fixture checks |
| Sessions or generation credit settlement | server/test/session.test.js and server/test/generationCredits.test.js within authorized isolated harnesses |

The browser test launches a local server and browser. The session suite uses
loopback HTTP. The credit suite uses a dedicated database and performs
teardown. Review harness scope and obtain the required authorization before
running them. Server package npm test is a placeholder. Reuse accepted
M-C015 browser evidence and M-C017 compilation when the pinned source and
question match. Offline checks do not establish provider billing or live
production readiness.
