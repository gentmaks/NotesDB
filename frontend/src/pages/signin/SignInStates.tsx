import { useEffect, useRef } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import { isApiError } from "../../api/errors";
import { useSignIn } from "../../api/hooks";
import { Button } from "../../components/Button";
import { MessagePage, stickerArt } from "../../components/MessagePage";

/** Where to send the person once they are signed in: the page they were on, or Courses. */
function useReturnTo(): string {
  const from = (useLocation().state as { from?: unknown } | null)?.from;
  return typeof from === "string" && from.startsWith("/") && !from.startsWith("/sign") ? from : "/";
}

/** How long 1.2 waits before moving on by itself. */
const REDIRECT_DELAY_MS = 1800;

/**
 * Figma 1.2: the short stop between "Continue with your Colby account" and
 * Colby's own sign-in pages. It moves on by itself; the button is there in
 * case it does not.
 */
export function SignInRedirect() {
  const signIn = useSignIn();
  const navigate = useNavigate();
  const returnTo = useReturnTo();
  const started = useRef(false);

  function start() {
    if (started.current) return;
    started.current = true;
    signIn.mutate(returnTo, {
      onSuccess: () => navigate(returnTo, { replace: true }),
      onError: (error) => {
        // The server says the account is not a Colby one, or sign-in did not finish.
        if (isApiError(error) && error.isForbidden) navigate(`/signin/wrong-account?email=${encodeURIComponent(error.message)}`, { replace: true });
        else navigate("/signin/error", { replace: true, state: { from: returnTo } });
      },
    });
  }

  useEffect(() => {
    const timer = setTimeout(start, REDIRECT_DELAY_MS);
    return () => clearTimeout(timer);
    // Runs once when the screen appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <MessagePage
      frame="standalone"
      live
      title="Taking you to Colby sign-in…"
      art={stickerArt("sticker/plane", 108, 8, 23.5)}
      actions={<Button onClick={start}>Continue to sign-in</Button>}
    >
      This should only take a moment. If nothing happens, continue manually.
    </MessagePage>
  );
}

/** Figma 1.3: signed in with an account that is not a Colby one. Names the account that was used. */
export function WrongAccount() {
  const [params] = useSearchParams();
  const email = params.get("email");
  return (
    <MessagePage
      frame="standalone"
      title="This account can't use NotesDB"
      art={stickerArt("sticker/lock", 100, -8, 28.5)}
      actions={
        <>
          <Button variant="primary" to="/signin/redirect">
            Sign in with a different account
          </Button>
          <Button to="/help">Get help</Button>
        </>
      }
    >
      {email ? `You signed in as ${email}. ` : "You signed in with an account outside Colby. "}
      NotesDB is only open to Colby accounts ending in @colby.edu.
    </MessagePage>
  );
}

/** Figma 1.4: sign-in was cancelled, timed out, or Okta reported an error. No raw error codes. */
export function SignInError() {
  const { state } = useLocation();
  return (
    <MessagePage
      frame="standalone"
      title="We couldn't sign you in"
      art={stickerArt("mule/sad", 108, -4, 28.5)}
      actions={
        <>
          <Button variant="primary" to="/signin/redirect" state={state}>
            Try again
          </Button>
          <Button to="/help">Get help</Button>
        </>
      }
    >
      Colby sign-in was cancelled or timed out. Nothing is wrong with your account.
    </MessagePage>
  );
}

/** Figma 1.5: after signing out or a session that ran out. Signing in again returns to the page the person was on. */
export function SignedOut() {
  const { state } = useLocation();
  return (
    <MessagePage
      frame="standalone"
      title="You've been signed out"
      art={stickerArt("sticker/mug", 100, 6, 27)}
      actions={
        <Button variant="primary" to="/signin/redirect" state={state}>
          Sign in again
        </Button>
      }
    >
      Sessions end after a period of inactivity. Anything you had uploaded or saved is still there.
    </MessagePage>
  );
}
