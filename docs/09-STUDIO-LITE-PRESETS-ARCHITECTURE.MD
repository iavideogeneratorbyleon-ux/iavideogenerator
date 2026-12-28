# Cempai.ai — Studio Lite Presets Architecture

Approved functional catalogs are recorded in checkpoint v72 §§2 P04–P07,
§§5, 8.59, 8.70 and 8.97–8.99. The labels here are product terminology.
Keep existing IDs, aliases, stored values and payload fields until a
separately authorized compatibility migration.

## 1. Narrative Presets — approved target

All plans, including Free Trial, are intended to offer these fourteen
presets. Families organize navigation and add no Wizard parameter.
A preset guides narrative treatment, pacing, language delivery and
recommendations. Keep topic, Visual Format and temporal media mode
separate. Retain explicit compatible choices when a preset changes.

| Family | Approved presets |
| --- | --- |
| Inform & Educate | Educational & Explanatory, How-to & Tutorials, Documentary & Informative |
| Stories & Entertainment | Storytelling & Narrative, Cinematic & Dramatic, Horror & Mystery, Humor & Comedy |
| Inspire & Connect | Motivational & Inspirational, Travel, Nature & Experiences, Biographies & Personal Stories |
| Business & Social Media | Social & Viral, Corporate & Professional, Marketing & Promotional, Reviews & Comparisons |

## 2. Visual Formats — approved target

| Family | Approved formats |
| --- | --- |
| Photography & Cinematography | Realistic, Cinematic Film, Retro Vintage |
| Animation & 3D | 3D Animation, Cinematic 3D (CGI), 3D Render, Isometric 3D |
| 2D Animation & Illustration | Anime, Manga, Comic Book, 2D Cartoon |
| Graphic Design & Artistic Illustration | Minimalist & Flat Design, Motion Graphics / Infographics, Editorial / Conceptual Illustration, Painting / Watercolor, Surreal Editorial |

The fixed Trial set is Realistic, 2D Cartoon and Minimalist & Flat Design.
Paid target eligibility includes all sixteen. Approved catalog merges:
3D Animation includes Stylized 3D Animation, Comic Book unifies Comic and
Western Comic Book, and Minimalist & Flat Design consolidates Minimalist
Editorial and Flat Design / Vector Illustration. These are label and
catalog decisions. Studio Lite groups the existing Engine definitions through
`server/config/studioLiteVisualFormats.json` and uses the existing plan
allowlist. The Wizard and Engine preserve compatible explicit selections
and require a replacement for unavailable or unknown formats.

Studio Lite drafts map `3d_stylized` to `3d_animation`, `comic` to
`comic_book`, and `flat_vector` to `minimalist_flat`. New selections
resolve `3d_render` and `3d_cinematic` independently. A saved draft with
an unconfirmed `3d_render` selection requires a new choice. Its stored ID
alone cannot establish whether the user intended 3D Render or the historical
effective Cinematic 3D. Effective settings in existing production records
retain their original interpretation.

The Studio Lite public catalog does not change the Engine definitions or
eligibility for other products. Memories can reuse the definitions subject
to treatment, consent and its own eligibility.

## 3. Subtitle choices — approved target

| Choice | Behavior | Studio Lite availability |
| --- | --- | --- |
| Default | Legible, restrained and adapted to the preset | Trial and paid |
| Enhanced | More distinctive graphic treatment | Paid |
| Keyword Highlight | Highlights words by narrative or semantic importance | Paid |
| Word-by-word | Highlights each word in sync with speech | Paid |
| No Subtitles | Omits the generated subtitle layer | Trial and paid |

Studio Lite defines four active treatments for each of the fourteen presets.
The Wizard and Engine use the same catalog to resolve the preset palette.
Existing paid style IDs retain their original styling. Trial users with an
ineligible saved style must choose Default or No Subtitles.

Keyword Highlight uses script emphasis that still matches the final narration
after any Custom Hook or Custom CTA replacement. Individual scenes may have
plain captions. If the production has no applicable emphasis, it stops before
audio generation. Word-by-word requires complete scene-local Scribe timing
or existing TTS character alignment that matches the narration.

After audio generation, both treatments verify that the measured speech
and configured ending buffer fit the approved duration before visual
dispatch. Scene allocation may move padding while preserving speech,
the ending buffer and the approved total. Incomplete Word-by-word timing,
duration conflicts, and enabled overlay failures prevent delivery.
The Wizard illustrates the treatments with sample text and timing.
Other products retain their existing rendering and fallback behavior.

## 4. Variant retirement and compatibility

The Owner approved removal of Preset Variants and the user-facing
Default narrative preset. This supersedes the earlier open disposition
in M-C020. Keep the product's Default subtitle choice and technical
fallback behavior. Do not reintroduce a Variant control under another name.

The baseline Wizard list is empty and draft normalization uses null.
The Studio Lite catalog advertises an empty array. The pipeline route
uses null for Studio Lite requests, while the alternate Studio Lite
route uses an empty array during payload construction. Retained
dependencies include:

- server/config/globals.js, presetParams.js, pipelineRegistry.js,
  buildJobSettings.js and validateJobAgainstPlanPolicy.js for definitions,
  defaults, eligibility and compatibility.
- wizardStorage.ts, Wizard plan and catalog contracts and request payloads
  for older client data and boundary inputs.
- llmService.js, pipelineService.js and usageCostService.js for prompts
  and job or reporting metadata.
- visualFormatParams.js, cameraMotion.js, subtitleParams.js,
  subtitleStyles.js and renderService.js for overrides and output behavior.

Plan migration of each consumer with tests for old drafts, requests,
access controls, fallback behavior, rendered output and evidence
compatibility. Preserve technical defaults independently of retired
public labels. No Variant removal or source edit is part of this candidate.

## 5. Scene modes and Cinematic Pattern Library

Studio Lite's approved modes are Image + Camera Motion, Motion Scenes,
Hybrid Media Mix and Short Video Clips. Only Image + Camera Motion is
in the Trial target. The approved Pattern Library direction is a shared
Engine capability for original reusable shot, framing, edit, transition,
pace and sound grammar. Read checkpoint v72 §§8.54–8.55, 8.75–8.76.
The illustrative twelve-pattern catalog remains a proposal.

Story Plan supplies narrative intent and protected essentials in
Memories. The pattern defines audiovisual intent. Scene Production
selects a compatible technique within that intent and the authorized
Media Treatment. Preserve original asset constraints and existing scene
movement. Avoid a second or incompatible motion or effect. Ask for
approval when only a materially different technique can work. Do not
add a mandatory pattern control to every Studio or transplant a
Memories workflow into Lite.

M-C016/M-C019 provide reported isolated renderer evidence only.
M-C021 is partial and blocked by quota. Its experimental prescale
factor has no production acceptance. Preserve accepted camera profiles,
intent and easing pending separate review. A visual quality or cost
claim requires its own evidence.
