"use client";

import React, { useEffect, useRef, useState } from "react";
import ConfirmDialog from "@/app/shared/common/ConfirmDialog";
import { ArrowRight, Check, ChevronLeft, CircleAlert, Clock, X } from "lucide-react";
import { withRequiredMark } from "@/app/shared/common/FieldLabel";
import { AppButton } from "@/app/shared/common/ActionButton";
import styles from "./WizardLayout.module.css";

export interface WizardStep {
  id: string;
  label: string;
  description?: string;
  icon?: React.ReactNode;
  /** All required fields of this step are valid. */
  complete?: boolean;
  /** The step has validation errors the user has already been shown. */
  hasError?: boolean;
}

export interface WizardLayoutProps {
  mode: "create" | "edit";
  /** Singular noun, e.g. "Client". Used for "New Client", "Create Client". */
  entityName: string;
  /** Header title, e.g. "Add Client Account" or the item's name in edit mode. */
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  /** Live name of the record being created / edited. Replaces `title` in the page header once entered. */
  recordName?: string;
  steps: WizardStep[];
  activeStepId: string;
  onStepChange: (id: string) => void;
  /** Leaves the wizard (Back to list / Cancel). */
  onExit: () => void;
  exitLabel?: string;
  /** When true, leaving asks for confirmation first. */
  confirmExit?: boolean;
  /** Validate the current step and move on. The layout never advances by itself. */
  onNext: () => void;
  onSubmit: () => void;
  submitting?: boolean;
  submitLabel?: string;
  nextLabel?: string;
  submitDisabled?: boolean;
  submitDisabledReason?: string;
  /** Edit mode: save without walking to the last step. */
  onSaveChanges?: () => void;
  saveChangesDisabled?: boolean;
  saveChangesDisabledReason?: string;
  savingChanges?: boolean;
  /** Messages for the validation banner at the top of the step. */
  errors?: string[];
  errorsTitle?: string;
  /** Extra content above the step (catalogue or permission notices). */
  notice?: React.ReactNode;
  /** Content in the right of the step header (for example a Refresh button). */
  stepAside?: React.ReactNode;
  /** Content in the right of the page header (for example a status badge). */
  headerAside?: React.ReactNode;
  /** Disables every control, e.g. view-only access. */
  readOnly?: boolean;
  children: React.ReactNode;
}

/**
 * Standard full-page creation / edit wizard: step rail on the left, header card, step content and footer.
 * Purely presentational — the module owns form state, validation and submission.
 */
export default function WizardLayout({
  mode, entityName, title, subtitle, icon, recordName, steps, activeStepId, onStepChange,
  onExit, exitLabel, confirmExit = false, onNext, onSubmit, submitting = false, submitLabel, nextLabel,
  submitDisabled = false, submitDisabledReason, onSaveChanges, saveChangesDisabled = false, saveChangesDisabledReason,
  savingChanges = false, errors = [], errorsTitle, notice, stepAside, headerAside, readOnly = false, children,
}: WizardLayoutProps) {
  const isNew = mode === "create";
  const heading = recordName?.trim() || title;
  const index = Math.max(0, steps.findIndex((step) => step.id === activeStepId));
  const step = steps[index];
  const isLast = index === steps.length - 1;
  const busy = submitting || savingChanges;
  const done = steps.filter((item) => item.complete && !item.hasError).length;
  const pct = steps.length ? Math.round((done / steps.length) * 100) : 0;
  const [askExit, setAskExit] = useState(false);
  const [dismissed, setDismissed] = useState<string>("");
  const errorKey = errors.join("|");
  const showErrors = errors.length > 0 && dismissed !== errorKey;
  const contentRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const stepsRef = useRef<HTMLElement>(null);

  // Start every step at the top of the scroll area.
  useEffect(() => {
    contentRef.current?.scrollTo?.({ top: 0 });
    // Long step lists: keep the current step visible in the rail.
    stepsRef.current?.querySelector("[aria-current]")?.scrollIntoView?.({ block: "nearest" });
    // Replay the entrance without remounting, so form state is kept.
    bodyRef.current?.getAnimations?.().forEach((animation) => { animation.cancel(); animation.play(); });
  }, [activeStepId]);

  const exit = () => (confirmExit && !readOnly ? setAskExit(true) : onExit());

  return (
    <div className={styles.builder} aria-busy={busy}>
      <aside className={styles.rail} aria-label={`${entityName} setup steps`}>
        <div className={styles.railHead}>
          <strong className={styles.railTitle}>{isNew ? `New ${entityName}` : `Edit ${entityName}`}</strong>
          <span className={styles.railBadge} data-tour="wizard-badge" data-tone={isNew ? "draft" : "live"}>
            {isNew ? <Clock size={10} strokeWidth={2.4} aria-hidden="true" /> : <Check size={10} strokeWidth={2.4} aria-hidden="true" />}
            {isNew ? "Draft" : "Saved"}
          </span>
        </div>

        <div className={styles.progress} data-tour="wizard-progress">
          <div className={styles.progressRow}>
            <span>Step <strong>{index + 1}</strong> of {steps.length}</span>
            <span>{done}/{steps.length} complete</span>
          </div>
          <div className={styles.bar} role="progressbar" aria-label="Setup progress" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
            <i style={{ width: `${pct}%` }} />
          </div>
        </div>

        <nav ref={stepsRef} data-tour="wizard-steps" className={styles.steps} aria-label="Steps">
          {steps.map((item, i) => {
            const status = item.hasError ? "error" : item.complete && i !== index ? "done" : undefined;
            return (
              <button key={item.id} type="button" className={styles.step} disabled={busy}
                aria-current={item.id === activeStepId ? "step" : undefined} onClick={() => onStepChange(item.id)}>
                <span className={styles.marker} data-status={status} aria-hidden="true">
                  {status === "done" ? <Check /> : status === "error" ? <CircleAlert /> : item.icon ?? i + 1}
                </span>
                <span className={styles.stepText}>
                  <strong>{item.label}</strong>
                  {item.description && <small>{item.description}</small>}
                </span>
                <span className={styles.stepDot} aria-hidden="true" />
              </button>
            );
          })}
        </nav>

        <button type="button" className={styles.railBack} disabled={busy} onClick={exit}>
          <ChevronLeft size={15} aria-hidden="true" /> {exitLabel ?? `Back to ${entityName}s`}
        </button>
      </aside>

      <div className={styles.main}>
        <header className={styles.header}>
          <span className={styles.headerIcon} aria-hidden="true">{icon}</span>
          <div style={{ minWidth: 0 }}>
            <h1>{heading}</h1>
            {subtitle && <p>{subtitle}</p>}
          </div>
          {headerAside && <div className={styles.headerAside}>{headerAside}</div>}
        </header>

        {notice}

        <div className={styles.card}>
          <section ref={contentRef} data-tour="wizard-form" className={styles.content} aria-label={`${step?.label ?? ""} step`} inert={busy || undefined}>
            <div className={styles.contentInner}>
              <div className={styles.stepHeader}>
                <span className={styles.stepHeaderIcon} aria-hidden="true">{step?.icon ?? index + 1}</span>
                <div>
                  <strong>{step?.label}</strong>
                  {step?.description && <span>{step.description}</span>}
                </div>
                {stepAside && <div className={styles.stepHeaderAside}>{stepAside}</div>}
              </div>

              {showErrors && (
                <div className={styles.banner} role="alert" aria-label={`${entityName} validation errors`}>
                  <CircleAlert size={17} className={styles.bannerIcon} aria-hidden="true" />
                  <div style={{ minWidth: 0 }}>
                    <b>{errorsTitle ?? "Fix these fields to continue"}</b>
                    <ul>{errors.map((message) => <li key={message}>{message}</li>)}</ul>
                  </div>
                  <button type="button" className={styles.bannerClose} aria-label="Dismiss validation errors" onClick={() => setDismissed(errorKey)}>
                    <X size={15} aria-hidden="true" />
                  </button>
                </div>
              )}

              <div ref={bodyRef} className={styles.stepBody}>{children}</div>
            </div>
          </section>

          <footer className={styles.footer} data-tour="wizard-footer">
            <AppButton variant="secondary" disabled={busy}
              icon={index > 0 ? <ChevronLeft size={14} aria-hidden="true" /> : undefined}
              onClick={() => (index === 0 ? exit() : onStepChange(steps[index - 1].id))}>
              {index === 0 ? "Cancel" : "Previous"}
            </AppButton>

            {!isNew && onSaveChanges && !isLast && !readOnly && (
              <div className={styles.footerCenter}>
                <AppButton variant="secondary" loading={savingChanges} disabled={saveChangesDisabled || submitting}
                  tooltip={saveChangesDisabled ? saveChangesDisabledReason ?? "Make a change to save" : undefined}
                  onClick={onSaveChanges}>
                  {savingChanges ? "Saving..." : "Save Changes"}
                </AppButton>
              </div>
            )}

            <span className={styles.footerSpacer} />

            {!isLast ? (
              <AppButton variant="primary" disabled={busy} onClick={onNext} trailingIcon={<ArrowRight size={15} aria-hidden="true" />}>
                {nextLabel ?? "Continue"}
              </AppButton>
            ) : !readOnly ? (
              <AppButton variant="primary" loading={submitting} disabled={submitDisabled || savingChanges}
                tooltip={submitDisabled ? submitDisabledReason : undefined}
                icon={<Check size={15} aria-hidden="true" />} onClick={onSubmit}>
                {submitting ? (isNew ? "Creating..." : "Saving...") : submitLabel ?? (isNew ? `Create ${entityName}` : "Save Changes")}
              </AppButton>
            ) : null}
          </footer>
        </div>
      </div>

      <ConfirmDialog open={askExit} title="Discard unsaved changes?" confirmLabel="Discard changes" cancelLabel="Keep editing"
        onConfirm={() => { setAskExit(false); onExit(); }} onCancel={() => setAskExit(false)}>
        You will lose what you entered for this {entityName.toLowerCase()}. This cannot be undone.
      </ConfirmDialog>
    </div>
  );
}

/** A titled group of fields inside a wizard step. Replaces the old accordion sections. */
export function WizardSection({ title, description, icon, hasError, aside, children, id }: {
  title: string; description?: string; icon?: React.ReactNode; hasError?: boolean; aside?: React.ReactNode; children: React.ReactNode; id?: string;
}) {
  return (
    <section className={styles.section} aria-labelledby={id ? `${id}-title` : undefined} aria-label={id ? undefined : title}>
      <div className={styles.sectionHead} data-aside={aside ? "" : undefined}>
        <div style={{ minWidth: 0 }}>
          <h2 id={id ? `${id}-title` : undefined}>{icon}<span>{withRequiredMark(title)}</span>{hasError && <span className={styles.sectionError} aria-label="Has errors" />}</h2>
          {description && <p>{description}</p>}
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}

export type ReviewRow = [label: string, value: React.ReactNode];

/** Summary card for the Review step, with an Edit link back to its step. */
export function ReviewCard({ title, rows, onEdit, hasError, children }: {
  title: string; rows?: ReviewRow[]; onEdit?: () => void; hasError?: boolean; children?: React.ReactNode;
}) {
  return (
    <section className={styles.reviewCard} data-error={hasError || undefined} aria-label={title}>
      <div className={styles.reviewHead}>
        <b>{title}</b>
        {onEdit && <button type="button" className={styles.reviewEdit} onClick={onEdit} aria-label={`Edit ${title}`}>Edit</button>}
      </div>
      {rows && (
        <dl className={styles.reviewRows}>
          {rows.map(([label, value]) => (
            <React.Fragment key={label}>
              <dt>{label}</dt>
              <dd>{value === "" || value === null || value === undefined ? <span className={styles.notSet}>Not set</span> : value}</dd>
            </React.Fragment>
          ))}
        </dl>
      )}
      {children}
    </section>
  );
}

export function ReviewGrid({ children }: { children: React.ReactNode }) {
  return <div className={styles.reviewGrid}>{children}</div>;
}
