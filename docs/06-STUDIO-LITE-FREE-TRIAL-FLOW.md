# Cempai.ai — Studio Lite Free Trial & End-to-End User Journey

## 1. Current Wizard and accepted evidence

The presentation below is implemented on local main at
e5b265fb9b4f8629c6b93dd1138d23fb5f8300e2 through M-C014, M-C017
and M-C018. M-C015 checked five steps in EN/ES at mobile, tablet and desktop
sizes with synthetic fixtures, plus Review Edit links, draft reload and
consent-gated submission. This evidence covers the local Wizard.
It does not establish a live Free Trial generation or provider cost.

| Step | Configuration |
| --- | --- |
| 1 — Your Story | P01 Idea & Script, P02 Video Duration |
| 2 — Narrative Direction | P04 Narrative Preset, P10 Narration Structure |
| 3 — Visual Direction | P03 Aspect Ratio, P05 Visual Format, P06 Scene Visual Mode |
| 4 — Audio & Finishing | P08 Voice, P09 Music, P07 Subtitles |
| 5 — Review & Generate | Review configuration, edit selections, accept required consent and generate |

StudioLiteWorkspaceWizard.tsx owns Studio Lite navigation, validation,
consent, and submission. WizardContainer.tsx renders the shared presentation
shell. studioLiteWizardPresentation.ts supplies the translated step labels,
branding, and action captions. wizardStorage.ts stores the draft and applies
compatibility normalization.
The current app can resume a pending generation after authentication
following the initial consent and request. The authenticated Workspace
submits to the pipeline route. Server configuration at this revision grants
a newly created Free Trial account 50 initial credits and a standard
generation requires 30. The server preflights the request, reserves credits
with the job, and handles result-ready, completion and uncertain outcome
states. A nominal successful first video leaves 20 credits at that baseline.
See [Business Rules](02-BUSINESS-RULES.md) for the historical business-rule
document and [Developer Handbook](08-DEVELOPER-HANDBOOK.md) for the active
configuration and generationCredits.js references. These baseline numbers
do not establish future Welcome entitlement, price or credit allocation.

## 2. Approved Studio Lite product target

Source: checkpoint v72 §§2–5, §§8.3, 8.12, 8.14, 8.17–8.20, 8.34–8.39
and 8.82–8.93. Catalog labels and migration gaps reside in
[Presets Architecture](09-STUDIO-LITE-PRESETS-ARCHITECTURE.MD).

| Parameter | Approved target and relation to current code |
| --- | --- |
| P01 Idea & Script | Idea includes AI-assisted interpretation. Custom Script is available in all plans in the target. Preserve literal user content, identify possible existing Hook/CTA, and request approval for adaptation or translation. Current Free Trial policy blocks Custom Script. Quick Ideas use reusable suggestions. Lip Sync is a shared capability for scenes that need it, pending verification. |
| P02 Video Duration | Free Trial 30 s, paid 30/60/90 s. Coordinate narrative, audio, media and final duration. Tolerance thresholds need evidence. Engine duration remains configurable by consumer and real limits. |
| P03 Aspect Ratio | Trial 9:16, paid also 1:1 and 16:9. Resolution comes from product/plan policy. Show the effective choice and preserve framing and safe areas. |
| P04 Narrative Preset | 14 approved presets for every plan. Separate topic, narrative treatment and artistic format. Legacy presets currently remain. |
| P05 Visual Format | 16 approved shared styles, with three fixed Trial styles. Accept compatible combinations independently of narrative preset. |
| P06 Scene Visual Mode | Image + Camera Motion (`static_only`) on every plan. Motion Scenes (`motion_image`) and Hybrid Media Mix (`mixed`) on paid plans. Short Video Clips (`short_video_clips`) are approved for paid plans and remain operationally unavailable. |
| P07 Subtitles | Trial Default and No Subtitles. Paid also Enhanced, Keyword Highlight and Word-by-word. Default follows the Narrative Preset in every plan. Existing paid style IDs remain valid, and unavailable saved choices require a new selection. |
| P08 Voice | Eight catalog voices per language on paid plans and three on Free Trial. Production language is independent of the interface. Changing it in Custom Script requires confirmation and preserves the text. The authenticated plan, canonical voice and production language must agree before generation. Voice previews use existing static files when present. Listening and sample portability remain open. |
| P09 Music | AI Recommended, manual selection and No Music for all. Three manual tracks per preset for Trial and six for paid. Respect explicit selection, reuse library assets by metadata and verify files, suitability and rights. |
| P10 Narration Structure | Hook & CTA and Continuous Narration for Trial and paid. Custom Hook & CTA is paid and accepts either line or both. A blank side adds no narration. Both blank sides require correction. Exact boundary matches in Custom Script are reused, with an advisory in the Wizard. Semantic recognition remains unverified. |

Scene Visual Mode eligibility and operational availability are reported
separately. Existing drafts map `image_motion` and `stock` to `static_only`, and
`motion` to `motion_image`. An explicit invalid or unavailable selection
requires a new choice. Hybrid Media Mix requests silent image animation
where it supports the narrative and applies the existing plan motion limit
before dispatch. Scenes beyond the limit remain image scenes.

Background Music lists only tracks with a file on the render host and caps
manual choices at three for Free Trial or six for paid plans. A saved track
that is no longer available requires a new choice. AI Recommended ranks the
compatible library using the script and emotional direction. No Music keeps
the narration and skips the background mix. The catalog reports shortfalls
when a deployment has fewer files. Track suitability and usage rights still
require the planned review.

### Choice and review

Show a contextual recommendation and require explicit selection or
acceptance. Assign and disclose a single permitted choice such as the Trial
duration. A per-step Use recommended settings action fills only unset
choices. Preserve selections during back navigation and explain conflicts
that require a correction. No Music, No Subtitles and Continuous Narration
are valid choices. Keep explanations and warnings accessible. Use a
mobile-first layout and clearly identified media samples rather than a
permanent player or a fabricated preview of the user's output.

Review shows the effective settings, their origin and total estimated
credits before confirming. Provide the eligible balance before and after
or the monetary total for an eligible guest. Changed or expired
configuration or policy requires a new quote and confirmation. Quote
without dispatching production. Preserve current consent checks until
the separately approved consent and commercial contracts are implemented.

### Platform Trial, purchase and delivery

Free Trial is one eligible benefit across Platform's published productions.
The user can start with any enabled product, preserve draft selections
through account setup and use the eligible remaining balance. Welcome
Credits expire 90 days after account creation. Activation, partial use,
login and plan changes do not restart that window. Final allocations,
anti-abuse controls and economic limits remain open. Guest Pay-per-video
is the separately approved Lite route as a product goal. Free Account
Pay as you go, Pro and Max use the shared wallet and their own eligibility.
Buying credits does not confirm a generation. Keep the commercial
confirmation distinct from Engine cost admission and expose no new
checkout or generation capability based on this document.

Creative Profile is optional and shared. Lite's optional Creator Kit
applies authorized personal identity assets. Offer a start-from-scratch
path and show effects in Review. Save a production's effective settings
independently of later Profile or Kit edits. Use does not add a Wizard
parameter or remove the required Trial watermark. Entitlements and
storage limits remain open.

Verify the usable output before settlement and delivery under the approved
target workflow. Resolve uncertain or failed jobs through the shared
recovery and commercial policies before replay. The product target
includes safe recovery and download during its applicable retention term.
The real benchmark and isolated dry-run gates remain blocked.
