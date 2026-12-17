/** Konstanta durasi dan kurva transisi konsol Velvet Crimson (satuan milidetik). */
export const MOTION_MS = {
  press: 100,
  hover: 150,
  dropdown: 180,
  tooltip: 140,
  modal: 240,
  sheet: 300,
  page: 240,
  carousel: 420,
  flip: 560,
  reveal: 1200,
} as const

export const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)'
export const EASE_SOFT = 'cubic-bezier(0.215, 0.61, 0.355, 1)'
