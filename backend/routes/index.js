const express = require('express');
const { requireAuth, optionalAuth, requireRole } = require('../middleware/auth');
const auth = require('../controllers/authController');
const loc = require('../controllers/locationController');
const donor = require('../controllers/donorController');
const contact = require('../controllers/contactController');
const recip = require('../controllers/recipientController');
const reqs = require('../controllers/requestController');
const notif = require('../controllers/notificationController');
const admin = require('../controllers/adminController');
const rateLimit = require('express-rate-limit');
const config = require('../config');

const router = express.Router();
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false,
  skip: () => config.env === 'test', message: { success: false, message: 'Too many attempts. Please try again in 15 minutes.' } });

// ---- Authentication ----
router.get('/auth/csrf', auth.csrf);
router.post('/auth/register', authLimiter, auth.register);
router.post('/auth/login', authLimiter, auth.login);
router.post('/auth/admin-login', authLimiter, auth.adminLogin);
router.post('/auth/logout', auth.logout);
router.get('/auth/me', requireAuth, auth.me);
router.put('/auth/password', requireAuth, auth.changePassword);

// ---- Locations (public, read from MySQL) ----
router.get('/locations/states', loc.states);
router.get('/locations/districts/:state', loc.districts);
router.get('/locations/cities/:district', loc.cities);
router.get('/locations/sectors/:city', loc.sectors);

// ---- Donors ----
router.get('/public/stats', donor.publicStats);
router.get('/donors', donor.search);
router.get('/donors/profile', requireAuth, requireRole('donor'), donor.getProfile);
router.put('/donors/profile', requireAuth, requireRole('donor'), donor.updateProfile);
router.put('/donors/availability', requireAuth, requireRole('donor'), donor.updateAvailability);
router.get('/donors/history', requireAuth, requireRole('donor'), donor.history);
router.post('/donors/history', requireAuth, requireRole('donor'), donor.addHistory);
router.get('/donors/:id', donor.getPublic);

// ---- Controlled contact requests ----
router.post('/contact-requests', requireAuth, requireRole('donor', 'recipient'), contact.create);
router.get('/contact-requests/sent', requireAuth, requireRole('donor', 'recipient'), contact.sent);
router.get('/contact-requests/received', requireAuth, requireRole('donor'), contact.received);
router.put('/contact-requests/:id', requireAuth, requireRole('donor'), contact.respond);

// ---- Recipients ----
router.get('/recipients/profile', requireAuth, requireRole('recipient'), recip.getProfile);
router.put('/recipients/profile', requireAuth, requireRole('recipient'), recip.updateProfile);

// ---- Blood requests ----
router.post('/requests', requireAuth, requireRole('recipient'), reqs.create);
router.get('/requests', requireAuth, requireRole('recipient', 'admin'), reqs.list);
router.get('/requests/relevant', requireAuth, requireRole('donor'), reqs.relevant);
router.post('/requests/:id/respond', requireAuth, requireRole('donor'), reqs.respond);
router.get('/requests/:id', requireAuth, requireRole('recipient', 'admin'), reqs.get);
router.put('/requests/:id/status', requireAuth, requireRole('recipient', 'admin'), reqs.updateStatus);

// ---- Notifications ----
router.get('/notifications', requireAuth, notif.list);
router.put('/notifications/read-all', requireAuth, notif.markAllRead);
router.put('/notifications/:id/read', requireAuth, notif.markRead);

// ---- Admin (every route requires an authenticated admin) ----
const A = express.Router();
A.use(requireAuth, requireRole('admin'));
A.get('/dashboard', admin.dashboard);
A.get('/donors', admin.donors);
A.get('/donors/:id/history', admin.donorHistory);
A.put('/donors/:id/eligibility', admin.setEligibility);
A.put('/donations/:id', admin.setDonationStatus);
A.get('/recipients', admin.recipients);
A.get('/requests', (req, res, next) => reqs.list(req, res, next));
A.put('/users/:id/status', admin.setUserStatus);
A.put('/users/:id/verify', admin.verifyUser);
A.get('/cities', admin.listCities);
A.get('/sectors', admin.listSectors);
A.post('/cities', admin.addCity);
A.delete('/cities/:id', admin.deleteCity);
A.post('/sectors', admin.addSector);
A.delete('/sectors/:id', admin.deleteSector);
A.post('/notifications', admin.broadcast);
A.get('/activity', admin.activity);
A.get('/reports', admin.reports);
A.get('/settings', admin.settings);
router.use('/admin', A);

module.exports = router;
