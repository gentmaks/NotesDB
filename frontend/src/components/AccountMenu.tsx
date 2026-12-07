import { useNavigate } from "react-router";
import { useCurrentUser, useSignOut } from "../api/hooks";
import { initials, ROLE_WORD } from "../lib/format";
import { Dropdown, MenuItem } from "./Dropdown";
import s from "./AccountMenu.module.css";


/**
 * The initials button at the right of the top bar and the menu it opens
 * (Figma 10.2). Enter opens the menu, the arrow keys move through it and
 * Escape closes it.
 */
export function AccountMenu() {
  const { data: user } = useCurrentUser();
  const signOut = useSignOut();
  const navigate = useNavigate();
  if (!user) return <span className={s.avatar} aria-hidden="true" />;

  return (
    <Dropdown
      label="Account"
      align="end"
      minWidth={300}
      offset={16}
      trigger={(props) => (
        <button {...props} className={s.avatar} aria-label={`Account menu, ${user.name}`}>
          {initials(user.name)}
        </button>
      )}
    >
      <div className={s.who}>
        <span className={s.name}>{user.name}</span>
        <span className={s.email}>
          {user.email} · {ROLE_WORD[user.role]}
        </span>
      </div>
      <MenuItem to="/my-notes">My notes</MenuItem>
      <MenuItem to="/settings">Settings</MenuItem>
      <MenuItem to="/accessibility">Accessibility statement</MenuItem>
      <MenuItem to="/help">Help</MenuItem>
      <MenuItem onSelect={() => signOut.mutate(undefined, { onSuccess: () => navigate("/signed-out") })}>Sign out</MenuItem>
    </Dropdown>
  );
}
