// Safari can report both pageshow and visibilitychange for the same return.
export function onForeground(view: Window, refresh: () => void) {
  const { document, navigator } = view;
  let pending = document.hidden;

  const markHidden = () => { pending = true; };
  const resume = () => {
    if (!pending || document.hidden || navigator.onLine === false) return;
    pending = false;
    refresh();
  };
  const onVisibility = () => {
    if (document.hidden) markHidden();
    else resume();
  };

  document.addEventListener('visibilitychange', onVisibility);
  view.addEventListener('pagehide', markHidden);
  view.addEventListener('pageshow', resume);
  view.addEventListener('online', resume);
  return () => {
    document.removeEventListener('visibilitychange', onVisibility);
    view.removeEventListener('pagehide', markHidden);
    view.removeEventListener('pageshow', resume);
    view.removeEventListener('online', resume);
  };
}
