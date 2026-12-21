export function shutdownOnce(
  close: () => Promise<unknown>,
  terminate: () => void,
  deadline = 12000,
) {
  let pending: Promise<void> | undefined;
  async function drain() {
    const watchdog = setTimeout(terminate, deadline);
    try {
      await close();
    } finally { clearTimeout(watchdog); }
  }
  return () => pending ??= drain();
}
