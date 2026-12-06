export const IconTone = {
  Blue: 'blue',
  Plum: 'plum',
  Teal: 'teal',
  Gold: 'gold',
  Amber: 'amber',
  Coral: 'coral',
  Green: 'green',
  Brand: 'brand',
} as const;

export type IconTone = (typeof IconTone)[keyof typeof IconTone];

export const IconSize = {
  Small: 'sm',
  Medium: 'md',
} as const;

export type IconSize = (typeof IconSize)[keyof typeof IconSize];

export const IconMeaning = {
  Article: 'article',
  Page: 'page',
  Product: 'product',
  Appearance: 'appearance',
  Operation: 'operation',
  Theme: 'theme',
  Warning: 'warning',
  OutOfStock: 'outOfStock',
  Delete: 'delete',
  Error: 'error',
  Add: 'add',
  Edit: 'edit',
  Move: 'move',
  PrimaryAction: 'primaryAction',
} as const;

export type IconMeaning = (typeof IconMeaning)[keyof typeof IconMeaning];

export const TONE_BY_MEANING: Readonly<Record<IconMeaning, IconTone>> = {
  [IconMeaning.Article]: IconTone.Blue,
  [IconMeaning.Edit]: IconTone.Blue,
  [IconMeaning.Move]: IconTone.Blue,
  [IconMeaning.Page]: IconTone.Plum,
  [IconMeaning.Appearance]: IconTone.Plum,
  [IconMeaning.Product]: IconTone.Teal,
  [IconMeaning.Operation]: IconTone.Gold,
  [IconMeaning.Theme]: IconTone.Gold,
  [IconMeaning.Warning]: IconTone.Amber,
  [IconMeaning.OutOfStock]: IconTone.Amber,
  [IconMeaning.Delete]: IconTone.Coral,
  [IconMeaning.Error]: IconTone.Coral,
  [IconMeaning.Add]: IconTone.Green,
  [IconMeaning.PrimaryAction]: IconTone.Brand,
};
