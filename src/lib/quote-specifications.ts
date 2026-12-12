import { cleanText } from "./quote-workflow";

type Field = {
  name: string;
  label: string;
  options?: readonly string[];
  placeholder?: string;
  optional?: boolean;
};
type Profile = { label?: string; minimum: number; fields: readonly Field[] };
export type QuoteSpecification = { label: string; value: string };

const sides = ["1 side", "2 sides"];
const yesNo = ["Yes", "No"];
const printing = { name: "printing", label: "Printing", options: sides };
const lamination = { name: "lamination", label: "Lamination", options: sides };
const size = { name: "size", label: "Size", placeholder: "e.g. A4" };
const paper = { name: "paper", label: "Paper" };
const pagesSet = { name: "pagesSet", label: "Pages / set", options: ["Single", "Duplicate", "Replicate"] };

const visitingCards = [
  { label: "Standard 300 GSM", minimum: 1000, fields: [printing, lamination] },
  { label: "Regular", minimum: 100, fields: [printing, { name: "roundCut", label: "Round cut", options: yesNo }] },
  { label: "350 GSM", minimum: 1000, fields: [printing, lamination] },
  {
    label: "500 GSM", minimum: 500,
    fields: [
      printing, lamination,
      { name: "dieCutting", label: "Die cutting", options: yesNo },
      { name: "dieShape", label: "Die shape", optional: true },
      { name: "uvFoil", label: "UV / foil", options: yesNo },
    ],
  },
] satisfies Profile[];

const paperProducts = [{ minimum: 1, fields: [paper, size, pagesSet] }];
const profiles: Record<string, readonly Profile[]> = {
  "standard-visiting-cards": visitingCards,
  "die-cut-visiting-cards": [visitingCards[3]],
  "garment-tags": [{
    minimum: 2000,
    fields: [
      printing,
      { ...size, label: "Size (mm)", placeholder: "e.g. 40 × 60" },
      { ...lamination, options: yesNo },
      { name: "corner", label: "Corner", options: ["Round", "Straight"] },
    ],
  }],
  "stickers-labels": [{
    minimum: 1,
    fields: [
      { ...paper, label: "Material", options: ["Paper", "Vinyl", "Transparent"] },
      { name: "cutting", label: "Cutting", options: ["Straight", "Round", "Die cut"] },
    ],
  }],
  "bill-books-challans": paperProducts,
  "pamphlets-leaflets": paperProducts,
  letterheads: [{ minimum: 1, fields: [{ ...paper, options: ["Bond paper", "DO paper"] }] }],
  "atm-pouches": [{ minimum: 2000, fields: [{ ...lamination, options: ["Matte", "Glossy"] }] }],
};

export function quoteProfiles(categorySlug: string): readonly Profile[] {
  return Object.hasOwn(profiles, categorySlug) ? profiles[categorySlug] : [];
}

export function validateQuoteSpecifications(categorySlug: string, form: FormData) {
  const available = quoteProfiles(categorySlug);
  const selected = cleanText(form.get("quoteProfile"), 80);
  const profile = available.length > 1 ? available.find(({ label }) => label === selected) : available[0];
  if (available.length && !profile) return { error: "Choose a card type." } as const;

  const quantity = cleanText(form.get("quantity"), 40);
  if (!/^\d{1,6}$/.test(quantity) || Number(quantity) < 1) {
    return { error: "Enter a quantity as a whole number from 1 to 999,999." } as const;
  }
  if (profile && Number(quantity) < profile.minimum) {
    return { error: `Minimum quantity is ${profile.minimum.toLocaleString("en-IN")}.` } as const;
  }

  const specs: QuoteSpecification[] = [];
  if (profile?.label) specs.push({ label: "Card type", value: profile.label });
  for (const field of profile?.fields ?? []) {
    const value = cleanText(form.get(field.name), 80);
    if ((!value && !field.optional) || (value && field.options && !field.options.includes(value))) {
      return { error: `Enter a valid value for ${field.label.toLowerCase()}.` } as const;
    }
    if (value && field.name !== "size" && field.name !== "pagesSet") {
      specs.push({ label: field.label, value });
    }
  }
  return {
    quantity,
    specs,
    size: !profile || profile.fields.some(({ name }) => name === "size") ? cleanText(form.get("size"), 80) : "",
    pagesSet: !profile || profile.fields.some(({ name }) => name === "pagesSet") ? cleanText(form.get("pagesSet"), 40) : "",
  };
}
