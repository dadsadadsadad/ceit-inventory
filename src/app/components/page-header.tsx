import Link from "next/link";
import type { ReactNode } from "react";

// title row on every staff page: back link, title, description, extra lines and actions
export function PageHeader({
  actions,
  back,
  children,
  className,
  description,
  title,
}: {
  actions?: ReactNode;
  back?: { href: string; label: string };
  children?: ReactNode;
  className?: string;
  description?: ReactNode;
  title: ReactNode;
}) {
  return (
    <header className={className ? `page-header ${className}` : "page-header"}>
      <div className="page-header-text">
        {back ? (
          <Link href={back.href} className="back-link accent-link">
            ← {back.label}
          </Link>
        ) : null}
        <h1 className="title">{title}</h1>
        {description ? <p className="page-description">{description}</p> : null}
        {children}
      </div>
      {actions ? <div className="page-actions">{actions}</div> : null}
    </header>
  );
}
