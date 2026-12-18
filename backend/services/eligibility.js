// ---------------------------------------------------------------------------
// Donor eligibility - ADMINISTRATIVE SEARCH-FILTERING RULES (not medical advice)
//
// Two separate things are derived for every donor (all computed in SQL on the server):
//
// contact_status  (may this donor be shown / contacted?)
//   not_eligible_for_contact : account suspended OR reviewer marked "not_eligible"
//   temporarily_unavailable  : donor chose "temporarily unavailable" OR the last recorded
//                              donation is fewer than ELIGIBILITY_DAYS days ago
//   available_for_contact    : none of the above
//
// review_status   (what do we know about medical clearance?)
//   medically_cleared        : an authorised reviewer cleared the donor AND the profile is verified
//   under_eligibility_review : everything else (new, edited, or unverified profiles)
//   not_eligible             : reviewer marked "not_eligible"
//
// Reaching ELIGIBILITY_DAYS never produces "medically_cleared". Final eligibility always
// needs professional medical screening at a blood bank or hospital.
// ---------------------------------------------------------------------------
const config = require('../config');

const CONTACT_STATUS_SQL = `
  CASE
    WHEN u.account_status <> 'active' OR d.eligibility_status = 'not_eligible' THEN 'not_eligible_for_contact'
    WHEN d.availability_status = 'temporarily_unavailable'
      OR (d.last_donation_date IS NOT NULL AND DATEDIFF(CURDATE(), d.last_donation_date) < ${Number(config.eligibilityDays)})
      THEN 'temporarily_unavailable'
    ELSE 'available_for_contact'
  END`;

const REVIEW_STATUS_SQL = `
  CASE
    WHEN d.eligibility_status = 'not_eligible' THEN 'not_eligible'
    WHEN d.eligibility_status = 'medically_cleared' AND d.profile_verified = 1 THEN 'medically_cleared'
    ELSE 'under_eligibility_review'
  END`;

const DAYS_SINCE_SQL = `CASE WHEN d.last_donation_date IS NULL THEN NULL ELSE DATEDIFF(CURDATE(), d.last_donation_date) END`;

const DISCLAIMER = 'Listing status is an administrative filter only. Final donation eligibility always requires professional medical screening.';

// Returns a human reason when a donor may NOT mark themselves "available".
function availabilityBlockReason(donor) {
  if (donor.eligibility_status === 'not_eligible') return 'A reviewer has marked your profile as not eligible for contact.';
  if (donor.days_since_last_donation !== null && donor.days_since_last_donation < config.eligibilityDays) {
    return `Your last recorded donation was ${donor.days_since_last_donation} day(s) ago. You can mark yourself available after ${config.eligibilityDays} days.`;
  }
  return null;
}

module.exports = { CONTACT_STATUS_SQL, REVIEW_STATUS_SQL, DAYS_SINCE_SQL, DISCLAIMER, availabilityBlockReason, days: config.eligibilityDays };
