/*
 * Places an action popup to the left of the right sidebar.
 * The popup's right edge overlaps the sidebar by 2px,
 * and its top lines up with the button, same as a Figma color picker.
 */

export const POPUP_OVERLAP = 2;
const MARGIN = 8;

export function placeBesideSidebar(
  anchor: HTMLElement,
  panel: HTMLElement,
  companionWidth = 0,
) {
  const sidebar = anchor.closest("aside");
  const side = sidebar?.getBoundingClientRect();
  const box = anchor.getBoundingClientRect();
  const width = panel.offsetWidth;
  const height = panel.offsetHeight;
  const right = (side?.left ?? box.left) + POPUP_OVERLAP;
  let left = right - width;
  if (companionWidth > 0) left = Math.max(left, companionWidth - POPUP_OVERLAP + MARGIN);
  left = Math.max(MARGIN, Math.min(left, window.innerWidth - width - MARGIN));
  let top = box.top;
  if (height > 0) {
    top = Math.max(MARGIN, Math.min(top, window.innerHeight - height - MARGIN));
  }
  return { top: Math.round(top), left: Math.round(left) };
}

export function trackBesideSidebar(
  anchor: HTMLElement,
  panel: HTMLElement,
  place: () => void,
) {
  place();
  const sidebar = anchor.closest("aside");
  const observer = new ResizeObserver(place);
  observer.observe(panel);
  if (sidebar) observer.observe(sidebar);
  window.addEventListener("resize", place);
  window.addEventListener("scroll", place, true);
  return () => {
    observer.disconnect();
    window.removeEventListener("resize", place);
    window.removeEventListener("scroll", place, true);
  };
}
