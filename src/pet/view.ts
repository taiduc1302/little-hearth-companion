import {
  Assets,
  Container,
  Graphics,
  Matrix,
  Sprite,
  type Texture,
} from "pixi.js";
import type { Spot } from "./behavior";
import { PARTS, partSvg, type PartId } from "./parts";
import { BASE, layout, type Pose } from "./pose";

const IDS = Object.keys(PARTS) as PartId[];

/** Draws the layers at twice their size so they stay sharp on dense screens. */
export async function loadPetTextures(): Promise<Record<PartId, Texture>> {
  const textures = await Promise.all(
    IDS.map((id) =>
      Assets.load<Texture>({
        src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(partSvg(id))}`,
        data: { resolution: 2 },
      }),
    ),
  );
  return Object.fromEntries(IDS.map((id, i) => [id, textures[i]])) as Record<
    PartId,
    Texture
  >;
}

export function createPetView(textures: Record<PartId, Texture>) {
  const shadow = new Graphics()
    .ellipse(0, 0, 112, 23)
    .fill({ color: 0x75644c, alpha: 0.18 });
  const character = new Container();
  character.pivot.set(BASE.x, BASE.y);
  const sprites: Sprite[] = [];
  const matrix = new Matrix();
  return {
    shadow,
    character,
    update(pose: Pose, at: Spot, look: Parameters<typeof layout>[1]) {
      const hop = 1 + pose.dy / 120;
      shadow.position.set(at.x + pose.dx * at.scale, at.y);
      shadow.scale.set(
        at.scale * hop * (1 + (1 - pose.squash) * 0.5),
        at.scale * hop,
      );
      character.position.set(at.x, at.y);
      character.scale.set(at.scale);
      const items = layout(pose, look);
      items.forEach(({ part, at: [a, b, c, d, x, y], alpha }, i) => {
        const [left, top] = PARTS[part].box;
        const sprite = (sprites[i] ??= character.addChild(new Sprite()));
        sprite.texture = textures[part];
        sprite.visible = true;
        sprite.alpha = alpha;
        sprite.setFromMatrix(
          matrix.set(
            a,
            b,
            c,
            d,
            a * left + c * top + x,
            b * left + d * top + y,
          ),
        );
      });
      for (let i = items.length; i < sprites.length; i++)
        sprites[i].visible = false;
    },
  };
}
