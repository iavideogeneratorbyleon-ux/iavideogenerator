function comparable(text) {
  return String(text ?? '').normalize('NFC').replace(/\s+/g, ' ').trim();
}

function resolveStudioLiteCustomNarration(payload, narration = payload.settings.narration) {
  const { userInputs, videoConfig, meta } = payload;
  const original = comparable(userInputs.rawContent);
  const requestedMode = String(payload.narrationMode ?? userInputs.narrationMode ??
    videoConfig?.narrationMode ?? meta?.narrationMode ?? '').trim().toLowerCase();
  const automatic = ['hook_and_cta', 'auto', 'system', 'system_generated', 'social'].includes(requestedMode);

  function boundary(block, atStart) {
    if (block.mode === 'none') return { mode: 'none', text: '', addition: '' };
    if (block.mode === 'custom') {
      const text = comparable(block.text);
      const alreadyPresent = original === text || (atStart
        ? original.startsWith(`${text} `) : original.endsWith(` ${text}`));
      return { mode: 'custom', text, addition: alreadyPresent ? '' : text };
    }
    return { mode: automatic ? 'auto' : 'existing', text: '', addition: '' };
  }

  return {
    original,
    opening: boundary(narration.opening, true),
    closing: boundary(narration.closing, false)
  };
}

function requireOriginalStudioLiteScript(narration, script) {
  const { original, opening, closing } = narration;
  const scenes = script?.scenes || [];
  const clean = scenes.map(scene => comparable(scene.voiceoverText));
  const spokenMatches = scenes.every((scene, i) => clean[i] &&
    comparable(String(scene.spokenText || '').replace(/\[[^\]]*\]/g, ' ')) === clean[i]);
  const finalText = clean.join(' ');
  const words = text => comparable(text).toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
  const originalWords = ` ${words(original)} `;

  function additions(block, metadata, scene, role) {
    const text = comparable(metadata?.text);
    if (block.mode !== 'auto' || !text || scene?.role !== role ||
        comparable(scene.voiceoverText) !== text || !words(text) ||
        originalWords.includes(` ${words(text)} `)) {
      return [block.addition];
    }
    return ['', text];
  }

  const intros = additions(opening, script?.hook, scenes[0], 'hook');
  const outros = additions(closing, script?.cta, scenes.at(-1), 'cta');
  const valid = original && spokenMatches && intros.some(intro => outros.some(outro => {
    const repeatedAutoLine = opening.mode === 'auto' && closing.mode === 'auto' &&
      intro && words(intro) === words(outro);
    return !repeatedAutoLine && [intro, original, outro].filter(Boolean).join(' ') === finalText;
  }));
  if (!valid) {
    throw Object.assign(new Error('Final narration changed the submitted Custom Script'), {
      code: 'STUDIO_LITE_CUSTOM_SCRIPT_CHANGED'
    });
  }
}

module.exports = { resolveStudioLiteCustomNarration, requireOriginalStudioLiteScript };
