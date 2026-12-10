// Layout pieces every settings page uses: a titled group of rows in a thin-lined box, and a row.
import type { ReactNode } from "react";
import { Button } from "../ui";

/** A group of related rows: a small title above a box with thin lines between the rows. */
export function Group({ title, action, children }: { title?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-6 first:mt-0">
      {(title || action) && (
        <div className="mb-1.5 flex min-h-5 items-baseline justify-between gap-4 px-1">
          {title && <h3 className="text-[12px] font-medium text-faint">{title}</h3>}
          {action}
        </div>
      )}
      <div className="flex flex-col divide-y divide-line rounded-[12px] px-4 shadow-[inset_0_0_0_1px_var(--line)]">{children}</div>
    </section>
  );
}

/** One setting: what it is (and a line on what it does) on the left, its control on the right. */
export function Row({ title, description, children }: { title: ReactNode; description?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex items-center gap-4 py-3">
      <div className="min-w-0 flex-1">
        <h4 className="text-[13px] font-medium">{title}</h4>
        {description && <p className="mt-0.5 text-[12px] leading-relaxed text-muted">{description}</p>}
      </div>
      {children}
    </div>
  );
}

/** A row whose control is one button. */
export function ActionRow({ title, description, action, onClick }: { title: string; description: string; action: string; onClick: () => void }) {
  return (
    <Row title={title} description={description}>
      <Button onClick={onClick}>{action}</Button>
    </Row>
  );
}

/** A short paragraph under a page's title, saying what the page is for. */
export function Intro({ children }: { children: ReactNode }) {
  return <p className="-mb-1 px-1 text-[12px] leading-relaxed text-muted">{children}</p>;
}
