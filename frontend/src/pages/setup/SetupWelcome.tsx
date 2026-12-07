import { Navigate } from "react-router";
import { useCurrentUser } from "../../api/hooks";
import { Button } from "../../components/Button";
import { DetailRows } from "../../components/DetailRows";
import { Illus } from "../../components/Illus";
import { ROLE_WORD } from "../../lib/format";
import { SetupFooter, SetupPage } from "./SetupLayout";
import s from "./Setup.module.css";

/** Figma 2.1: the first screen after a first sign-in. The details come from Colby and cannot be edited here. */
export function SetupWelcome() {
  const user = useCurrentUser().data;
  if (!user) return null;
  if (user.setupComplete) return <Navigate to="/" replace />;
  const firstName = user.name.trim().split(/\s+/)[0] ?? user.name;

  return (
    <SetupPage
      step="Step 1 of 3"
      title={`Welcome, ${firstName}`}
      intro="Check that we have you right. These details come from your Colby account."
      art={<Illus name="sticker/badge" width={64} rotate={-8} x={285} y={-12} className={s.art} />}
    >
      <DetailRows
        roomy
        rows={[
          { label: "Name", value: user.name },
          { label: "Colby email", value: user.email },
          { label: "Role", value: ROLE_WORD[user.role] },
        ]}
      />
      <p className={s.smallNote}>Something wrong? Your name, email and role are managed by Colby, not NotesDB. Contact ITS to change them.</p>
      <SetupFooter>
        <Button variant="primary" to="/setup/preferences">
          Continue
        </Button>
      </SetupFooter>
    </SetupPage>
  );
}
