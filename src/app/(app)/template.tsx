/**
 * A template re-mounts on every navigation (a layout does not), so the
 * entrance animation replays each time you move between tabs. Kept to
 * opacity and a few pixels of travel: enough to feel alive, short enough
 * that it never delays reading the page.
 */
export default function AppTemplate({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className="anim-fade-up">{children}</div>;
}
