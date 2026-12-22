import type Phaser from 'phaser';

export const FONT = 'Georgia, "Times New Roman", serif';
export const UI_COLORS = {
  text: '#e6dcc4',
  muted: '#8d867a',
  accent: '#e0b86a',
  danger: '#d8624f',
} as const;

export function uiText(
  scene: Phaser.Scene,
  x: number,
  y: number,
  value: string,
  size = 16,
  color: string = UI_COLORS.text,
  extra: Phaser.Types.GameObjects.Text.TextStyle = {},
): Phaser.GameObjects.Text {
  return scene.add.text(x, y, value, {
    fontFamily: FONT,
    fontSize: `${size}px`,
    color,
    stroke: '#0b0a0d',
    strokeThickness: 3,
    ...extra,
  });
}

/** Cambiar color o texto redibuja el canvas del Text: solo cuando de verdad cambia. */
export function updateText(text: Phaser.GameObjects.Text, value: string, color?: string): void {
  if (color !== undefined && text.style.color !== color) text.setColor(color);
  if (text.text !== value) text.setText(value);
}
