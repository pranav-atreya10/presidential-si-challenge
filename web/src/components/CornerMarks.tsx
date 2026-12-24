// Small registration marks on the four corners of a panel.
// The parent must be `relative`.
const corners = [
  "-left-px -top-px border-l border-t",
  "-right-px -top-px border-r border-t",
  "-left-px -bottom-px border-l border-b",
  "-right-px -bottom-px border-r border-b",
];

export default function CornerMarks() {
  return (
    <>
      {corners.map((pos) => (
        <span
          key={pos}
          aria-hidden
          className={`pointer-events-none absolute size-3 border-fg/60 ${pos}`}
        />
      ))}
    </>
  );
}
