// Rebuilds a separate test database (blood_donor_directory_test) so tests never touch your real data.
process.env.DB_NAME = 'blood_donor_directory_test';
process.argv.push('--reset');
require('./setup-db');
