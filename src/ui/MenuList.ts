/** Lista seleccionable con teclado (W/S, flechas, Enter) y ratón. */
import Phaser from 'phaser';
import { uiText, UI_COLORS } from './theme';

export interface MenuItem {
  label: () => string;
  activate?: () => void;
  adjust?: (direction: 1 | -1) => void;
}

export class MenuList {
  readonly container: Phaser.GameObjects.Container;
  private readonly texts: Phaser.GameObjects.Text[];
  /** Rombos dibujados (no glifos): el marcador no depende de las fuentes del sistema. */
  private readonly marker: Phaser.GameObjects.Graphics;
  private selected = 0;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    private readonly items: readonly MenuItem[],
    spacing = 36,
    size = 20,
  ) {
    this.texts = items.map((item, index) => {
      const text = uiText(scene, 0, index * spacing, item.label(), size).setOrigin(0.5);
      text.setInteractive({ useHandCursor: true });
      text.on('pointerover', () => this.select(index));
      text.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
        this.select(index);
        const current = this.items[index]!;
        if (current.adjust && !current.activate) {
          const bounds = text.getBounds();
          this.adjust(pointer.x < bounds.centerX ? -1 : 1);
        } else {
          this.activate();
        }
      });
      return text;
    });
    this.marker = scene.add.graphics();
    this.container = scene.add.container(x, y, [...this.texts, this.marker]);
    this.refresh();
  }

  get visible(): boolean {
    return this.container.visible;
  }

  setVisible(visible: boolean): void {
    this.container.setVisible(visible);
    for (const text of this.texts) {
      if (visible) text.setInteractive({ useHandCursor: true });
      else text.disableInteractive();
    }
    if (visible) this.refresh();
  }

  select(index: number): void {
    this.selected = (index + this.items.length) % this.items.length;
    this.refresh();
  }

  adjust(direction: 1 | -1): void {
    this.items[this.selected]?.adjust?.(direction);
    this.refresh();
  }

  activate(): void {
    const item = this.items[this.selected];
    if (!item) return;
    if (item.activate) item.activate();
    else item.adjust?.(1);
    this.refresh();
  }

  /** Devuelve true si la tecla era de navegación. */
  handleKey(code: string): boolean {
    if (!this.visible) return false;
    switch (code) {
      case 'ArrowUp':
      case 'KeyW':
        this.select(this.selected - 1);
        return true;
      case 'ArrowDown':
      case 'KeyS':
        this.select(this.selected + 1);
        return true;
      case 'ArrowLeft':
      case 'KeyA':
        this.adjust(-1);
        return true;
      case 'ArrowRight':
      case 'KeyD':
        this.adjust(1);
        return true;
      case 'Enter':
      case 'NumpadEnter':
      case 'Space':
        this.activate();
        return true;
      default:
        return false;
    }
  }

  refresh(): void {
    this.texts.forEach((text, index) => {
      text.setText(this.items[index]!.label());
      text.setColor(index === this.selected ? UI_COLORS.accent : UI_COLORS.text);
    });
    const current = this.texts[this.selected];
    this.marker.clear();
    if (!current) return;
    this.marker.fillStyle(0xe0b86a, 1);
    for (const side of [-1, 1]) {
      const x = side * (current.width / 2 + 16);
      const { y } = current;
      this.marker.fillPoints(
        [new Phaser.Math.Vector2(x - 6, y), new Phaser.Math.Vector2(x, y - 6), new Phaser.Math.Vector2(x + 6, y), new Phaser.Math.Vector2(x, y + 6)],
        true,
      );
    }
  }
}
