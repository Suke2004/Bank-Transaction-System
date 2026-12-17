const systemConfigModel = require("../models/systemConfig.model");

/**
 * Fetches a system configuration value by key, returning fallback if missing or on error.
 *
 * @param {string} key
 * @param {*} fallback
 */
async function getConfigValue(key, fallback) {
  try {
    const config = await systemConfigModel.findOne({ key }).lean();
    return config && config.value !== undefined && config.value !== null ? config.value : fallback;
  } catch {
    return fallback;
  }
}

module.exports = { getConfigValue };
