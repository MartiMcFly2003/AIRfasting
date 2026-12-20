import type { ISODate, PhaseBlockName } from "@/lib/calendar";

/**
 * What to eat in each phase, and the words that need explaining.
 *
 * This lives in code rather than in the `content` table because it is structured — three food
 * groups per phase, each a list — and that table is flat key-to-text. It is also type-checked
 * here: a phase missing a group fails the build instead of rendering an empty line to somebody
 * halfway through their cycle. The text is still only text, so changing a food is a one-line
 * edit; what it is not is editable without a deploy. An admin screen would change that, and is
 * a separate piece of work.
 *
 * Spelling is "estrogen" throughout, on Divya's instruction.
 */

export type GlossaryTerm = "ketobiome" | "three_ps";

/**
 * Words the panel never uses and the full tip explains on tap.
 *
 * Ketobiome is Divya's own coinage — ketogenic plus microbiome-supportive — so it cannot be
 * guessed from context, and a made-up word in the first line somebody reads is a reason to stop
 * reading. The short line stays plain and the vocabulary waits until they have asked for more.
 */
export const GLOSSARY: Record<GlossaryTerm, { title: string; lines: string[] }> = {
  ketobiome: {
    title: "Ketobiome",
    lines: [
      "Low carb, ketogenic foods that also feed your gut microbiome. Clean energy, a clear mind and a happy gut.",
    ],
  },
  three_ps: {
    title: "The three Ps: feed your gut",
    lines: [
      "Probiotics: good bacteria. Sauerkraut, kimchi, coconut yoghurt.",
      "Prebiotics: fibre that feeds them. Onion, garlic, leek, asparagus.",
      "Polyphenols: plant compounds that protect your cells. Berries, olive oil, green tea, 85% dark chocolate, herbs and spices.",
    ],
  },
};

export interface PhaseFood {
  /** Names the three groups below, in their order, and opens the panel line. */
  lead: string;
  /**
   * One list per group, in the order `lead` names them. Exactly one food is drawn from each per
   * day, which is what keeps a day's suggestion a meal rather than three nuts.
   */
  groups: string[][];
  /** Seed cycling, fixed within a phase, so it closes every panel line unchanged. */
  seeds: string;
  /** The full tip, behind "Tap for more". `[[term|words]]` marks a glossary word. */
  more: { intro: string[]; bullets: string[] };
}

export const PHASE_FOOD: Record<PhaseBlockName, PhaseFood> = {
  inhale: {
    lead: "Healthy fats, greens and protein",
    groups: [
      ["avocado", "olive oil", "ghee", "sauerkraut", "coconut yoghurt"],
      ["spinach", "rocket", "asparagus", "zucchini", "mushrooms"],
      ["eggs or tofu", "salmon or hemp seeds", "sardines or tempeh"],
    ],
    seeds: "Flax + pumpkin seeds",
    more: {
      intro: [
        "Estrogen is rising, and it thrives when blood sugar stays low and steady.",
        "It's your [[ketobiome|Ketobiome]] time: keep blood sugar low and feed your gut.",
      ],
      bullets: [
        "Eat: healthy fats like avocado and olive oil, leafy greens, and eggs, salmon or tempeh.",
        "Feed your gut the [[three_ps|three Ps]].",
        "Seeds: 1 tbsp each of flax and pumpkin, daily.",
        "Fasting: your best window for longer Air fasts.",
      ],
    },
  },
  bloom: {
    lead: "Cruciferous veg, natural carbs and protein",
    groups: [
      ["broccoli", "cauliflower", "cabbage", "kale", "Brussels sprouts", "green beans", "broccoli sprouts"],
      ["quinoa", "blueberries", "raspberries"],
      ["salmon or chickpeas", "sardines or black beans", "fish or green peas"],
    ],
    seeds: "Flax + pumpkin seeds",
    more: {
      intro: [
        "Estrogen peaks, you glow, and progesterone starts to rise as you ovulate.",
        "Natural carbs gently lift blood sugar to support rising progesterone.",
      ],
      bullets: [
        "Fibre and cruciferous veg, like broccoli and cabbage, help your body clear extra estrogen.",
        "Add natural carbs: quinoa, blueberries, raspberries.",
        "Protein: at every meal, like salmon, sardines or chickpeas.",
        "Fasting: gentle, up to 12 hours Air or 15 hours water.",
      ],
    },
  },
  radiate: {
    lead: "Nuts, fermented veg and protein",
    groups: [
      ["walnuts", "almonds", "macadamias", "Brazil nuts", "coconut oil", "olives"],
      ["kimchi", "pickles", "cucumber", "celery"],
      ["chicken or edamame", "tuna or peanuts", "beef or tempeh"],
    ],
    seeds: "Sesame + sunflower seeds",
    more: {
      intro: [
        "Back in your [[ketobiome|Ketobiome]] time. A second estrogen rise makes this a great window to fast, keep blood sugar low and build metabolic flexibility.",
      ],
      bullets: [
        "Eat: healthy fats like walnuts and olives, fresh veg like cucumber and celery, and chicken, tuna or edamame.",
        "Feed your gut the [[three_ps|three Ps]], plus kimchi or pickles.",
        "Seeds: switch to 1 tbsp each of sesame and sunflower, daily.",
        "Fasting: another great window for a longer Air fast.",
      ],
    },
  },
  exhale: {
    lead: "Root veg, fruit and protein",
    groups: [
      ["sweet potato", "potatoes", "pumpkin", "beetroot", "carrot", "wild rice"],
      ["pineapple", "mango", "bananas", "oranges"],
      ["beef or lentils", "lamb or kidney beans", "mussels or white beans"],
    ],
    seeds: "Sesame + sunflower seeds",
    more: {
      intro: [
        "Progesterone rises. It needs more glucose and calm, and stress works against it.",
        "Time to nourish, not restrict.",
      ],
      bullets: [
        "Eat: root veg, complex carbs and fruit, like sweet potato, wild rice and pineapple.",
        "Protein: at every meal, like beef, lamb or lentils.",
        "Ease cravings: dark leafy greens, dark chocolate.",
        "Fasting: none this week.",
      ],
    },
  },
};

/**
 * The food this group offers on this date.
 *
 * Chosen by the date rather than at random, so the suggestion holds still for a day: the same
 * on the server and in the browser, the same when she reopens the app at lunchtime, and the
 * same on her phone as on her laptop. A random pick would re-roll on every render and change
 * under her while she read it.
 *
 * The groups are offset against each other so three short lists cannot march in step and repeat
 * the same trio every few days.
 */
function pickForDay(options: string[], date: ISODate, groupIndex: number): string {
  const dayNumber = Math.floor(Date.parse(`${date}T00:00:00Z`) / 86_400_000);
  const shifted = dayNumber + groupIndex * 7;
  const index = ((shifted % options.length) + options.length) % options.length;
  return options[index];
}

/** The one line the panel shows: the groups named, a food from each, and the seeds. */
export function foodPanelLine(block: PhaseBlockName, date: ISODate): string {
  const food = PHASE_FOOD[block];
  const picks = food.groups.map((group, i) => pickForDay(group, date, i));
  return `${food.lead}, like ${picks.join(", ")}. ${food.seeds}.`;
}

export type TipSegment = { text: string; term?: GlossaryTerm };

/**
 * Splits a tip line into plain text and glossary words.
 *
 * The content keeps its own markers (`[[term|words]]`) so a line stays one readable string in
 * the data above rather than an array of fragments nobody can proofread.
 */
export function parseTipLine(line: string): TipSegment[] {
  const segments: TipSegment[] = [];
  const pattern = /\[\[(\w+)\|([^\]]+)\]\]/g;
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(line)) !== null) {
    if (match.index > last) segments.push({ text: line.slice(last, match.index) });
    segments.push({ text: match[2], term: match[1] as GlossaryTerm });
    last = match.index + match[0].length;
  }
  if (last < line.length) segments.push({ text: line.slice(last) });
  return segments;
}
