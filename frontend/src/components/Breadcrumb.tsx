import { Fragment } from "react";
import { Link } from "react-router";
import s from "./Breadcrumb.module.css";

export interface Crumb {
  label: string;
  /** Omit for the current page. */
  to?: string;
}

/** "Courses  /  CS 330  /  Normalization" above a page title. */
export function Breadcrumb({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className={s.crumbs}>
      {items.map((item, index) => (
        <Fragment key={index}>
          {index > 0 && <span aria-hidden="true">{"  /  "}</span>}
          {item.to ? (
            <Link to={item.to} className={s.link}>
              {item.label}
            </Link>
          ) : (
            <span aria-current="page">{item.label}</span>
          )}
        </Fragment>
      ))}
    </nav>
  );
}
