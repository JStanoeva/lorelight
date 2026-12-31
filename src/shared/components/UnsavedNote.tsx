import { Link } from "react-router";

// Above a page that shows what's saved, while newer words of its owner wait in this browser
export default function UnsavedNote({ editPath }: { editPath: string }) {
  return (
    <p className="mb-3.75 text-sm">
      You have changes here that aren&apos;t saved yet. <Link to={editPath}>Go on writing</Link>
    </p>
  );
}
