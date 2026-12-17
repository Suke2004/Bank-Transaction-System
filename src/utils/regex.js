/**
 * Escapes special regular expression characters in user-provided search strings
 * to prevent ReDoS and unintended regex matching in MongoDB $regex queries.
 *
 * @param {string} value
 * @returns {string}
 */
function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

module.exports = { escapeRegex };
