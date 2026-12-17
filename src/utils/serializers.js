const { paiseToRupees } = require("./currency");

/**
 * Serialises a transaction document for API responses.
 * Converts the internal paise amount back to rupees for the client.
 */
function serializeTransaction(tx) {
  if (!tx) return null;
  const obj = tx.toObject ? tx.toObject() : { ...tx };
  return { ...obj, amount: paiseToRupees(obj.amount) };
}

/**
 * Serialises an account document for API responses.
 * Converts internal paise fields (dailyLimit, balance) to rupees.
 */
function serializeAccount(acc, balancePaise = null) {
  if (!acc) return null;
  const obj = acc.toObject ? acc.toObject() : { ...acc };
  const serialized = {
    ...obj,
    dailyLimit:
      obj.dailyLimit !== null && obj.dailyLimit !== undefined
        ? paiseToRupees(obj.dailyLimit)
        : null,
  };

  if (balancePaise !== null) {
    serialized.balance = paiseToRupees(balancePaise);
    serialized.balancePaise = balancePaise;
  }

  return serialized;
}

module.exports = {
  serializeTransaction,
  serializeAccount,
};
