import { createFileRoute } from "@tanstack/react-router";
import { auth } from "@/lib/auth/server";

/**
 * Members sign in through `/api/member`, which limits PIN guesses. The raw
 * email/password endpoints would accept the same PINs without that limit.
 */
const RAW_PASSWORD_PATH = /\/(?:sign-in|sign-up)\/email\/*$/i;

export const Route = createFileRoute("/api/auth/$")({
  server: {
    handlers: {
      GET: ({ request }) => auth.handler(request),
      POST: ({ request }) =>
        RAW_PASSWORD_PATH.test(new URL(request.url).pathname)
          ? new Response("forbidden", { status: 403 })
          : auth.handler(request),
    },
  },
});
