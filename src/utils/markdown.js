import DOMPurify from 'dompurify'

// Allow the full HTML5 profile so ChatGPT's content (images, tables, code, links) renders intact.
// ALLOW_DATA_ATTR is off to avoid data-* leaking custom attributes.
export function sanitizeHtml(html) {
  return DOMPurify.sanitize(html, {
    USE_PROFILES: { html: true },
    ADD_ATTR: ['class', 'target', 'rel'],
    ALLOW_DATA_ATTR: false,
  });
}
