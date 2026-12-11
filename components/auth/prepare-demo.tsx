// The server-rendered HTML only names initial chunks. Include the public
// scripts and styles inserted by the journal's idle imports before going offline.
export async function prepareDemo(preloadDetails: () => Promise<unknown>) {
  if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator))
    return;
  const registration = await navigator.serviceWorker.ready;
  if (location.pathname !== "/demo") return;
  // An offline install also needs the late ritual steps, even when the
  // reader has never visited a reflection online.
  await preloadDetails();
  const assets = Array.from(
    document.querySelectorAll<HTMLScriptElement | HTMLLinkElement>(
      'script[src],link[rel="stylesheet"]',
    ),
    (element) =>
      element instanceof HTMLScriptElement ? element.src : element.href,
  );
  registration.active?.postMessage({ type: "prepare-demo", assets });
}
