const path = require('path');
const express = require('express');
const helmet = require('helmet');
const session = require('express-session');
const rateLimit = require('express-rate-limit');
const config = require('./config');
const routes = require('./routes');
const { csrfProtection } = require('./middleware/csrf');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();
const root = path.join(__dirname, '..');
app.disable('x-powered-by');

// Helmet security headers + a strict Content-Security-Policy (all scripts/styles are served from this origin).
app.use(helmet({
  contentSecurityPolicy: { directives: {
    defaultSrc: ["'self'"], scriptSrc: ["'self'"], styleSrc: ["'self'", "'unsafe-inline'"],
    imgSrc: ["'self'", 'data:'], fontSrc: ["'self'"], connectSrc: ["'self'"], objectSrc: ["'none'"],
    frameAncestors: ["'none'"], baseUri: ["'self'"], formAction: ["'self'"],
    upgradeInsecureRequests: config.cookieSecure ? [] : null
  } }
}));
app.use(express.json({ limit: '50kb' }));

app.use(session({
  name: 'bdd.sid', secret: config.sessionSecret, resave: false, saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', secure: config.cookieSecure, maxAge: 2 * 60 * 60 * 1000 }
}));

app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, limit: 600, standardHeaders: true, legacyHeaders: false, skip: () => config.env === 'test' }));
app.use('/api', (req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
app.use('/api', csrfProtection, routes);

// Front-end libraries are served from node_modules, so the app works offline after `npm install`.
const nm = p => path.join(root, 'node_modules', p);
app.use('/vendor/bootstrap', express.static(nm('bootstrap/dist')));
app.use('/vendor/fontawesome', express.static(nm('@fortawesome/fontawesome-free')));
app.use('/vendor/chartjs', express.static(nm('chart.js/dist')));
app.use(express.static(path.join(root, 'frontend'), { extensions: ['html'] }));

app.use(notFound);
app.use(errorHandler);
module.exports = app;
