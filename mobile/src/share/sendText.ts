import { ApiError, NetworkError } from "../api/client";

/** The text the share sheet sends along: a line saying what it is, then the link. */
export const shareMessage = (title: string, sender: string | null, url: string) =>
  `${title}, a workout${sender ? ` from ${sender}` : ""}\n${url}`;

/** The toast after a failed send. */
export const sendFailure = (error: unknown, title: string) => {
  if (error instanceof NetworkError)
    return { title: "You're offline", detail: `Couldn't send ${title}` };
  if (error instanceof ApiError && error.status === 401)
    return {
      title: "Sign in again to send",
      detail: "Your sign-in ran out. Sign in under Account in Settings",
    };
  return { title: `Couldn't send ${title}`, detail: "Try again later" };
};
