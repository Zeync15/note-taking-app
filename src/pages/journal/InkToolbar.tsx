import { journal, useStore } from '@/lib/stores';
import { INK_COLORS } from '@/lib/assets';
import { Eraser, Highlighter, Lasso, Pen, Redo, Undo } from '@/components/Icons';
import { inkTools, useInkTools, type InkTool } from './ink';

const TOOLS: { value: InkTool; label: string; Icon: typeof Pen }[] = [
  { value: 'pen', label: 'Pen', Icon: Pen },
  { value: 'hl', label: 'Highlighter', Icon: Highlighter },
  { value: 'eraser', label: 'Eraser', Icon: Eraser },
  { value: 'lasso', label: 'Lasso select', Icon: Lasso },
];

/** Floating Pencil toolbar. Undo and redo act on the page last written on. */
export function InkToolbar({ fallbackDay }: { fallbackDay: string | null }) {
  useStore(journal);
  const { tool, color, activeDay } = useInkTools();
  const day = activeDay ?? fallbackDay;
  return (
    <div className="ink-toolbar" role="toolbar" aria-label="Ink tools">
      {TOOLS.map(({ value, label, Icon }) => (
        <button key={value} type="button" aria-label={label} aria-pressed={tool === value} onClick={() => inkTools.set({ tool: value })}>
          <Icon />
        </button>
      ))}
      <span className="tb-sep" />
      {INK_COLORS.map((c) => (
        <button key={c.value} type="button" aria-label={c.label + ' ink'} aria-pressed={color === c.value} onClick={() => inkTools.set({ color: c.value, tool: tool === 'eraser' || tool === 'lasso' ? 'pen' : tool })}>
          <span className="swatch" style={{ background: c.value }} />
        </button>
      ))}
      <span className="tb-sep" />
      <button type="button" aria-label="Undo" disabled={!day || !journal.canUndo(day)} onClick={() => day && journal.undo(day)}>
        <Undo />
      </button>
      <button type="button" aria-label="Redo" disabled={!day || !journal.canRedo(day)} onClick={() => day && journal.redo(day)}>
        <Redo />
      </button>
    </div>
  );
}
