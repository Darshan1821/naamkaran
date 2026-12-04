/** Loads the "Elegant script" heading face once (only families who choose it, and its preview, need it). */
export function loadScriptFont(doc: Document): void {
  if (doc.getElementById('nk-script-font')) return;
  const link = doc.createElement('link');
  link.id = 'nk-script-font';
  link.rel = 'stylesheet';
  link.href = 'https://fonts.googleapis.com/css2?family=Dancing+Script:wght@600;700&display=swap';
  doc.head.appendChild(link);
}
