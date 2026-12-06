import { prepareBodyForPlacement } from '@/shared/lib/mergeBodyForHaravan';
import {
  orderedPositions,
  paragraphNumberOf,
  paragraphSlots,
  POSITION_END,
  POSITION_START,
} from '@/shared/lib/paragraphSlots';
import type { WidgetBlockRow } from '@/shared/types/widget';

export interface OutlineBlock {
  block: WidgetBlockRow;
  ordinal: number;
}

export interface OutlineParagraph {
  n: number;
  position: string;
  excerpt: string;
  blocks: OutlineBlock[];
}

export interface OutlineModel {
  start: OutlineBlock[];
  paragraphs: OutlineParagraph[];
  end: OutlineBlock[];
}

export const StepDirection = { Up: 'up', Down: 'down' } as const;

export type StepDirection = (typeof StepDirection)[keyof typeof StepDirection];

function compareInSlot(a: OutlineBlock, b: OutlineBlock): number {
  return (a.block.block_index ?? 0) - (b.block.block_index ?? 0) || a.ordinal - b.ordinal;
}

export function buildOutlineModel(bodyHtml: string, blocks: readonly WidgetBlockRow[]): OutlineModel {
  const prepared = prepareBodyForPlacement(bodyHtml ?? '');
  const valid = new Set(orderedPositions(prepared));
  const bySlot = new Map<string, OutlineBlock[]>();
  blocks.forEach((block, index) => {
    const position = valid.has(block.position) ? block.position : POSITION_END;
    const group = bySlot.get(position) ?? [];
    group.push({ block, ordinal: index + 1 });
    bySlot.set(position, group);
  });
  const slotBlocks = (position: string): OutlineBlock[] => (bySlot.get(position) ?? []).sort(compareInSlot);
  return {
    start: slotBlocks(POSITION_START),
    paragraphs: paragraphSlots(prepared).map((slot) => ({
      n: slot.n,
      position: slot.position,
      excerpt: slot.excerpt,
      blocks: slotBlocks(slot.position),
    })),
    end: slotBlocks(POSITION_END),
  };
}

export function stepBlockPosition(order: readonly string[], current: string, direction: StepDirection): string | null {
  if (order.length === 0) return null;
  const index = order.indexOf(current);
  const from = index < 0 ? order.length - 1 : index;
  const step = direction === StepDirection.Up ? -1 : 1;
  return order[Math.min(order.length - 1, Math.max(0, from + step))] ?? null;
}

export function positionLabel(position: string): string {
  if (position === POSITION_START) return 'Đầu bài';
  const n = paragraphNumberOf(position);
  return n != null ? `Sau đoạn ${n}` : 'Cuối bài';
}

export function outOfStockCount(block: WidgetBlockRow): number {
  return block.products_cache.filter((product) => product.available === false).length;
}
