'use strict';
const OWNED_SCRIPT = '<script src="/__linux/uri-compat.js"></script>';
function adaptIndexHtml(original) {
  if (typeof original !== 'string' || original.length > 4 * 1024 * 1024) throw new Error('INDEX_INPUT_INVALID');
  // The shipped index closes body before its synchronous application scripts.
  // Angular's config queue must be extended after mainApp exists but before the
  // parser reaches EOF and DOM-ready auto-bootstrap invokes that queue.
  const html = original.split(OWNED_SCRIPT + '\n').join('').split(OWNED_SCRIPT).join('');
  const libraries = html.indexOf('app/js/libraries.all.min.js');
  const framework = html.indexOf('app/js/angular.all.min.js');
  const services = html.indexOf('app/js/services.all.min.js');
  const end = html.lastIndexOf('</html>');
  if (!(libraries >= 0 && framework > libraries && services > framework && end > services)) {
    throw new Error('INDEX_SCRIPT_ORDER_UNSUPPORTED');
  }
  return html.slice(0, end) + OWNED_SCRIPT + '\n' + html.slice(end);
}
module.exports = { adaptIndexHtml };
