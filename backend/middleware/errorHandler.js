const config = require('../config');

function notFound(req, res, next) {
  if (req.originalUrl.startsWith('/api/')) return res.status(404).json({ success: false, message: 'API endpoint not found.' });
  res.status(404).sendFile(require('path').join(__dirname, '..', '..', 'frontend', '404.html'));
}

// Central error handler: never leaks stack traces or SQL details to the browser.
function errorHandler(err, req, res, next) { // eslint-disable-line no-unused-vars
  if (err.type === 'entity.parse.failed') return res.status(400).json({ success: false, message: 'Malformed JSON body.' });
  if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ success: false, message: 'That record already exists.' });
  if (err.code === 'ER_ROW_IS_REFERENCED_2' || err.code === 'ER_ROW_IS_REFERENCED') return res.status(409).json({ success: false, message: 'Cannot delete this item because donors or requests still depend on it.' });
  if (err.status) return res.status(err.status).json({ success: false, message: err.message, details: err.details });
  if (config.env !== 'test') console.error('[ERROR]', err);
  res.status(500).json({ success: false, message: 'Something went wrong on the server. Please try again.' });
}
module.exports = { notFound, errorHandler };
