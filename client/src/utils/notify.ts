export interface Notice { message: string; upgrade?: boolean }

/** Shows a toast from anywhere; <Toaster /> listens for it. */
export const notify = (message: string, upgrade = false) =>
  window.dispatchEvent(new CustomEvent<Notice>('devtrack:notice', { detail: { message, upgrade } }));

export const errorMessage = (err: any): string =>
  err?.response?.data?.message || (err?.request ? "Can't reach the server. Check your connection and try again." : 'Something went wrong.');

export const notifyError = (err: any) => notify(errorMessage(err), err?.response?.data?.code === 'UPGRADE_REQUIRED');
