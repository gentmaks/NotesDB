import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { Link } from "react-router";
import s from "./Dropdown.module.css";

export interface DropdownTriggerProps {
  ref: RefObject<HTMLButtonElement | null>;
  id: string;
  type: "button";
  "aria-haspopup": "menu";
  "aria-expanded": boolean;
  "aria-controls": string;
  onClick: () => void;
  onKeyDown: (event: ReactKeyboardEvent) => void;
}

interface DropdownProps {
  /** Renders the button that opens the menu. Spread the given props onto a <button>. */
  trigger: (props: DropdownTriggerProps, open: boolean) => ReactNode;
  /** Which edge of the trigger the menu lines up with. */
  align?: "start" | "end";
  /** Accessible name of the menu. */
  label: string;
  minWidth?: number | string;
  /** Gap in px between the trigger and the menu. */
  offset?: number;
  children: ReactNode;
  className?: string;
}

const CloseContext = createContext<(returnFocus?: boolean) => void>(() => {});

/**
 * A button that opens a small menu. Keyboard: Enter or the down arrow opens,
 * arrows move, Escape closes and returns focus to the button.
 */
export function Dropdown({ trigger, align = "start", label, minWidth, offset, children, className }: DropdownProps) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const id = useId();

  const close = (returnFocus = true) => {
    setOpen(false);
    if (returnFocus) button.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const items = menu.current?.querySelectorAll<HTMLElement>("[role^=menuitem]");
    const start = menu.current?.querySelector<HTMLElement>("[aria-checked=true]") ?? items?.[0];
    start?.focus();
    const onPointer = (event: PointerEvent) => {
      if (!wrap.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  }, [open]);

  function onMenuKey(event: ReactKeyboardEvent) {
    const items = Array.from(menu.current?.querySelectorAll<HTMLElement>("[role^=menuitem]") ?? []);
    const index = items.indexOf(document.activeElement as HTMLElement);
    if (event.key === "Escape") {
      event.preventDefault();
      close();
    } else if (event.key === "Tab") {
      setOpen(false);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      items[(index + step + items.length) % items.length]?.focus();
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      items[event.key === "Home" ? 0 : items.length - 1]?.focus();
    }
  }

  const triggerProps: DropdownTriggerProps = {
    ref: button,
    id: `${id}-button`,
    type: "button",
    "aria-haspopup": "menu",
    "aria-expanded": open,
    "aria-controls": `${id}-menu`,
    onClick: () => setOpen((value) => !value),
    onKeyDown: (event) => {
      if (event.key === "ArrowDown" && !open) {
        event.preventDefault();
        setOpen(true);
      }
    },
  };

  return (
    <div ref={wrap} className={`${s.wrap} ${className ?? ""}`}>
      {trigger(triggerProps, open)}
      {open && (
        <div
          ref={menu}
          id={`${id}-menu`}
          role="menu"
          aria-label={label}
          className={`${s.menu} ${align === "end" ? s.end : s.start}`}
          style={{ minWidth, top: offset === undefined ? undefined : `calc(100% + ${offset}px)` }}
          onKeyDown={onMenuKey}
        >
          <CloseContext.Provider value={close}>{children}</CloseContext.Provider>
        </div>
      )}
    </div>
  );
}

interface MenuItemProps {
  children: ReactNode;
  onSelect?: () => void;
  /** Navigate to this path instead of calling onSelect. */
  to?: string;
  /** For a one-of-many choice: marks the current option. */
  selected?: boolean;
  /** For a pick-several list: shows a tick and keeps the menu open. */
  checked?: boolean;
  /** Small text at the right edge (a count, a shortcut). */
  hint?: ReactNode;
}

export function MenuItem({ children, onSelect, to, selected, checked, hint }: MenuItemProps) {
  const close = useContext(CloseContext);
  const cls = `${s.item} ${selected || checked ? s.selected : ""}`;
  if (checked !== undefined) {
    return (
      <button type="button" role="menuitemcheckbox" aria-checked={checked} className={cls} onClick={onSelect}>
        <span>{children}</span>
        <span className={s.hint} aria-hidden="true">
          {checked ? "✓" : ""}
        </span>
      </button>
    );
  }
  const content = (
    <>
      <span>{children}</span>
      {hint !== undefined && <span className={s.hint}>{hint}</span>}
    </>
  );
  if (to) {
    return (
      <Link to={to} role="menuitem" className={cls} onClick={() => close(false)}>
        {content}
      </Link>
    );
  }
  return (
    <button
      type="button"
      role={selected === undefined ? "menuitem" : "menuitemradio"}
      aria-checked={selected}
      className={cls}
      onClick={() => {
        close();
        onSelect?.();
      }}
    >
      {content}
    </button>
  );
}

export function MenuDivider() {
  return <div role="separator" className={s.divider} />;
}
