function readTimedWords(items, duration = Infinity) {
  if (!Array.isArray(items)) return [];
  const words = [];
  for (const item of items) {
    if (item?.type === 'spacing' || item?.type === 'audio_event') continue;
    const text = String(item?.text ?? item?.word ?? '').trim();
    if (!text || /^\[[^\]]+\]$/.test(text)) continue;
    const start = item.start ?? item.start_time ?? item.startTime;
    const end = item.end ?? item.end_time ?? item.endTime;
    if (!Number.isFinite(start) || !Number.isFinite(end) ||
        start < (words.at(-1)?.end ?? 0) || end <= start || end > duration ||
        /\s/.test(text)) return [];
    words.push({ text, start, end });
  }
  return words;
}

function readAlignmentWords(alignment) {
  const { characters, character_start_times_seconds: starts,
    character_end_times_seconds: ends } = alignment ?? {};
  if (!Array.isArray(characters) || !Array.isArray(starts) || !Array.isArray(ends) ||
      characters.length !== starts.length || characters.length !== ends.length) return [];

  const words = [];
  let text = '';
  let first = 0;
  let last = 0;
  const flush = () => {
    if (text) words.push({ text, start: starts[first], end: ends[last] });
    text = '';
  };
  for (const [i, character] of characters.entries()) {
    if (typeof character !== 'string' || !Number.isFinite(starts[i]) ||
        !Number.isFinite(ends[i]) || starts[i] < 0 || ends[i] < starts[i] ||
        (i > 0 && (starts[i] < starts[i - 1] || ends[i] < ends[i - 1]))) return [];
    if (/^\s+$/.test(character)) {
      flush();
    } else if (character) {
      if (!text) first = i;
      text += character;
      last = i;
    }
  }
  flush();
  return readTimedWords(words);
}

function normalizeWord(text) {
  return text.normalize('NFC').toLowerCase().replace(/^\p{P}+|\p{P}+$/gu, '');
}

function narrationWords(text) {
  return String(text ?? '').replace(/\[[^\]]*\]/g, ' ').trim().split(/\s+/).filter(Boolean);
}

function matchNarrationTiming(narration, timing, duration) {
  const displayed = narrationWords(narration);
  const spoken = readTimedWords(timing, duration);
  if (!displayed.length || spoken.length !== displayed.length ||
      displayed.some((text, index) => normalizeWord(text) !== normalizeWord(spoken[index].text))) return [];
  return spoken.map((word, index) => ({ ...word, text: displayed[index] }));
}

function findNarrationEmphasis(narration, candidates) {
  const words = narrationWords(narration).map(normalizeWord).filter(Boolean);
  if (!Array.isArray(candidates)) return [];
  return candidates.filter(candidate => {
    if (typeof candidate !== 'string' || !candidate.trim()) return false;
    const phrase = candidate.trim().split(/\s+/).map(normalizeWord).filter(Boolean);
    return phrase.length && words.some((_, start) =>
      phrase.every((word, offset) => words[start + offset] === word));
  });
}

function requireProductionEmphasis(scenes) {
  if (!scenes.some(scene =>
    findNarrationEmphasis(scene.voiceoverText, scene.voiceDirection?.emphasisPhrases).length)) {
    throw Object.assign(new Error('Keyword Highlight requires applicable emphasis in the finalized narration'), {
      code: 'SUBTITLE_KEYWORDS_UNAVAILABLE'
    });
  }
}

function highlightKeywordCues(cues, emphasisPhrases) {
  const phrases = (Array.isArray(emphasisPhrases) ? emphasisPhrases : [])
    .filter(phrase => typeof phrase === 'string')
    .map(phrase => phrase.trim().split(/\s+/).map(normalizeWord).filter(Boolean))
    .filter(phrase => phrase.length > 0);
  const tokens = cues.flatMap((cue, cueIndex) => cue.text.trim().split(/\s+/)
    .map((word, index) => ({ word: normalizeWord(word), cueIndex, index }))).filter(token => token.word);
  const result = cues.map(cue => ({ ...cue, highlight: [] }));
  for (let i = 0; i < tokens.length; i++) {
    for (const phrase of phrases) {
      if (!phrase.every((word, offset) => tokens[i + offset]?.word === word)) continue;
      for (const { cueIndex, index } of tokens.slice(i, i + phrase.length)) {
        result[cueIndex].highlight.push(index);
      }
    }
  }
  return result;
}

module.exports = {
  readTimedWords, readAlignmentWords, matchNarrationTiming, findNarrationEmphasis,
  requireProductionEmphasis, highlightKeywordCues
};
