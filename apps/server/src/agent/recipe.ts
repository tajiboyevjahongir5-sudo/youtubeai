/**
 * Video type recipes ("how a video of this type is made") and production templates.
 *
 * A template is the editing logic Jpilot applies to clips produced by an AI video provider:
 * how shots are planned and prompted, how the audio bed is built and how the final MP4 is assembled.
 * The recipe holds the admin's teaching; every field listed in FIELD_EFFECTS either drives the
 * pipeline directly, is injected into provider prompts, or is kept as a note for the script stage.
 */

export type TemplateKey = 'rhythm_gameplay' | 'asmr_process' | 'narrated_explainer';
export type Directive = 'note' | 'no_camera_change' | 'hold_shot' | 'emphasize_sound' | 'avoid' | 'good';
export type AudioSource = 'native' | 'music_library' | 'sfx_library' | 'none';
export type CameraMode = 'static' | 'tracking' | 'slow_push' | 'handheld' | 'punch_zoom';
export type Transition = 'cut' | 'crossfade' | 'flash';

export interface Annotation {
  id: string;
  source: 'sample' | 'test_render' | 'manual';
  assetId?: string | null;
  runId?: string | null;
  t?: number | null;
  directive: Directive;
  note: string;
}

export interface Recipe {
  format: { label: string; aspect: '9:16' | '16:9'; platform: 'youtube_shorts' | 'youtube' };
  durationSeconds: number;
  models: { economy: string | null; premium: string | null };
  voiceover: { enabled: boolean; voice: string; rate: string; pitch: string; styleLabel: string };
  audio: { source: AudioSource; keepNativeAudio: boolean; levels: { speech: number; sfx: number; music: number }; loudnessLufs: number; notes: string };
  camera: { mode: CameraMode; notes: string };
  editing: { minShotSeconds: number; maxShotSeconds: number; transitions: Transition; subtitles: boolean; continuity: boolean; beatSync: boolean; notes: string };
  script: { structure: string[]; notes: string };
  prompt: { subject: string; style: string; negative: string };
  trendRules: { keywords: string[]; excludeKeywords: string[]; lookbackDays: number; minViews: number; maxResults: number; shortsOnly: boolean; notes: string };
  ideaSpace: Record<string, string[]>;
  quality: { criteria: string[]; maxBeatOffsetMs: number; minBeatAlignedShare: number; minMotionAudioCorrelation: number };
  guidance: { good: string; avoid: string; sources: string[] };
  annotations: Annotation[];
  publish: { titleTemplate: string; descriptionTemplate: string; tags: string[]; categoryId: string; madeForKids: boolean };
}

export interface TemplateManifest {
  key: TemplateKey;
  label: string;
  description: string;
  duration: { min: number; max: number };
  aspects: Array<'9:16' | '16:9'>;
  voiceover: 'optional' | 'required' | 'unsupported';
  audioSources: AudioSource[];
  cameraModes: CameraMode[];
  transitions: Transition[];
  subtitles: boolean;
  beatSync: boolean;
  directives: Directive[];
  ideaSpaceKeys: string[];
  scriptFields: string[];
}

export const FIELD_EFFECTS: Record<string, { effect: 'pipeline' | 'prompt' | 'note'; label: string }> = {
  durationSeconds: { effect: 'pipeline', label: 'Shot rejasi, budjet hisobi va yakuniy montaj uzunligi' },
  models: { effect: 'pipeline', label: 'Qaysi AI video modeli chaqirilishi va narx' },
  'voiceover.enabled': { effect: 'pipeline', label: 'Diktor (TTS) bosqichi bajariladi yoki o‘tkazib yuboriladi' },
  'audio.source': { effect: 'pipeline', label: 'Ovoz manbai: model ovozi, trek kutubxonasi yoki SFX' },
  'camera.mode': { effect: 'prompt', label: 'Har bir shot promptiga kamera ko‘rsatmasi qo‘shiladi' },
  'editing.transitions': { effect: 'pipeline', label: 'Montajdagi o‘tish turi' },
  'editing.beatSync': { effect: 'pipeline', label: 'Kesishlar va harakat zarbalari musiqa zarbasiga moslanadi' },
  'editing.continuity': { effect: 'pipeline', label: 'Oldingi shotning oxirgi kadri keyingi shotga boshlang‘ich kadr bo‘ladi' },
  'prompt.subject': { effect: 'prompt', label: 'Asosiy obyekt/jarayon tavsifi' },
  'prompt.style': { effect: 'prompt', label: 'Vizual uslub' },
  'prompt.negative': { effect: 'prompt', label: 'Model negative promptiga yuboriladi' },
  'guidance.avoid': { effect: 'prompt', label: '“Nimadan qochish” negative promptga qo‘shiladi' },
  'guidance.good': { effect: 'prompt', label: '“Yaxshi natija” uslub qismiga qo‘shiladi' },
  'guidance.sources': { effect: 'note', label: 'Manbalar ro‘yxati (ssenariy eslatmasi, avtomatik ta’sir qilmaydi)' },
  trendRules: { effect: 'pipeline', label: 'YouTube trend qidiruvi so‘rovlari' },
  'quality': { effect: 'pipeline', label: 'Sifat tekshiruvi chegaralari' },
  annotations: { effect: 'pipeline', label: 'Vaqtli izohlar: shot chegaralari, prompt va ovoz aralashmasiga ta’sir qiladi' },
};

const DIRECTIVE_LABEL: Record<Directive, string> = {
  note: 'Eslatma',
  no_camera_change: 'Kamera almashmasin',
  hold_shot: 'Kadrni ushlab tur',
  emphasize_sound: 'Ovozni kuchaytir',
  avoid: 'Bundan qoch',
  good: 'Yaxshi namuna',
};

export const TEMPLATES: Record<TemplateKey, TemplateManifest> = {
  rhythm_gameplay: {
    key: 'rhythm_gameplay',
    label: 'Ritmli gameplay montaji',
    description: 'AI model sakrayotgan to‘p va platformalar kliplarini yaratadi. Jpilot ruxsatli/original trekning zarbalarini aniqlaydi, kesish va harakat zarbalarini musiqaga moslab montaj qiladi.',
    duration: { min: 10, max: 60 },
    aspects: ['9:16'],
    voiceover: 'optional',
    audioSources: ['music_library'],
    cameraModes: ['tracking', 'static'],
    transitions: ['cut', 'flash'],
    subtitles: false,
    beatSync: true,
    directives: ['note', 'no_camera_change', 'emphasize_sound', 'avoid', 'good'],
    ideaSpaceKeys: ['themes', 'environments', 'ballStyles', 'moods'],
    scriptFields: ['trek', 'BPM va zarba vaqtlari', 'yo‘lak (platformalar ketma-ketligi)', 'qiyinlik bosqichlari', 'shotlar va promptlar'],
  },
  asmr_process: {
    key: 'asmr_process',
    label: 'ASMR jarayon montaji',
    description: 'AI model bitta konkret qoniqarli jarayonni (masalan, kinetik qumni kesish) makro kliplarda yaratadi. Jpilot material, asbob va harakatni barcha shotlarda bir xil saqlaydi, ovoz va harakat mosligini tekshiradi.',
    duration: { min: 10, max: 60 },
    aspects: ['9:16'],
    voiceover: 'optional',
    audioSources: ['native', 'sfx_library', 'none'],
    cameraModes: ['static', 'slow_push', 'handheld'],
    transitions: ['cut', 'crossfade'],
    subtitles: false,
    beatSync: false,
    directives: ['note', 'no_camera_change', 'hold_shot', 'emphasize_sound', 'avoid', 'good'],
    ideaSpaceKeys: ['materials', 'palettes', 'tools', 'actions', 'surfaces', 'results'],
    scriptFields: ['material', 'asbob', 'harakat', 'kamera', 'tovush', 'davomiylik', 'shotlar va promptlar'],
  },
  narrated_explainer: {
    key: 'narrated_explainer',
    label: 'Diktorli texnologiya Shorts',
    description: 'Boshlovchi (Alex) bilan texnologiya videolari: diktor matni, AI b-roll kliplar, subtitrlar, flash o‘tishlar.',
    duration: { min: 20, max: 60 },
    aspects: ['9:16'],
    voiceover: 'required',
    audioSources: ['music_library', 'none'],
    cameraModes: ['punch_zoom', 'slow_push', 'static'],
    transitions: ['flash', 'cut'],
    subtitles: true,
    beatSync: false,
    directives: ['note', 'no_camera_change', 'avoid', 'good'],
    ideaSpaceKeys: ['angles'],
    scriptFields: ['hook (0-3 s)', 'bo‘limlar', 'CTA savol', 'subtitrlar', 'b-roll promptlari'],
  },
};

export interface ValidationIssue {
  path: string;
  level: 'error' | 'warning';
  message: string;
}

export interface ModelProfileLike {
  id: string;
  label: string;
  provider: string;
  tier: string;
  durations: number[];
  aspectRatios: string[];
  nativeAudio: boolean;
  supportsImageInput: boolean;
  pricePerSecondUsd: number;
  enabled: boolean;
}

export interface ValidationContext {
  models: Record<string, ModelProfileLike>;
  musicTrackCount: number;
  sfxCount: number;
  providerConfigured: (provider: string) => boolean;
  ttsAvailable: boolean;
}

export function planGeneratedSeconds(recipe: Recipe, model: ModelProfileLike | undefined): number {
  // Shots are generated at an allowed model length and trimmed; the sum of generated seconds is billed.
  if (!model) return recipe.durationSeconds;
  const shots = planShotLengths(recipe, model.durations);
  return shots.reduce((sum, s) => sum + s.generate, 0);
}

/** Splits the target duration into shots that fit the model's allowed clip lengths. */
export function planShotLengths(recipe: Recipe, allowed: number[]): Array<{ use: number; generate: number }> {
  const sorted = [...(allowed.length ? allowed : [5])].sort((a, b) => a - b);
  const maxLen = Math.max(sorted[0], Math.min(recipe.editing.maxShotSeconds || sorted[sorted.length - 1], sorted[sorted.length - 1]));
  const minLen = Math.max(1, Math.min(recipe.editing.minShotSeconds || 2, maxLen));
  let remaining = recipe.durationSeconds;
  const out: Array<{ use: number; generate: number }> = [];
  while (remaining > 0.01 && out.length < 40) {
    let use = Math.min(maxLen, remaining);
    if (remaining - use > 0 && remaining - use < minLen) use = Math.max(minLen, remaining - minLen);
    const generate = sorted.find((d) => d >= use) ?? sorted[sorted.length - 1];
    out.push({ use: Math.round(use * 100) / 100, generate });
    remaining -= use;
  }
  return out;
}

export function estimateCostUsd(recipe: Recipe, model: ModelProfileLike | undefined): number {
  if (!model) return 0;
  return Math.round(planGeneratedSeconds(recipe, model) * model.pricePerSecondUsd * 100) / 100;
}

export function validateRecipe(template: TemplateKey, recipe: Recipe, ctx: ValidationContext): ValidationIssue[] {
  const m = TEMPLATES[template];
  const issues: ValidationIssue[] = [];
  const err = (path: string, message: string) => issues.push({ path, level: 'error', message });
  const warn = (path: string, message: string) => issues.push({ path, level: 'warning', message });
  if (!m) return [{ path: 'template', level: 'error', message: `Noma’lum montaj shabloni: ${template}` }];

  if (!(recipe.durationSeconds >= m.duration.min && recipe.durationSeconds <= m.duration.max)) {
    err('durationSeconds', `Davomiylik ${m.duration.min}–${m.duration.max} soniya oralig‘ida bo‘lishi kerak (hozir ${recipe.durationSeconds}).`);
  }
  if (!m.aspects.includes(recipe.format.aspect)) err('format.aspect', `${m.label} faqat ${m.aspects.join(', ')} formatini qo‘llaydi.`);

  if (recipe.voiceover.enabled && m.voiceover === 'unsupported') err('voiceover.enabled', 'Bu shablon diktor ovozini qo‘llab-quvvatlamaydi. Diktorni o‘chiring.');
  if (!recipe.voiceover.enabled && m.voiceover === 'required') err('voiceover.enabled', 'Bu shablon diktorsiz ishlamaydi (matn diktor orqali yetkaziladi).');
  if (recipe.voiceover.enabled && !ctx.ttsAvailable) warn('voiceover.enabled', 'Nutq sintezi (edge-tts) serverda topilmadi: diktorli sinov “voiceover” bosqichida to‘xtaydi.');

  if (!m.audioSources.includes(recipe.audio.source)) err('audio.source', `${m.label} uchun ovoz manbai ${m.audioSources.join(' / ')} bo‘lishi mumkin.`);
  if (recipe.audio.source === 'music_library' && ctx.musicTrackCount === 0) err('audio.source', 'Trek kutubxonasi bo‘sh: foydalanish huquqi bor yoki original trek yuklang (Namuna va fayllar bo‘limi).');
  if (recipe.audio.source === 'sfx_library' && ctx.sfxCount === 0) err('audio.source', 'SFX kutubxonasi bo‘sh: ruxsatli tovush effektlarini yuklang yoki boshqa ovoz manbasini tanlang.');
  if (!m.cameraModes.includes(recipe.camera.mode)) err('camera.mode', `Kamera rejimi “${recipe.camera.mode}” bu shablonda yo‘q (${m.cameraModes.join(', ')}).`);
  if (!m.transitions.includes(recipe.editing.transitions)) err('editing.transitions', `O‘tish turi “${recipe.editing.transitions}” qo‘llanmaydi (${m.transitions.join(', ')}).`);
  if (recipe.editing.subtitles && !m.subtitles) err('editing.subtitles', 'Bu shablonda subtitr yo‘q (diktor matni yo‘q). Subtitrni o‘chiring.');
  if (recipe.editing.beatSync && !m.beatSync) err('editing.beatSync', 'Ritmga moslash faqat musiqa trekli shablonlarda ishlaydi.');
  if (recipe.editing.minShotSeconds > recipe.editing.maxShotSeconds) err('editing.minShotSeconds', 'Minimal shot uzunligi maksimaldan katta bo‘lmasin.');

  const tiers: Array<'economy' | 'premium'> = ['economy', 'premium'];
  for (const tier of tiers) {
    const id = recipe.models[tier];
    const path = `models.${tier}`;
    if (!id) {
      if (tier === 'economy') err(path, 'Tejamkor tarif uchun AI video modeli tanlanmagan.');
      continue;
    }
    const model = ctx.models[id];
    if (!model) { err(path, `Model profili topilmadi: ${id}`); continue; }
    if (!model.enabled) err(path, `“${model.label}” modeli o‘chirilgan.`);
    if (!model.aspectRatios.includes(recipe.format.aspect)) err(path, `“${model.label}” ${recipe.format.aspect} formatini qo‘llamaydi.`);
    if (recipe.audio.source === 'native' && !model.nativeAudio) err(path, `“${model.label}” ovoz yaratmaydi — ovoz manbasini “SFX kutubxonasi” qiling yoki ovozli model tanlang.`);
    if (recipe.editing.continuity && !model.supportsImageInput) warn(path, `“${model.label}” rasmdan video qilmaydi: shotlar orasidagi davomiylik faqat prompt orqali saqlanadi.`);
    if (!ctx.providerConfigured(model.provider)) warn(path, `“${model.label}” provayderi sozlanmagan (${model.provider} kaliti yo‘q): sinov “clips” bosqichida to‘xtaydi.`);
    const shortest = Math.min(...model.durations);
    if (recipe.editing.maxShotSeconds < shortest) warn('editing.maxShotSeconds', `“${model.label}” eng qisqa klipi ${shortest} s: ortiqcha qism kesib tashlanadi, lekin to‘lov to‘liq klip uchun.`);
  }

  for (const a of recipe.annotations || []) {
    if (!m.directives.includes(a.directive)) {
      warn(`annotations.${a.id}`, `“${DIRECTIVE_LABEL[a.directive] || a.directive}” ko‘rsatmasi bu shablonda avtomatik bajarilmaydi — faqat ssenariy eslatmasi bo‘lib qoladi.`);
    }
    if (a.t != null && (a.t < 0 || a.t > recipe.durationSeconds)) {
      warn(`annotations.${a.id}`, `${formatTc(a.t)} video davomiyligidan (${recipe.durationSeconds} s) tashqarida.`);
    }
    if ((a.directive === 'no_camera_change' || a.directive === 'hold_shot' || a.directive === 'emphasize_sound') && a.t == null) {
      err(`annotations.${a.id}`, `“${DIRECTIVE_LABEL[a.directive]}” uchun vaqt (masalan 00:08) ko‘rsatilishi shart.`);
    }
  }
  if (!recipe.trendRules.keywords.length) warn('trendRules.keywords', 'Trend kalit so‘zlari bo‘sh: g‘oyalar faqat retsept va kanal tarixiga tayanadi.');
  if (!recipe.publish.titleTemplate.trim()) err('publish.titleTemplate', 'Sarlavha shabloni bo‘sh bo‘lmasin.');
  if (recipe.quality.maxBeatOffsetMs < 10 || recipe.quality.maxBeatOffsetMs > 250) err('quality.maxBeatOffsetMs', 'Zarba aniqligi chegarasi 10–250 ms oralig‘ida bo‘lsin.');
  return issues;
}

export function formatTc(t: number): string {
  const s = Math.max(0, Math.round(t));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function parseTc(value: string): number | null {
  const m = /^(\d{1,2}):(\d{2})(?:\.(\d+))?$/.exec((value || '').trim());
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]) + (m[3] ? Number(`0.${m[3]}`) : 0);
}

/** Merge a partial recipe from the admin form onto a base recipe (deep for plain objects). */
export function mergeRecipe(base: Recipe, patch: any): Recipe {
  const out: any = Array.isArray(base) ? [...(base as any)] : { ...base };
  if (!patch || typeof patch !== 'object') return out;
  for (const [k, v] of Object.entries(patch)) {
    const cur = (base as any)[k];
    if (v && typeof v === 'object' && !Array.isArray(v) && cur && typeof cur === 'object' && !Array.isArray(cur)) {
      out[k] = mergeRecipe(cur, v);
    } else if (v !== undefined) {
      out[k] = v;
    }
  }
  return out as Recipe;
}

export function baseRecipe(): Recipe {
  return {
    format: { label: '30 soniyali 9:16 Shorts', aspect: '9:16', platform: 'youtube_shorts' },
    durationSeconds: 30,
    models: { economy: null, premium: null },
    voiceover: { enabled: false, voice: 'en-US-AnaNeural', rate: '-5%', pitch: '+0Hz', styleLabel: 'Diktorsiz' },
    audio: { source: 'none', keepNativeAudio: true, levels: { speech: 0.88, sfx: 0.8, music: 0.6 }, loudnessLufs: -14, notes: '' },
    camera: { mode: 'static', notes: '' },
    editing: { minShotSeconds: 3, maxShotSeconds: 8, transitions: 'cut', subtitles: false, continuity: true, beatSync: false, notes: '' },
    script: { structure: [], notes: '' },
    prompt: { subject: '', style: '', negative: 'text, watermark, logo, subtitles, blurry, distorted hands, extra fingers' },
    trendRules: { keywords: [], excludeKeywords: [], lookbackDays: 14, minViews: 50000, maxResults: 15, shortsOnly: true, notes: '' },
    ideaSpace: {},
    quality: { criteria: [], maxBeatOffsetMs: 70, minBeatAlignedShare: 0.6, minMotionAudioCorrelation: 0.2 },
    guidance: { good: '', avoid: '', sources: [] },
    annotations: [],
    publish: { titleTemplate: '{topic}', descriptionTemplate: '{summary}\n\n#shorts', tags: ['shorts'], categoryId: '24', madeForKids: false },
  };
}
