"use client";

import type { ReactNode } from "react";
import { Card } from "./ui/Card";
import { useWaitPhase, type WaitPhase } from "./use-wait-phase";

export type WaitingShape = "day" | "today" | "list" | "rows" | "form" | "profile";

const range = (length: number) => Array.from({ length }, (_, index) => index);

function Bone({ kind = "line", width }: { kind?: "line" | "lead" | "page-title" | "title" | "button" | "take" | "field"; width?: string }) {
  return <span className={`se-bone se-bone-${kind}`} style={{ width }} />;
}

function Buttons({ widths }: { widths: string[] }) {
  return (
    <div className="se-actions">
      {widths.map((width) => (
        <Bone key={width} kind="button" width={width} />
      ))}
    </div>
  );
}

function Rows({ count }: { count: number }) {
  return (
    <Card>
      {range(count).map((row) => (
        <div key={row} className="se-bone-row">
          <Bone width="3em" />
          <div>
            <Bone width="70%" />
            <Bone width="45%" />
          </div>
        </div>
      ))}
    </Card>
  );
}

function Item() {
  return (
    <Card className="se-section">
      <Bone kind="title" width="55%" />
      <div>
        <Bone width="80%" />
        <Bone width="40%" />
      </div>
      <Buttons widths={["6em", "7em"]} />
    </Card>
  );
}

const SHAPES: Record<WaitingShape, () => ReactNode> = {
  day: () => (
    <>
      <div className="se-section">
        <Bone kind="title" width="9em" />
        <Item />
      </div>
      <div className="se-section">
        <Bone kind="title" width="4em" />
        <Rows count={3} />
      </div>
    </>
  ),
  today: () => (
    <>
      <Bone kind="lead" width="12em" />
      <Card className="se-section">
        <Bone width="6em" />
        <Bone kind="title" width="75%" />
        <Bone width="60%" />
        <Bone kind="take" />
        <Bone kind="button" width="100%" />
      </Card>
      <div className="se-section">
        <Bone kind="title" width="9em" />
        <Rows count={1} />
      </div>
    </>
  ),
  list: () => (
    <div className="se-list">
      <Item />
      <Item />
    </div>
  ),
  rows: () => (
    <div className="se-section">
      <Bone kind="title" width="6em" />
      <Rows count={4} />
    </div>
  ),
  form: () => (
    <div className="se-form">
      <div>
        <Bone width="90%" />
        <Bone width="65%" />
      </div>
      <div>
        <Bone width="10em" />
        <Bone kind="field" />
      </div>
      <Buttons widths={["10em"]} />
    </div>
  ),
  profile: () => (
    <>
      {[2, 4].map((count) => (
        <Card key={count}>
          <div className="se-details">
            {range(count).map((detail) => (
              <div key={detail}>
                <Bone width="6em" />
                <Bone width="80%" />
              </div>
            ))}
          </div>
        </Card>
      ))}
    </>
  ),
};

function WaitStatus({ phase, label }: { phase: WaitPhase; label: string }) {
  return (
    <div role="status" className="se-wait-status" data-phase={phase}>
      {phase !== "quiet" && <p className="se-hidden">{label}</p>}
      {phase === "slow" && (
        <p className="se-note">
          Está demorando mais que o normal. O servidor pode estar acordando, e isso pode levar até 1 minuto. Se aparecer
          um erro, tente de novo.
        </p>
      )}
    </div>
  );
}

export function WaitNotice({ label }: { label: string }) {
  return <WaitStatus phase={useWaitPhase()} label={label} />;
}

export function WaitingButtons({ labels, className }: { labels: string[]; className?: string }) {
  return (
    <div aria-hidden="true" className={`se-wait-shape${className ? ` ${className}` : ""}`} data-phase={useWaitPhase()}>
      {labels.map((label) => (
        <Bone key={label} kind="button" width={`calc(${label.length * 0.5}em + 20px)`} />
      ))}
    </div>
  );
}

export function Waiting({ label, shape, withTitle = false }: { label: string; shape: WaitingShape; withTitle?: boolean }) {
  const phase = useWaitPhase();
  return (
    <div className="se-wait" data-waiting="true">
      <WaitStatus phase={phase} label={label} />
      <div aria-hidden="true" className="se-wait-shape se-wait" data-phase={phase}>
        {withTitle && (
          <div className="se-page-intro">
            <Bone kind="page-title" width="60%" />
            <Bone width="85%" />
          </div>
        )}
        {SHAPES[shape]()}
      </div>
    </div>
  );
}
