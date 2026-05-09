// highlight.js common bundle — includes ~35 most-used languages.
// Imported statically but only called after render, keeping it off the critical path.
import hljs from 'highlight.js/lib/common'

export function highlightAll(container) {
  container.querySelectorAll('pre code').forEach(block => {
    // hljs skips elements already marked data-highlighted="yes"
    hljs.highlightElement(block);
  });
}
