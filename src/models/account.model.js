const mongoose = require("mongoose");
const ledgerModel = require('./ledger.model');

const accountSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "user",
        required: [true, "Account must be associated with a user"],
        index: true
    },
    status: {
        type: String,
        enum: { values: ["ACTIVE", "FROZEN", "CLOSED"], message: "Status can be either ACTIVE, FROZEN or CLOSED" },
        default: "ACTIVE"
    },
    currency: {
        type: String,
        required: [true, "Currency is required for creating an account"],
        default: "INR",
    },
    nickname: {
        type: String,
        maxLength: [50, "Nickname cannot exceed 50 characters"],
        default: "",
    },
    dailyLimit: {
        type: Number,
        default: null, // null means use system config default
    },
    isFlaggedFraud: {
        type: Boolean,
        default: false,
    },
    txSeq: {
        type: Number,
        default: 0,
    },
    balance: {
        type: Number,
        default: 0, // Materialized balance in integer paise, updated atomically with Ledger entries
    },
}, {
    timestamps: true,
});

accountSchema.index({ user: 1, status: 1 });

accountSchema.methods.getBalance = async function (session = null) {
    if (typeof this.balance === "number" && this.txSeq > 0) {
        return this.balance;
    }
    return accountModel.reconcileBalance(this._id, session);
};

/**
 * Reconciles and returns the authoritative balance from the append-only Ledger.
 */
accountSchema.statics.reconcileBalance = async function (accountId, session = null) {
    const pipeline = [
        { $match: { account: accountId } },
        {
            $group: {
                _id: null,
                totalDebit: {
                    $sum: {
                        $cond: [{ $eq: ["$type", "DEBIT"] }, "$amount", 0]
                    }
                },
                totalCredit: {
                    $sum: {
                        $cond: [{ $eq: ["$type", "CREDIT"] }, "$amount", 0]
                    }
                }
            }
        },
        {
            $project: {
                _id: 0,
                balance: { $subtract: ["$totalCredit", "$totalDebit"] }
            }
        }
    ];

    const agg = ledgerModel.aggregate(pipeline);
    if (session) agg.session(session);
    const balanceData = await agg;

    return balanceData[0]?.balance || 0;
};

/**
 * Computes balances for multiple accounts in a single aggregation query.
 * Returns a Map<string, number> mapping accountId.toString() -> balancePaise.
 */
accountSchema.statics.getBalancesMap = async function (accountIds, session = null) {
    if (!accountIds || accountIds.length === 0) return new Map();

    const agg = ledgerModel.aggregate([
        { $match: { account: { $in: accountIds } } },
        {
            $group: {
                _id: "$account",
                totalDebit: {
                    $sum: { $cond: [{ $eq: ["$type", "DEBIT"] }, "$amount", 0] }
                },
                totalCredit: {
                    $sum: { $cond: [{ $eq: ["$type", "CREDIT"] }, "$amount", 0] }
                }
            }
        },
        {
            $project: {
                balance: { $subtract: ["$totalCredit", "$totalDebit"] }
            }
        }
    ]);
    if (session) agg.session(session);
    const rows = await agg;

    const map = new Map();
    for (const row of rows) {
        map.set(row._id.toString(), row.balance || 0);
    }
    return map;
};

const accountModel = mongoose.model("account", accountSchema);

module.exports = accountModel;