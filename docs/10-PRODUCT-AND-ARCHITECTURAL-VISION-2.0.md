# Cempai.ai — Product & Architectural Vision 2.0

- **Document revision:** 0.4 — Blocks 01–02 conceptually approved
- **Date:** 2026-12-16
- **Authority:** Leon (Owner); technical direction: CPIS
- **Status:** Direction and definition plan approved; Block 01 conceptual definitions approved by the Owner on 2026-12-16. Block 02 conceptual definitions and Creative Continuity approved by the Owner on 2026-12-16. Block 03 is next. Repository incorporation and documentary reconciliation remain pending.
- **Implementation baseline:** `iavideogeneratorbyleon-ux/iavideogenerator`, `main`, `b1074c2e4d2e561663f7b04df64ba600b62899df` (Owner-ratified).
- **Proposed repository location:** `docs/10-PRODUCT-AND-ARCHITECTURAL-VISION-2.0.md`.

This document complements the Strategic Master Plan 2.0 (2026-12-09) and MD-001. It consolidates the product and architectural direction approved on 2026-12-16. It does not certify implementation, replace existing technical contracts, authorize code changes, release a HOLD, or change strategic milestones.

## 1. Origin and purpose

Cempai.ai originated from the founder's attempt to turn book summaries and personal knowledge into audiovisual content suitable for personal use and social-media publication. The process revealed the difficulty of producing a coherent video without professional editing experience. The founder combined software development and AI to reduce that burden.

The first implementation, Studio Lite, evolved through practical experimentation with wizard options, providers and production settings. That experience is a valuable foundation, but the existing implementation is not the final definition of the product or the engine.

The approved direction is to define the needs, experiences and responsibilities of the entire ecosystem before further architectural implementation, preserving verified functionality and incorporating lessons from actual use.

## 2. Approved product and architectural direction

Cempai.ai exists to transform ideas, knowledge, stories and commercial objectives into quality audiovisual content without requiring professional video-editing skills.

The platform should offer specialized experiences that simplify audiovisual production and allow users to concentrate on what they want to communicate.

Cempai Engine is the shared technological core of the ecosystem. Its capabilities must address the needs of multiple products and tools through reusable services, consistent contracts and modular architecture.

Studio Lite, Studio Memories, Studio Brand and individual tools consume these capabilities. Each product addresses its audience's specific needs through its own user experience and business logic, without duplicating common audiovisual services.

Development is grounded in acquired experience, preservation of verified functionality, evaluation of real needs, audiovisual quality, ease of use and economic viability.

Functional and architectural decisions are defined and documented before implementation. They may evolve when evidence justifies a change. CPIS supports continuity, technical direction, governance and verification. ACOI contributes market and capability intelligence. CDDE evaluates strategic alignment and milestones. The Owner retains final decision authority.

### 2.1. Approved product identity — Block 01

On 2026-12-16, the Owner approved and validated the classification of Cempai.ai as an **Intelligent Audiovisual Production Platform**, rather than limiting it to a conventional editor or an automatic video generator.

The user expresses creative intent; Cempai Engine resolves technical production complexity. Studio Lite prioritizes simplicity and automatic production, while specialized products provide controls appropriate to their particular needs. Future advanced products may offer greater creative control without making Studio Lite unnecessarily complex. This does not expand the approved launch scope.

Separate creative choices (message, narrative treatment, visual appearance, voice and other user-facing preferences) from technical production decisions (scene timing, synchronization, codecs, bitrate and composition). Technical defaults should support the user's intended result without requiring professional editing knowledge.

This approval establishes product identity and direction, not the final UX, feature catalog, technical contracts or commercial acceptance.

### 2.2. Target audiences and needs — approved

The Owner approved the following conceptual target segments on 2026-12-16. They are not mutually exclusive or evidence of validated market demand. Users may consume different products according to their current need rather than their profession alone.

| Segment | Primary need | Primary product |
| --- | --- | --- |
| Content Creators | Produce frequent social-media content. | Studio Lite |
| Educators & Knowledge Creators | Transform knowledge into audiovisual explanations. | Studio Lite |
| Individuals & Families | Preserve memories and tell personal stories. | Studio Memories |
| Entrepreneurs & Small Businesses | Promote products, services and businesses. | Studio Brand |
| Marketing Professionals | Produce commercial content efficiently. | Studio Brand |
| Digital Professionals | Obtain audiovisual assets for their own projects. | Products & Tools |

Navigation, landing pages and dashboards should help users find solutions by need: communicate an idea, preserve memories, promote a business or generate an asset. ACOI should subsequently evaluate actual market needs and demand.

### 2.3. Experience levels and progressive disclosure — approved

| Experience level | Primary priority | Expected controls |
| --- | --- | --- |
| Beginner | Simplicity and automation. | Essential creative choices; automatic technical configuration. |
| Intermediate | Personalization and productivity. | Optional creative controls; mainly automatic technical configuration. |
| Professional | Precision and productivity. | Advanced controls where supported by the selected product. |

Cempai.ai should be accessible to beginners and useful to professionals. Apply progressive disclosure: present essential choices first and expose additional options when appropriate to the product and user need. Recommended defaults for narration, subtitles, music, voice and visual style are candidates for the Studio Lite UX review. This principle neither adds nor removes any of the ten existing selections; their final required/optional behavior and defaults remain for Block 03.

### 2.4. Value proposition — approved

| Pillar | Product commitment |
| --- | --- |
| Simplicity | Produce content without professional editing knowledge. |
| Creative Control | Retain control over important creative choices. |
| Intelligent Automation | Delegate technical complexity to the Engine. |
| Audiovisual Quality | Seek coherent, attractive and technically appropriate results. |
| Specialization | Offer solutions adapted to different needs. |
| Accessibility | Seek a reasonable balance of quality, time and cost. |

Production should start with the user's intent, proceed through understanding, audiovisual planning and automated production, and include verification of the result. Correct individual assets alone do not establish that the completed output faithfully communicates the intended message. These are design commitments, not claims of demonstrated competitive superiority or guaranteed results.

### 2.5. Professional-quality objectives — approved

| Dimension | Expected outcome |
| --- | --- |
| Semantic fidelity | The video represents the user's intended message. |
| Narrative coherence | The sequence is understandable. |
| Visual coherence | Scenes maintain artistic consistency. |
| Synchronization | Voice, images and subtitles are coordinated. |
| Sound quality | Narration is clear and music is balanced. |
| Composition | Visual elements are appropriately arranged. |
| Format suitability | The output is appropriate for the intended publication medium. |
| Technical integrity | The exported file plays correctly. |
| Economic efficiency | Production cost is sustainable. |

Quality objectives apply according to each product: for example, Memories prioritizes preservation of personal identity and Brand prioritizes product and brand fidelity. Block 11 will establish measurable criteria and commercial viability; no quality threshold or commercial acceptance is established here.

### 2.6. Initial functional boundaries — approved

Cempai.ai is an intelligent audiovisual production platform, an ecosystem of specialized products, a shared audiovisual service engine, and a means of creating commercial and publishable content. The initial scope does not require a professional multitrack video editor, a social network, proprietary foundation models, a complete marketing-management platform, automatic publishing or monetization, or coverage of every audiovisual need. These are launch-scope boundaries, not permanent prohibitions on separately justified future capabilities. The existing launch scope and target date remain unchanged.

### 2.7. Product philosophy — approved

| ID | Principle | Meaning |
| --- | --- | --- |
| P01 | User Needs First | User needs determine product design. |
| P02 | Intent-Driven Production | User intent guides audiovisual production. |
| P03 | Simplicity by Design | Simplicity is a deliberate design choice. |
| P04 | Creative Control | Users retain relevant creative decisions. |
| P05 | Engine First | Reusable capabilities belong to the shared engine. |
| P06 | Products as Consumers | Products consume shared services. |
| P07 | Quality by Design | Quality is considered from the design stage. |
| P08 | Progressive Complexity | Complexity adapts to the user and product. |
| P09 | Economic Sustainability | Production must be economically sustainable. |
| P10 | Evidence-Driven Evolution | Evolution responds to needs and evidence. |
| P11 | Creative Continuity | Users can preserve, reuse and evolve their audiovisual identity across productions without starting over or losing creative freedom. |

P11 was approved during Block 02; the Block 01 closure remains unchanged. These approved product principles consolidate and complement the Strategic Master Plan 2.0; they do not replace its existing principles (including Platform as Foundation, Build Once, Reuse Everywhere, Provider Independence and Incremental Evolution), CPIS governance or authorization boundaries.

Block 01 is conceptually closed by the Owner's approval on 2026-12-16. Detailed product requirements, market validation, UX specifications, service contracts and measurable acceptance criteria remain for subsequent blocks. Documentary publication and implementation acceptance are separate activities.

## 3. Ecosystem responsibilities

| Area | Responsibility |
| --- | --- |
| Cempai.ai | Commercial identity and ecosystem of audiovisual solutions. |
| Cempai Platform | Shared public and authenticated experience, accounts, projects, assets, creative profiles, optional Brand Kits, plans, credits, payments, administration and operations. |
| Cempai Engine | Reusable AI and audiovisual production capabilities, composition, quality checks and technical consumption measurement. |
| Products & Tools | Product-specific requirements, UX/UI, workflow, input validation and business logic. |
| CPIS | Project intelligence, decisions, continuity, coordination and verification; not a mandatory runtime dependency for every audiovisual generation. |

Conceptual relationship (not a deployment or directory specification):

```text
Cempai.ai
  Cempai Platform
    Products & Tools
      Studios: Lite | Memories | Brand | Blueprints (conditional)
      Director Studio (future evaluation only)
      Tools: Image | Audio | Video
          |
          v
      Cempai Engine
        Intelligence | Media | Production
          |
          v
      Provider integrations and media processing

CPIS supports the evolution of the ecosystem.
```

The Engine is not the backend of a single product. It should support individual capabilities, composed services and complete production workflows. Products translate their particular requirements into requests to the Engine. Platform applies shared identity, permissions, commercial policies and credits. Exact interfaces and responsibility boundaries remain to be specified.

The initial launch scope remains Studio Lite, Studio Memories, Studio Brand, Text-to-Speech and Text-to-Image, with the necessary Platform capabilities. Studio Blueprints is included in conceptual definition now; launch inclusion is conditional on feasibility and separate scope approval, otherwise it is a priority candidate for a later version. Director Studio remains a future evaluation only, and specialized external applications remain future possibilities. Additional tools and the precise launch extent of Creative Continuity are subject to dependency, cost, quality and scope evaluation. The public launch target remains 2027-06-30, subject to quality and strategic acceptance.

## 4. Product ecosystem — Block 02 conceptually approved

On 2026-12-16, the Owner approved the general definitions of the three original Studios, the expanded ecosystem, Studio Blueprints, the future evaluation of Director Studio, the candidate Tools catalog, and Creative Continuity including optional Brand Kits. These are product definitions and candidate capabilities, not evidence of market demand, existing implementation or authorization to build all candidates.

### 4.1. Studios and Tools

Studios provide complete audiovisual solutions; Tools provide individual audiovisual resources or processing operations. Specialization must offer functional value, not merely a different interface. Users can choose products by need and may use more than one product.

| Consumer | Primary need | Product-specific concerns |
| --- | --- | --- |
| Studio Lite | Communicate an idea, knowledge or script through a complete video. | General-purpose, guided creative choices, primarily AI-generated visual assets, simplicity, quality and automated production. |
| Studio Memories | Turn real personal memories into audiovisual stories. | User-supplied photos and stories, chronology, emotional authenticity, preservation of people and events; AI complements rather than arbitrarily replaces reality. |
| Studio Brand | Promote products, services and businesses. | Commercial objective, user-supplied brand/product assets, consistent identity and accurate claims; do not invent product characteristics, prices or benefits. |
| Studio Blueprints | Obtain a predictable production based on a selected template. | Preview, constrained customization, reusable production structure and compatible assets. |
| Director Studio (future) | Manually edit and compose video with advanced control. | Interactive timeline and editing; deferred until maturity and viability evaluation. |
| Image Tools | Generate or process individual visual assets. | Visual intent, input assets, style, composition and image export. |
| Audio Tools | Generate or process individual audio assets. | Voice, language, sound preferences, source audio and export. |
| Video Tools | Generate clips or perform individual video-processing operations. | Media input, timing, format, transformation and export. |

Studio Lite prioritizes message fidelity and versatility; Memories prioritizes people and real events; Brand prioritizes product and brand fidelity. The distinction does not prohibit overlapping use cases. External specialized applications for photographers, event professionals, marketing agencies and businesses remain future consumers of shared Engine services, not current implementation commitments.

### 4.2. Studio Blueprints — approved conceptual direction

A Blueprint is a reusable audiovisual production structure. Unlike a Narrative Preset (narrative treatment), Visual Format (visual representation) or Scene Visual Mode (temporal behavior), a Blueprint can specify duration, aspect ratio, required assets, timeline, scene composition, text placeholders, motion, transitions, audio and customization rules. The experience should prioritize predictable results: explore templates, preview, personalize required content, review and generate. A user may supply one or more images, text, logo or idea according to the selected template.

Candidate template categories approved for evaluation: Social Media, Product Showcase, Celebrations, Photography, Travel, Business, Invitations, Cinematic, Motivational, Educational, Seasonal, Before & After. Start with a manageable catalog of original or appropriately licensed templates if implementation is authorized. Exact catalog, fidelity tolerances, asset rights, configuration contracts and compatibility remain open. Reuse composition and rendering capabilities where feasible; do not assume current Engine support. Include Blueprints requirements in Engine design now; launch inclusion remains conditional and the target date is unchanged.

### 4.3. Director Studio — deferred

Director Studio would be a manual and assisted editor allowing users to upload video, work with a timeline, add images and clips and exercise advanced creative control. Interactive preview, multitrack editing, trimming, history, keyframes and advanced asset management are examples of potential future needs, not approved implementation requirements. Its complexity and different experience make it unsuitable for the initial release. Reevaluate viability when Cempai.ai is mature; do not build editor-specific infrastructure now. Avoid unnecessary coupling of reusable composition/rendering services to automated Studios.

### 4.4. Tools catalog — approved candidates for evaluation

| Family | Candidate tools and purpose |
| --- | --- |
| Image Tools (11) | Text-to-Image (generate); Image-to-Image (transform); Background Remover; Background Replacement; Image Upscaler; Image Enhancer; Image Restoration; Image Colorization; Object Remover; Image Expander; Image Animator. |
| Audio Tools (9) | Text-to-Speech; Speech-to-Text; Voice Enhancer; Noise Remover; AI Music Generator; Sound Effects Generator; Audio Translator; Vocal Separator; Audio Converter. |
| Video Tools (12) | Text-to-Video; Image-to-Video; Auto Subtitles; Subtitle Translator; AI Dubbing; Video Upscaler; Video Enhancer; Video Background Remover; Video Resizer; Video Compressor; Video Converter; Audio Extractor. |

The 32 candidates are not an exhaustive or market-validated inventory. ACOI evaluates common market needs, providers and opportunities; CPIS evaluates dependencies and reuse. Apply USE → INTEGRATE → BUY → BUILD. First candidates for reuse assessment: Text-to-Speech, Text-to-Image, Speech-to-Text, Auto Subtitles, Image Animator, Video Resizer, Audio Extractor and Video Converter. Existing capabilities may be reusable, coupled and require adaptation, or absent and require integration/development. Even a thin tool UI requires appropriate input validation, file handling, commercial policies and quality checks. No tool is to be built solely because it is listed. Reuse of generated assets across compatible products is a candidate for evaluation, not a confirmed launch requirement.

### 4.5. Shared Engine requirements

| Capability family | Potential consumers (not verified implementation) |
| --- | --- |
| Intent understanding, narrative and scene planning | Lite, Memories, Brand; Blueprints where its template permits. |
| Visual analysis, generation and processing | Studios and compatible Image/Video Tools. |
| Voice synthesis, speech recognition, music and audio processing | Studios and compatible Audio/Video Tools. |
| Motion, transitions, subtitles, timeline composition and rendering | Studios and compatible Image/Video Tools. |
| Quality verification and technical consumption measurement | All applicable products and tools. |

Blueprints introduces reusable structured composition needs. Creative Continuity introduces reusable effective configuration and brand-asset application needs. Contracts, actual availability, dependencies, implementation priorities and quality thresholds remain open. Before Block 06, recover these general consumer requirements and identify any material missing requirements; detailed product specifications may refine them later. Do not assume a full rewrite or build every possible service.

### 4.6. Creative Continuity — approved cross-product capability

Users should be able to preserve and evolve a recognizable audiovisual identity across repeated productions, while retaining freedom to use a different style for any production. Creative Profiles store reusable production preferences; optional Brand Kits store identity assets and brand guidance. A profile may reference a Brand Kit. A Blueprint defines reusable production structure, not user identity. Neither profiles nor kits are exclusive to Studio Brand or business users.

| Concept | Responsibility |
| --- | --- |
| Narrative Preset | Narrative treatment. |
| Visual Format | Visual representation. |
| Scene Visual Mode | Temporal behavior of visual assets. |
| Blueprint | Reusable production structure. |
| Creative Profile | Reusable user production preferences and optional Brand Kit association. |
| Brand Kit | Reusable identity assets and communication guidance. |

Creative Profile candidate preferences: narrative preset, tone and pace; visual style and composition; scene motion and transitions; subtitle appearance and animation; voice, language and delivery; music; narration structure, hook and CTA; duration and aspect ratio; intro/outro preferences and optional Brand Kit reference. Each product consumes only compatible settings. Users may maintain multiple profiles, start from scratch, select a saved profile, reuse compatible settings from a previous production, and save a satisfactory configuration as a profile. One-production overrides should not silently change saved preferences. Final UX, defaults and precedence remain for detailed review.

**Brand Kit — Owner clarification:** provide this as an optional advanced configuration available conceptually to any user, not only commercial users and not a mandatory selection in the ordinary video-creation flow. A user creates it once, can update it, and may apply it when desired or choose to use it routinely. Each supported identity element is optional; the user can add or omit it and decide whether to apply it to a particular production. The user may create content without a kit. Do not add a mandatory Wizard step or require a complete kit. Exact entry points, default behavior, per-element overrides, compatibility and commercial entitlements remain to be defined.

| Brand Kit candidate element | Purpose |
| --- | --- |
| Brand name and logo | Recognizable identity. |
| Corporate colors and typography | Consistent visual presentation. |
| Graphic elements | Reusable identity motifs. |
| Slogan | Optional recurring message. |
| Intro and outro | Optional recognizable opening and closing assets. |
| Individual watermark | Optional user-supplied identifying mark. |
| Communication tone | Consistent verbal style. |
| Brand pronunciation | Preferred pronunciation of brand names. |

An optional user watermark is distinct from any mandatory platform or plan watermark; no existing commercial or platform requirement is changed by this definition. Brand Kits and profiles should be managed by Platform alongside user accounts and assets. Products expose relevant controls and supply a resolved, compatible production configuration to Engine; Engine applies settings and assets. Exact responsibility for configuration resolution, persistence contracts, permissions, versioning and conflict handling remains for Blocks 06–07. Preserve the effective configuration of each production so subsequent profile edits do not rewrite historical records. Reuse does not guarantee identical generative outputs.

Initial-scope candidates for feasibility review: save/reuse production preferences, multiple profiles, edit/delete profiles, basic optional Brand Kit, and compatible cross-product application. Advanced team/shared brand management, automated preference learning and advanced brand-consistency verification remain future candidates. The conceptual approval does not settle launch entitlement, implementation schedule or all individual fields.

### 4.7. Internal reference use case — Cempai.ai promoting Cempai.ai

Use the platform itself to create recurring promotional and explanatory content for Cempai.ai, including Studio Lite, Memories and other products. A common optional Brand Kit could support distinct profiles for product showcases, tutorials, social media and corporate communication. Example identity assets include the Cempai.ai logo, orange/amber and dark palette, typography and abstract petal motifs; exact audiovisual brand assets are not yet defined. Different topics, formats and structures should retain a recognizable identity when desired.

Before commercial launch, evaluate a series of such productions for recognizable identity, consistency, effective preference reuse, publishable quality, measurable configuration effort and sustainable production cost. This is an approved reference use case, not evidence of results, authorization to generate paid media, publish externally or create social accounts. Establish measurable criteria in Block 11 and prioritize implementation in Block 12.

## 5. Studio Lite — initial functional review scope

The ten existing selections are the starting point for evaluation, not an immutable contract. No selection is removed or added by this document.

| Selection | User intent to resolve |
| --- | --- |
| Idea or Script | What do I want to communicate? |
| Duration | How long should the video be? |
| Aspect Ratio | In what format should it be presented? |
| Narrative Preset | How should the content be told? |
| Visual Format | What should it look like? |
| Scene Visual Mode | How should visual elements behave over time? |
| Subtitles | How should spoken text appear on screen? |
| Voice | Who narrates and how? |
| Music | What sound atmosphere should accompany the content? |
| Narration Structure | How should the opening, development and ending be organized? |

The five-step Wizard and its existing ten selections are the baseline for review. Evaluate all ten individually, including purpose, relevance, options, coverage, UX/UI, defaults, behavior, dependencies, Engine requirements, commercial restrictions, quality and current implementation. Evaluate Review & Generate and the complete journey after the individual reviews. Blocks 04–05 deepen the narrative and visual catalogs without reducing the rigor applied to other selections. Creative Profiles and optional Brand Kits must not introduce a mandatory selection; evaluate compatible entry points and overrides. The final number of steps, grouping, required choices, defaults, compatibility rules, catalogs and user-facing terminology remain pending.

Proposed working distinction for subsequent validation:

- Narrative Preset: narrative treatment, communicative intent, tone and pacing.
- Visual Format: visual representation, artistic technique and appearance.
- Scene Visual Mode: temporal behavior of visual assets (for example, images with camera motion or video clips).
- Content topic: subject matter, which may be independent of narrative treatment.

A documentary can use realistic, 3D or anime visuals. An educational video can use different visual techniques. A preset may recommend defaults but should not silently override an explicit compatible user selection. The detailed precedence rules, exceptions and compatibility matrix are not yet approved.

## 6. Definition plan — approved sequence

| Block | Definition area | Expected outcome | Status |
| --- | --- | --- | --- |
| 01 | Vision and identity | Purpose, users, value proposition and product boundaries. | Conceptually approved and closed; repository incorporation and reconciliation pending. |
| 02 | Product ecosystem | General consumer needs, expanded ecosystem, launch boundaries and Creative Continuity. | Conceptually approved and closed; repository incorporation and reconciliation pending. |
| 03 | Studio Lite UX/UI | Wizard journey, individual review of all ten parameters and optional profile/kit integration. | Next for definition. |
| 04 | Narrative Presets | Classification, behavior and evidence of coverage. | Pending. |
| 05 | Visual Formats and Scene Modes | Catalogs, compatibility and responsibility boundaries. | Pending. |
| 06 | Cempai Engine | Service catalog, architecture, composition and effective configuration/asset application contracts informed by all consumers. | Pending. |
| 07 | Cempai Platform | Shared infrastructure, experience, design system, profiles, Brand Kits and asset management. | Pending. |
| 08 | Studio Memories | Detailed requirements and user experience. | Pending. |
| 09 | Studio Brand | Detailed requirements and user experience. | Pending. |
| 10 | Studio Blueprints & Products and Tools | Detailed template and individual-tool requirements, feasibility and prioritization. | Pending. |
| 11 | Quality and costs | Audiovisual acceptance criteria, creative consistency and commercial viability. | Pending. |
| 12 | Migration and development | Reuse assessment, dependencies and implementation plan. | Pending. |

The sequence is a discussion and documentation plan, not twelve software modules or an implementation authorization. Before Block 06, Block 02 must capture enough requirements from all initial consumers to avoid designing the Engine around Studio Lite alone. Later detailed product work may reveal justified changes to earlier definitions; record and reconcile them before implementation.

## 7. Existing implementation and evidence to preserve

The ratified baseline contains existing payload, configuration, planning, generation and rendering components. Candidate reuse points include `MasterVideoPayload`, `buildJobSettings.js`, `pipelineRegistry.js`, `presetParams.js`, `visualFormatParams.js`, `voiceAndScriptParams.js`, `llmService.js`, `visualService.js`, `audioService.js`, `musicService.js` and `renderService.js`. Their final architectural placement is not decided here.

`pipelineRegistry.js` currently defaults to `studio_lite`; this is one concrete coupling point to evaluate, not sufficient evidence to prescribe a full restructuring.

The accepted diagnostic `CEMPAI-QUALITY-DIAG-001` reported that the archived per-scene speech-recognition transcripts preserved all 60 words of the FIX-006 custom script, while the rendered visuals failed to distinguish root emergence from later shoot growth. The historical generation cause remains unverified because the archive lacks the exact execution revision and raw generation prompts/responses. The diagnosis is accepted with conditions, not commercial acceptance. The proposed `CEMPAI-QUALITY-FIX-001` remains pending and unimplemented; reconsider it against the approved future scene-planning requirements.

Do not discard existing working functionality or assume a rewrite is necessary. For each capability, evaluate reuse, decoupling, extension or replacement against actual requirements and evidence. Apply USE → INTEGRATE → BUY → BUILD.

## 8. Documentation reconciliation plan

The existing `docs/` directory was inspected at the ratified revision. The following map identifies where approved definitions may later be consolidated. It does not authorize edits to those files yet or declare every historical statement obsolete.

| Existing document | Intended reconciliation |
| --- | --- |
| `01-VISION-AND-SCOPE.md` | Blocks 01–02: align vision and product roadmap with the approved strategic scope. |
| `02-BUSINESS-RULES.md` | Blocks 02, 07, 11: reconcile commercial and product rules with approved requirements. |
| `03-ARCHITECTURE-AND-FLOWS.md` | Blocks 06–07, 12: document verified current architecture and approved target contracts distinctly. |
| `04-AI-PIPELINE.md` | Blocks 06, 11: align shared service workflows and quality requirements. |
| `05-DESIGN-TOKEN.md` | Blocks 03, 07: retain useful design tokens and reconcile shared UX/UI standards. |
| `06-STUDIO-LITE-FREE-TRIAL-FLOW.md` | Block 03: align with the approved Wizard and Free Trial journey. |
| `07-SECURITY-AND-PRIVACY.md` | Block 07: review relevant requirements; preserve existing restrictions. |
| `08-DEVELOPER-HANDBOOK.md` | Block 12: align development guidance with accepted contracts and migration. |
| `09-STUDIO-LITE-PRESETS-ARCHITECTURE.MD` | Blocks 04–05: currently empty at the baseline; populate after approval of catalog definitions. |

Prefer updating existing documentation when it is the appropriate authoritative home. Add a separate specification only when the existing structure cannot reasonably accommodate the material. Avoid duplicating decisions across multiple documents. Preserve historical evidence and distinguish current implementation, approved target and proposals.

## 9. Working method and decision continuity

For each block, recover relevant existing evidence; identify the problem, user needs, constraints and options; discuss alternatives with the Owner; record approved decisions and their rationale; identify affected contracts and unresolved dependencies; and reconcile the relevant documentation. Record later changes with their reason and impact rather than silently overwriting prior decisions.

ACOI should support market and provider evaluation where necessary. Market coverage, audiovisual quality and economic viability must be supported by evidence; the existence of a catalog or a successful offline test alone does not establish commercial readiness.

CPIS applies existing governance and SOC, retrieves relevant sources directly where authorized, and minimizes Owner-mediated transfers. No new operational protocol is introduced by this document.

## 10. Next discussion — Block 03

Blocks 01–02 are conceptually closed. Continue the original definition sequence with Studio Lite UX/UI, reviewing the ten existing parameters individually and the complete Wizard, including optional Creative Continuity integration. Start with Idea / Custom Script. Reconcile `01-VISION-AND-SCOPE.md` after Blocks 01–02 as planned, preserving relevant historical context. The revision 0.3 incorporation task was previously blocked by an unavailable source; its subsequent status has not been confirmed. Revision 0.4 supersedes revision 0.3 as the consolidated documentary draft; it does not alter any active Developer A assignment or authorize repository changes. No implementation or publication is authorized by this conceptual closure.

## 11. References and limitations

- Strategic Master Plan 2.0, 2026-12-09, especially sections 1–4 and 10–13; MD-001 Strategic Master Plan Addendum, 2026-12-12.
- Owner approvals of the product and architectural definition direction, documentation plan, Intelligent Audiovisual Production Platform classification and remaining Block 01 conceptual definitions, CPIS conversation, 2026-12-16.
- Owner approvals of the three Studios, expanded ecosystem, Studio Blueprints, future Director Studio evaluation, candidate Tools catalog, Creative Continuity and optional advanced Brand Kit clarification, CPIS conversation, 2026-12-16.
- Ratified Cempai.ai repository documentation: https://github.com/iavideogeneratorbyleon-ux/iavideogenerator/tree/b1074c2e4d2e561663f7b04df64ba600b62899df/docs
- Baseline configuration: `client/src/config/presets.ts`, `client/src/config/visualStyles.ts`, `server/config/params/presetParams.js`, `server/config/params/visualFormatParams.js`, `server/config/params/pipelineRegistry.js`.
- ACOI-EXP-002 / FIX-006 and Developer A report CEMPAI-QUALITY-DIAG-001, technically accepted with conditions by CPIS.

The current consolidation is documentary. It is not a complete code audit, commit-history audit, market study, or final technical specification. It authorizes no implementation, paid generation, database operation or repository publication. General HOLD and the suspension of MB010-C remain unchanged. The existing CPIS roadmap and acceptance gates remain in force.
