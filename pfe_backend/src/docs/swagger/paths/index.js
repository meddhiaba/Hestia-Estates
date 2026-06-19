const auth = require('./auth');
const health = require('./health');
const properties = require('./properties');
const agents = require('./agents');
const clients = require('./clients');
const appointments = require('./appointments');
const conversations = require('./conversations');
const reviews = require('./reviews');
const recommendations = require('./recommendations');

module.exports = {
    ...auth,
    ...health,
    ...properties,
    ...agents,
    ...clients,
    ...appointments,
    ...conversations,
    ...reviews,
    ...recommendations,
};
