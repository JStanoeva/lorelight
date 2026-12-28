import type { ReactNode } from "react";

interface EmptyStateProps {
  title: string;
  text?: string;
  children?: ReactNode;
}

export default function EmptyState({ title, text, children }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-2 border-y border-line px-4 py-16 text-center">
      <h2>{title}</h2>
      {text && <p className="max-w-prose">{text}</p>}
      {children && <div className="mt-2">{children}</div>}
    </div>
  );
}
