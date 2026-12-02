const { HttpError } = require('../middleware/errors');

function textField(value, label, limit, required = true) {
  if (!required && value == null) return '';
  if (typeof value !== 'string' || (required && !value.trim()) || value.trim().length > limit) {
    throw new HttpError(400, 'Check ' + label + ' (up to ' + limit + ' characters).');
  }
  return value.trim();
}

function count(value, label, min, max) {
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    throw new HttpError(400, label + ' must be a whole number between ' + min + ' and ' + max + '.');
  }
  return value;
}

function specifications(items) {
  if (!Array.isArray(items) || items.length > 25) throw new HttpError(400, 'Use up to 25 specifications.');
  return items.map(item => ({
    name: textField(item?.name, 'specification name', 60),
    value: textField(item?.value, 'specification value', 300),
  }));
}

module.exports = { textField, count, specifications };
