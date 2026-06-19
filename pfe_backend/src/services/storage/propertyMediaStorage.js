const { storageConfig } = require('../../config/propertyMediaStorage');
const localStorage = require('./localPropertyMediaStorage');
const cloudStorage = require('./cloudPropertyMediaStorage');

module.exports = storageConfig.mode === 'cloud' ? cloudStorage : localStorage;