# Cempai.ai — Developer Instructions

## Authority and scope

Work within the Owner-authorized task. Recover the applicable decision,
repository baseline, workspace, circuit, constraints and acceptance evidence
before editing. Use CIG, Change Control Mode, MEDP and MMRP when the task
requires them. Resolve conflicting authority before acting. Preserve General
HOLD, suspended work, other developers' candidates and historical evidence.
A documentary approval alone grants no runtime, integration or publication
authority. Stop affected work and report provider safety notices through the
approved channel.

Before starting a task, recover the applicable Owner-approved decisions from the current versioned Cempai functional checkpoint or the traceable decision records supplied for that task, especially decisions not yet reconciled into repository documentation.

Record the source and revision. If a required decision is missing or conflicts with repository documentation, stop the affected work and request clarification through Owner Leon.

Do not reconstruct undocumented decisions from memory or treat a checkpoint as authorization to execute.

## Sources by task

- [Developer Handbook](docs/08-DEVELOPER-HANDBOOK.md) — implementation entry
  points, configuration, theme, localization, contracts and verification.
- [Product and Architectural Vision](docs/10-PRODUCT-AND-ARCHITECTURAL-VISION-2.0.md)
  — architectural direction. Use later traceable Owner decisions for
  refinements. Keep decision, implementation and verification status distinct.
- [Studio Lite Flow](docs/06-STUDIO-LITE-FREE-TRIAL-FLOW.md) and
  [Presets Architecture](docs/09-STUDIO-LITE-PRESETS-ARCHITECTURE.MD)
  — Wizard behavior, approved catalogs and migration boundaries.

## Engineering rules

- Before introducing or changing a value, UI component, contract, or
  capability, check existing authorized shared sources and reuse them where
  appropriate.
- Report potential cross-Studio reuse, duplicated sources of truth, or
  misplaced Platform/Engine responsibilities to CPIS through Owner Leon.
  Include affected locations, consumers, proposed ownership, and impact.
- Do not duplicate shared behavior, centralize unrelated concepts, or
  refactor outside the authorized scope.
- If a shared change needs approval, pause only the affected work and
  continue independent authorized tasks. Record non-blocking findings in
  the existing task report.

- Use the shared interface locale registry in client/src/i18n/locales.ts.
  English and Spanish are the only public locales. Italian, German, French
  and Portuguese are internal drafts. Keep the dictionary keys and
  placeholders in parity across all six locales. Keep interface locale
  separate from production language.
- Use paired CSS Modules and existing semantic theme tokens. Check both
  global stylesheet imports and the effective light/dark cascade before
  changing shared tokens. Keep catalog, policy and global defaults in their
  established sources.
- Apply the Single Contract Principle through the active validated contract.
  Preserve field names, IDs, aliases and existing caller behavior. Treat a
  shared schema or migration as a separate scoped change. Recheck identity,
  terms, scope, eligibility and commercial rules on the server.
- Preserve explicit compatible user choices. Show why a choice became
  incompatible and request a replacement. Recommendations, defaults, profiles
  and kits may fill eligible gaps within approved behavior. Preserve consent
  and effective configuration at confirmation.
- Platform owns shared commercial, identity and access policy. Engine owns
  technical production, admission, exposure and reusable media capabilities.
  Products own intent and workflow. Preserve Cinematic Pattern Library intent
  when selecting camera motion, production techniques or effects. Preserve
  legacy Variant dependencies until a separately approved migration.
- Make the smallest authorized change. Reuse accepted evidence, run tests
  proportional to the change, and report exact paths, measured results and
  outstanding limitations. Keep documentation aligned in the same change
  when a contract changes.
