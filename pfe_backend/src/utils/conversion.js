// Handles to int.
function toInt(value) {
  const n = parseInt(value, 10);
  return isNaN(n) ? null : n;
}

// Handles to float.
function toFloat(value) {
  const n = parseFloat(value);
  return isNaN(n) ? null : n;
}

module.exports = { toInt, toFloat };