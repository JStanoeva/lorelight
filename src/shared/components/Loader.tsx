export default function Loader({ label = "Loading…" }: { label?: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-3 py-12">
      <span
        aria-hidden="true"
        className="size-6 motion-safe:animate-spin rounded-full border-2 border-accent border-t-transparent"
      />
      <span>{label}</span>
    </div>
  );
}
