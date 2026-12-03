import { RotateCw } from "lucide-react";
import styles from "./LoadingPill.module.css";

/**
 * Floating pill-shaped loading indicator. Requires the parent to have `position: relative`.
 * Pass `loading={false}` (or omit with a falsy value) to suppress rendering.
 * Defaults to always visible when `loading` is omitted.
 */
export default function LoadingPill({ text = "Loading options...", top = 10, loading = true }: {
  text?: string; top?: number; loading?: boolean;
}) {
  if (!loading) return null;
  return (
    <p role="status" className={styles.pill} style={{ top }}>
      <RotateCw size={15} aria-hidden="true" className={styles.icon} data-loading="true" />
      {text}
    </p>
  );
}
