// Above a page whose latest changes were taken back with Cancel
export default function CancelledNote({ onBringBack }: { onBringBack: () => void }) {
  return (
    <p className="mb-3.75 text-sm">
      Your changes were taken back.{" "}
      <button type="button" className="text-accent hover:text-ink" onClick={onBringBack}>
        Bring them back
      </button>
    </p>
  );
}
