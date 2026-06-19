const ApiError = require('../../utils/ApiError');

// Saves many.
async function saveMany() {
  throw ApiError.notImplemented('Cloud property media storage is not implemented yet');
}

// Handles delete by storage keys.
async function deleteByStorageKeys() {
  return;
}

module.exports = {
  saveMany,
  deleteByStorageKeys,
};

/*
function saveMany() { throw new Error('Cloud property media storage is not implemented yet');}
module.exports = { saveMany };
*/
