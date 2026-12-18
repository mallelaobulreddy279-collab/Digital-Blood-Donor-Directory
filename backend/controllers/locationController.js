const Location = require('../models/Location');
const { asyncHandler, AppError } = require('../utils/errors');
const V = require('../utils/validators');

exports.states = asyncHandler(async (req, res) => res.json({ success: true, data: await Location.states() }));
exports.districts = asyncHandler(async (req, res) => res.json({ success: true, data: await Location.districts(req.params.state) }));
exports.cities = asyncHandler(async (req, res) => res.json({ success: true, data: await Location.cities(req.params.district, req.query.state) }));
exports.sectors = asyncHandler(async (req, res) => {
  const cityId = V.id(req.params.city, 'city');
  res.json({ success: true, data: await Location.sectors(cityId) });
});
