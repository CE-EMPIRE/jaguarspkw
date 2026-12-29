/**
 * A key for one intended save. Retrying the same content keeps the key, so the server can
 * recognise the repeat. Changed content, or `done()` after success, starts a new key.
 */
export function createRequestKey() {
  let current: { content: string; key: string } | null = null;
  return {
    for(payload: unknown): string {
      const content = JSON.stringify(payload);
      if (current?.content !== content) {
        const bytes = crypto.getRandomValues(new Uint8Array(16));
        current = { content, key: Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("") };
      }
      return current.key;
    },
    done() {
      current = null;
    },
  };
}
