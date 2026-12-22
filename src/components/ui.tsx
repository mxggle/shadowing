// Small shared building blocks, all flat. Two kinds of pressable thing: quiet
// "ghost" buttons (no fill until hovered) for chrome and transport, and filled
// buttons (`btn`, `btn-ink`) for actions. Both shrink a little when pressed,
// including when their keyboard shortcut fires (`flash`).
import { ChevronDown } from "lucide-react";
import { Fragment, type ButtonHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from "react";
import { useFlash, type FlashId } from "../hooks/useFlash";
import { shortcut } from "../lib/platform";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { flash?: FlashId };

const ghost =
  "transition-[background-color,color,opacity,scale] duration-150 ease-snappy active:scale-[0.94] data-[flash]:scale-[0.94] disabled:pointer-events-none disabled:opacity-35";

/** Quiet square button for chrome: top bar, list headers, row actions. */
export function IconButton({ active, flash, className = "", ...rest }: ButtonProps & { active?: boolean }) {
  const flashing = useFlash(flash);
  return (
    <button
      {...rest}
      data-flash={flashing || undefined}
      className={`${ghost} grid h-7 min-w-7 place-items-center rounded-[7px] px-1.5 [&>svg]:size-4 [&>svg]:[stroke-width:1.75] ${
        active ? "bg-press text-fg" : "text-muted hover:bg-hover hover:text-fg data-[flash]:bg-press"
      } ${className}`}
    />
  );
}

/** A transport button on the deck. `ink` is play: the one solid button there. */
export function DeckButton({ ink, flash, className = "", ...rest }: ButtonProps & { ink?: boolean }) {
  const flashing = useFlash(flash);
  return (
    <button
      {...rest}
      data-flash={flashing || undefined}
      className={`grid place-items-center disabled:pointer-events-none ${
        ink ? "btn-ink" : `${ghost} text-fg/75 hover:bg-hover hover:text-fg active:bg-press data-[flash]:bg-press data-[flash]:text-fg`
      } ${className}`}
    />
  );
}

/** A keyboard key, drawn as a small outlined key. Written the Mac way (⌘, ⇧↩); Windows gets Ctrl, Shift+Enter. */
export function Kbd({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <kbd
      className={`inline-grid h-[19px] min-w-[19px] place-items-center rounded-[5px] px-1 font-sans text-[11px] leading-none font-medium text-muted shadow-[inset_0_0_0_1px_var(--line-strong)] ${className}`}
    >
      {typeof children === "string" ? shortcut(children) : children}
    </kbd>
  );
}

/** − value + on a tinted strip; used by the speed and step controls. */
export function Stepper({ children, onDec, onInc, decTitle, incTitle, decFlash, incFlash }: {
  children: ReactNode;
  onDec: () => void;
  onInc: () => void;
  decTitle: string;
  incTitle: string;
  decFlash?: FlashId;
  incFlash?: FlashId;
}) {
  return (
    <div className="tint flex h-8 items-center rounded-[9px] p-0.5">
      <StepButton title={decTitle} onClick={onDec} flash={decFlash}>
        −
      </StepButton>
      <div className="flex min-w-0 flex-1 items-center justify-center">{children}</div>
      <StepButton title={incTitle} onClick={onInc} flash={incFlash}>
        +
      </StepButton>
    </div>
  );
}

function StepButton({ flash, ...rest }: ButtonProps) {
  const flashing = useFlash(flash);
  return (
    <button
      {...rest}
      data-flash={flashing || undefined}
      className={`${ghost} grid h-7 w-7 shrink-0 place-items-center rounded-[7px] text-[15px] leading-none text-muted hover:bg-hover hover:text-fg active:bg-press data-[flash]:bg-press data-[flash]:text-fg`}
    />
  );
}

/** Text button: `primary` is the solid main action of a form; plain is a tinted fill. */
export function Button({ primary, className = "", ...rest }: ButtonProps & { primary?: boolean }) {
  return (
    <button
      {...rest}
      className={`flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-[8px] px-3 text-[13px] font-medium whitespace-nowrap disabled:pointer-events-none ${
        primary ? "btn-ink" : "btn text-fg"
      } ${className}`}
    />
  );
}

/** Underlined text action, for secondary choices next to a main button. */
export function TextLink({ className = "", ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...rest}
      className={`w-fit text-[13px] text-muted underline decoration-line-strong underline-offset-[3px] transition-colors hover:text-fg hover:decoration-fg/60 ${className}`}
    />
  );
}

/** A row in a popover menu: an icon, its label and an optional faint line under it. */
export function MenuItem({ icon, label, hint, title, muted, onClick }: { icon: ReactNode; label: string; hint?: string; title?: string; muted?: boolean; onClick: () => void }) {
  return (
    <button
      role="menuitem"
      title={title}
      onClick={onClick}
      className={`flex w-full items-start gap-2.5 rounded-[8px] px-2.5 py-1.5 text-left text-[13px] transition-colors duration-150 hover:bg-hover ${muted ? "text-muted" : "text-fg/90"}`}
    >
      <span className="mt-px shrink-0 text-muted">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block leading-[18px]">{label}</span>
        {hint && <span className="block truncate text-[11px] leading-4 text-faint">{hint}</span>}
      </span>
    </button>
  );
}

export function MenuSeparator() {
  return <div role="separator" className="mx-1.5 my-1 h-px bg-line" />;
}

/** Shared look for text inputs and selects: a tinted field that gains an outline and focus ring. */
export const fieldClass =
  "h-8 w-full min-w-0 rounded-[8px] bg-fill px-2.5 text-[13px] select-text outline-none transition-[background-color,box-shadow] duration-150 placeholder:text-faint focus:bg-raised focus:shadow-[inset_0_0_0_1px_var(--focus),0_0_0_3px_var(--hover)]";

/**
 * A drop-down list: the system's own menu behind a field with the app's arrow (the native arrow differs
 * by system and sits tight against the edge). `className` sizes the box; `small` fits a popover's row.
 */
export function Select({ className = "", small, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement> & { small?: boolean }) {
  return (
    <span className={`relative block min-w-0 ${className || "w-full"}`}>
      <select {...rest} className={`${fieldClass} appearance-none truncate pr-7! disabled:opacity-50 ${small ? "h-7! text-[12px]!" : ""}`}>
        {children}
      </select>
      <ChevronDown size={13} strokeWidth={2} aria-hidden className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-faint" />
    </span>
  );
}

/**
 * Text from t() with nodes in its {name} slots, so a styled bit can sit where the language puts it:
 * fillNodes(t("已更新到 {version}"), { version: <span className="font-mono">{v}</span> }).
 */
export function fillNodes(text: string, nodes: Record<string, ReactNode>): ReactNode {
  return text.split(/\{(\w+)\}/).map((part, i) => (i % 2 ? <Fragment key={i}>{part in nodes ? nodes[part] : `{${part}}`}</Fragment> : part));
}

/** A row of choices, the chosen one white with a thin line (like the other pickers in the menus). */
export function Segmented<V extends string | boolean>({ label, value, choices, onChange, className = "", small }: {
  label: string;
  value: V | null;
  choices: { value: V; label: string }[];
  onChange: (value: V) => void;
  className?: string;
  small?: boolean;
}) {
  return (
    <div className={`tint flex rounded-[10px] p-[3px] ${className}`} role="radiogroup" aria-label={label}>
      {choices.map((c) => (
        <button
          key={String(c.value)}
          role="radio"
          aria-checked={c.value === value}
          onClick={() => onChange(c.value)}
          className={`${small ? "h-[24px]" : "h-[26px]"} min-w-0 flex-1 truncate rounded-[7px] px-1 text-[12px] transition-[background-color,color,box-shadow] duration-150 ${
            c.value === value ? "bg-raised font-medium text-fg shadow-[0_0_0_1px_var(--line)]" : "text-muted hover:text-fg"
          }`}
        >
          {c.label}
        </button>
      ))}
    </div>
  );
}
