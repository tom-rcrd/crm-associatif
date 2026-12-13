/** Choices of a BandSelect (components/band-input.tsx). */
export interface SelectOption { value: string; label: string }
export interface SelectGroup { label: string; options: SelectOption[] }

/** Turns a { value: label } table into options: `toOptions(KINDS)`. */
export const toOptions = (labels: Record<string, string>): SelectOption[] =>
  Object.entries(labels).map(([value, label]) => ({ value, label }))
