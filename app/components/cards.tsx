import { ArrowRight, type LucideIcon } from "lucide-react";

export function PageTitle({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <div className="page-heading">
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
    </div>
  );
}

export function ActionCard({
  number,
  icon: Icon,
  title,
  body,
  tag,
  onClick,
}: {
  number: string;
  icon: LucideIcon;
  title: string;
  body: string;
  tag: string;
  onClick: () => void;
}) {
  return (
    <button type="button" className="action-card" onClick={onClick}>
      <div className="action-card-top">
        <span>
          {number} / {tag}
        </span>
        <Icon size={20} aria-hidden="true" />
      </div>
      <h3>{title}</h3>
      <p>{body}</p>
      <span className="card-arrow">
        <ArrowRight size={17} aria-hidden="true" />
      </span>
    </button>
  );
}

export function PlanRow({
  icon: Icon,
  number,
  title,
  body,
  detail,
}: {
  icon: LucideIcon;
  number: string;
  title: string;
  body: string;
  detail: string;
}) {
  return (
    <div className="plan-row">
      <div className="plan-row-icon">
        <Icon size={21} aria-hidden="true" />
      </div>
      <div>
        <span className="eyebrow">STEP {number}</span>
        <h3>{title}</h3>
        <p>{body}</p>
        <small>{detail}</small>
      </div>
    </div>
  );
}

export function IndoorCard({
  number,
  title,
  body,
}: {
  number: string;
  title: string;
  body: string;
}) {
  return (
    <div className="indoor-card">
      <span aria-hidden="true">{number}</span>
      <h3>{title}</h3>
      <p>{body}</p>
    </div>
  );
}
