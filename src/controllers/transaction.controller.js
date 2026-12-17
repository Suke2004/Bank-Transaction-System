const crypto = require("crypto");
const transactionModel = require("../models/transaction.model");
const ledgerModel = require("../models/ledger.model");
const accountModel = require("../models/account.model");
const pinService = require("../services/pin.service");
const otpService = require("../services/otp.service");
const notificationService = require("../services/notification.service");
const csvExportService = require("../services/csvExport.service");
const mongoose = require("mongoose");
const asyncHandler = require("../utils/asyncHandler");
const logAudit = require("../utils/audit");
const logger = require("../utils/logger");
const { paiseToRupees, formatRupees } = require("../utils/currency");
const { getConfigValue } = require("../utils/config");
const { serializeTransaction } = require("../utils/serializers");
const { escapeRegex } = require("../utils/regex");

/**
 * POST /api/v1/transaction
 * Processes a transfer from one account to another, protecting with PIN and high-value OTP.
 */
const createTransaction = asyncHandler(async (req, res) => {
  const { fromAccount, toAccount, amount: amountPaise, idempotencyKey, pin, description, otpToken, rail = "INTERNAL" } = req.body;
  const userId = req.user._id;
  const allowedRails = ["INTERNAL", "IMPS", "NEFT", "RTGS"];
  const normalizedRail = allowedRails.includes(String(rail).toUpperCase()) ? String(rail).toUpperCase() : "INTERNAL";
  const utr = `BLR${Date.now().toString().slice(-8)}${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

  // 1. Check idempotency FIRST before PIN, OTP, or balance side effects
  const existing = await transactionModel.findOne({ idempotencyKey });
  if (existing) {
    const ownedFromAccount = await accountModel.findOne({ _id: existing.fromAccount, user: userId }).lean();
    if (!ownedFromAccount) {
      return res.status(409).json({ message: "Idempotency key already used" });
    }
    if (existing.status === "COMPLETED") {
      return res.status(200).json({
        message: "Transaction already processed",
        transaction: serializeTransaction(existing),
      });
    }
    if (existing.status === "PENDING") {
      return res.status(200).json({ message: "Transaction is still processing" });
    }
    if (existing.status === "FAILED") {
      return res.status(409).json({ message: "Previous attempt with this idempotency key failed; please retry with a new key" });
    }
  }

  // 2. Load accounts and verify ownership, status, currency, and fraud flags
  const [fromUserAccount, toUserAccount] = await Promise.all([
    accountModel.findOne({ _id: fromAccount, user: userId }),
    accountModel.findOne({ _id: toAccount }),
  ]);

  if (!fromUserAccount) {
    return res.status(400).json({ message: "Sender account not found or access denied" });
  }
  if (!toUserAccount) {
    return res.status(400).json({ message: "Beneficiary account not found" });
  }

  if (fromAccount.toString() === toAccount.toString()) {
    return res.status(400).json({ message: "Sender and receiver accounts must be different" });
  }

  if (fromUserAccount.status !== "ACTIVE") {
    return res.status(400).json({ message: "Sender account is not ACTIVE" });
  }
  if (toUserAccount.status !== "ACTIVE") {
    return res.status(400).json({ message: "Recipient account is not ACTIVE" });
  }

  if (fromUserAccount.currency !== toUserAccount.currency) {
    return res.status(400).json({ message: "Cross-currency transfers are not supported" });
  }

  if (fromUserAccount.isFlaggedFraud || toUserAccount.isFlaggedFraud) {
    return res.status(403).json({ message: "Transaction blocked due to potential security risks" });
  }

  // 3. Verify transaction PIN
  const isPinValid = await pinService.verifyPin(userId, pin);
  if (!isPinValid) {
    return res.status(400).json({ message: "Incorrect transaction PIN" });
  }

  // 4. Check high-value OTP verification
  const highValueThreshold = Number(await getConfigValue("HIGH_VALUE_THRESHOLD_PAISE", 1000000)) || 1000000;

  if (amountPaise >= highValueThreshold) {
    if (!otpToken) {
      await otpService.sendOtpEmail(userId, "HIGH_VALUE_TRANSFER");
      return res.status(200).json({
        pendingOtp: true,
        thresholdRupees: paiseToRupees(highValueThreshold),
        message: "High-value transfer requires OTP verification. An OTP has been sent to your email.",
      });
    }

    const isOtpValid = await otpService.verifyOtp(userId, "HIGH_VALUE_TRANSFER", otpToken);
    if (!isOtpValid) {
      return res.status(401).json({ message: "Invalid or expired high-value transfer OTP" });
    }
  }

  // 5. Execute Double-Entry transfer atomically inside a MongoDB session with account write-lock
  const dailyLimit =
    fromUserAccount.dailyLimit !== null && fromUserAccount.dailyLimit !== undefined
      ? fromUserAccount.dailyLimit
      : Number(await getConfigValue("MAX_DAILY_TRANSFER_PAISE", 10000000)) || 10000000;

  let transaction;
  const session = await mongoose.startSession();

  try {
    session.startTransaction();

    // Acquire a WiredTiger document write lock on sender account so concurrent transfers serialize
    const lockedSender = await accountModel.findOneAndUpdate(
      { _id: fromUserAccount._id, user: userId, status: "ACTIVE", isFlaggedFraud: false },
      { $inc: { txSeq: 1 } },
      { session, new: true }
    );
    if (!lockedSender) {
      const err = new Error("Sender account is unavailable or restricted");
      err.statusCode = 400;
      throw err;
    }

    // Check daily transfer limit inside the session
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);

    const todayTransfers = await transactionModel
      .aggregate([
        {
          $match: {
            fromAccount: lockedSender._id,
            status: "COMPLETED",
            createdAt: { $gte: startOfDay, $lte: endOfDay },
          },
        },
        {
          $group: {
            _id: null,
            totalSent: { $sum: "$amount" },
          },
        },
      ])
      .session(session);

    const totalSentToday = todayTransfers[0]?.totalSent || 0;
    if (totalSentToday + amountPaise > dailyLimit) {
      const err = new Error(
        `Transaction exceeds daily limit of ₹${(dailyLimit / 100).toFixed(2)}. Sent today: ₹${(totalSentToday / 100).toFixed(2)}, requesting: ₹${(amountPaise / 100).toFixed(2)}`
      );
      err.statusCode = 400;
      throw err;
    }

    // Check sender balance inside the session
    const balancePaise = await lockedSender.getBalance(session);
    if (balancePaise < amountPaise) {
      const err = new Error(
        `Insufficient balance. Current balance is ${formatRupees(balancePaise)}, requested amount is ${formatRupees(amountPaise)}`
      );
      err.statusCode = 400;
      throw err;
    }

    const senderAfterPaise = balancePaise - amountPaise;
    const updatedReceiver = await accountModel.findOneAndUpdate(
      { _id: toAccount },
      { $inc: { balance: amountPaise, txSeq: 1 } },
      { returnDocument: "after", session }
    );
    await accountModel.findOneAndUpdate(
      { _id: fromAccount },
      { $inc: { balance: -amountPaise } },
      { session }
    );

    transaction = (
      await transactionModel.create(
        [
          {
            fromAccount,
            toAccount,
            amount: amountPaise,
            idempotencyKey,
            description: description || "",
            rail: normalizedRail,
            utr,
            status: "PENDING",
          },
        ],
        { session }
      )
    )[0];

    await ledgerModel.create(
      [
        {
          account: fromAccount,
          amount: amountPaise,
          transaction: transaction._id,
          type: "DEBIT",
          balanceAfter: senderAfterPaise,
        },
      ],
      { session }
    );

    await ledgerModel.create(
      [
        {
          account: toAccount,
          amount: amountPaise,
          transaction: transaction._id,
          type: "CREDIT",
          balanceAfter: updatedReceiver?.balance ?? null,
        },
      ],
      { session }
    );

    await transactionModel.findOneAndUpdate(
      { _id: transaction._id },
      { status: "COMPLETED" },
      { session }
    );

    await session.commitTransaction();
    transaction.status = "COMPLETED";
  } catch (error) {
    await session.abortTransaction();

    if (error.statusCode && error.statusCode < 500) {
      return res.status(error.statusCode).json({ message: error.message });
    }

    logger.error("Transaction failed — session aborted", {
      idempotencyKey,
      fromAccount,
      toAccount,
      amountPaise,
      error: error.message,
    });

    if (transaction?._id) {
      await transactionModel
        .findOneAndUpdate({ _id: transaction._id }, { status: "FAILED" })
        .catch((markErr) =>
          logger.error("Failed to mark transaction as FAILED", {
            transactionId: transaction._id,
            error: markErr.message,
          })
        );
    }

    logAudit(req, "TRANSACTION_FAILED", {
      idempotencyKey,
      fromAccount,
      toAccount,
      amountPaise,
      error: error.message,
    });

    return res.status(500).json({
      message: "Transaction processing failed, please retry after some time",
    });
  } finally {
    session.endSession();
  }

  // 6. Post-commit side effects
  logAudit(req, "TRANSACTION_COMPLETED", {
    transactionId: transaction._id,
    fromAccount,
    toAccount,
    amountPaise,
  });

  notificationService.notifyTransferSent(userId, amountPaise, toAccount, transaction._id).catch((err) => {
    logger.error("Failed to send transfer sent notification", { error: err.message });
  });

  notificationService.notifyTransferReceived(toUserAccount.user, amountPaise, fromAccount, transaction._id).catch((err) => {
    logger.error("Failed to send transfer received notification", { error: err.message });
  });

  return res.status(201).json({
    message: "Transaction completed successfully",
    transaction: serializeTransaction(transaction),
  });
});

/**
 * POST /api/v1/transaction/system/initial-funds (system/teller/manager/admin privilege only)
 */
const createInitialFundsTransaction = asyncHandler(async (req, res) => {
  const { toAccount, amount: amountPaise, idempotencyKey } = req.body;

  const existing = await transactionModel.findOne({ idempotencyKey });
  if (existing) {
    if (existing.status === "COMPLETED") {
      return res.status(200).json({
        message: "Initial funds transaction already processed",
        transaction: serializeTransaction(existing),
      });
    }
    return res.status(409).json({ message: "Idempotency key already used" });
  }

  const toUserAccount = await accountModel.findOne({ _id: toAccount });
  if (!toUserAccount) {
    return res.status(400).json({ message: "Invalid toAccount" });
  }
  if (toUserAccount.status !== "ACTIVE") {
    return res.status(400).json({ message: "Can only fund ACTIVE accounts" });
  }

  let fromUserAccount = await accountModel.findOne({ user: req.user._id });
  if (!fromUserAccount) {
    fromUserAccount = await accountModel.create({
      user: req.user._id,
      nickname: "Bank Reserve Pool",
    });
  }

  const session = await mongoose.startSession();
  let transaction;

  try {
    session.startTransaction();

    const updatedFrom = await accountModel.findOneAndUpdate(
      { _id: fromUserAccount._id },
      { $inc: { balance: -amountPaise, txSeq: 1 } },
      { returnDocument: "after", session }
    );
    const updatedTo = await accountModel.findOneAndUpdate(
      { _id: toAccount },
      { $inc: { balance: amountPaise, txSeq: 1 } },
      { returnDocument: "after", session }
    );

    transaction = (
      await transactionModel.create(
        [
          {
            fromAccount: fromUserAccount._id,
            toAccount,
            amount: amountPaise,
            idempotencyKey,
            description: "Initial funding from bank reserve",
            rail: "SYSTEM",
            utr: `BLR${Date.now().toString().slice(-8)}${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
            status: "PENDING",
          },
        ],
        { session }
      )
    )[0];

    await ledgerModel.create(
      [
        {
          account: fromUserAccount._id,
          amount: amountPaise,
          transaction: transaction._id,
          type: "DEBIT",
          balanceAfter: updatedFrom?.balance ?? null,
        },
      ],
      { session }
    );

    await ledgerModel.create(
      [
        {
          account: toAccount,
          amount: amountPaise,
          transaction: transaction._id,
          type: "CREDIT",
          balanceAfter: updatedTo?.balance ?? null,
        },
      ],
      { session }
    );

    transaction.status = "COMPLETED";
    await transaction.save({ session });

    await session.commitTransaction();
  } catch (error) {
    await session.abortTransaction();

    logger.error("Initial funds transaction failed — session aborted", {
      idempotencyKey,
      toAccount,
      amountPaise,
      error: error.message,
    });

    return res.status(500).json({ message: "Initial funds transaction failed, please retry" });
  } finally {
    session.endSession();
  }

  logAudit(req, "INITIAL_FUNDS_ADDED", {
    transactionId: transaction._id,
    toAccount,
    amountPaise,
  });

  notificationService.notifyTransferReceived(toUserAccount.user, amountPaise, fromUserAccount._id, transaction._id).catch((err) => {
    logger.error("Failed to send initial funds received notification", { error: err.message });
  });

  return res.status(201).json({
    message: "Initial funds transaction completed successfully",
    transaction: serializeTransaction(transaction),
  });
});

/**
 * Helper to fetch transactions query with advanced filters
 */
const buildTransactionsQuery = async (userId, queryParams) => {
  const { status, direction, from, to, search } = queryParams;

  const userAccounts = await accountModel.find({ user: userId }).select("_id").lean();
  const accountIds = userAccounts.map((a) => a._id);

  if (accountIds.length === 0) {
    return { filter: null, accountIds: [] };
  }

  const filter = {};

  if (direction === "SENT") {
    filter.fromAccount = { $in: accountIds };
  } else if (direction === "RECEIVED") {
    filter.toAccount = { $in: accountIds };
  } else {
    filter.$or = [{ fromAccount: { $in: accountIds } }, { toAccount: { $in: accountIds } }];
  }

  if (status) {
    filter.status = status.toUpperCase();
  }

  if (from || to) {
    filter.createdAt = {};
    if (from) {
      const fromDate = new Date(from);
      if (!Number.isNaN(fromDate.getTime())) filter.createdAt.$gte = fromDate;
    }
    if (to) {
      const toDate = new Date(to);
      if (!Number.isNaN(toDate.getTime())) {
        toDate.setHours(23, 59, 59, 999);
        filter.createdAt.$lte = toDate;
      }
    }
    if (Object.keys(filter.createdAt).length === 0) delete filter.createdAt;
  }

  if (search) {
    filter.description = { $regex: escapeRegex(search), $options: "i" };
  }

  return { filter, accountIds };
};

/**
 * GET /api/v1/transaction
 */
const getTransactionHistory = asyncHandler(async (req, res) => {
  const { filter } = await buildTransactionsQuery(req.user._id, req.query);

  if (!filter) {
    return res.status(200).json({
      transactions: [],
      pagination: { page: 1, limit: 20, total: 0, pages: 0 },
    });
  }

  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));
  const skip = (page - 1) * limit;

  const [transactions, total] = await Promise.all([
    transactionModel
      .find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate({ path: "fromAccount", select: "nickname user", populate: { path: "user", select: "_id name email" } })
      .populate({ path: "toAccount", select: "nickname user", populate: { path: "user", select: "_id name email" } })
      .lean(),
    transactionModel.countDocuments(filter),
  ]);

  const serialized = transactions.map((tx) => ({
    ...tx,
    amount: paiseToRupees(tx.amount),
  }));

  res.status(200).json({
    transactions: serialized,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
    },
  });
});

/**
 * GET /api/v1/transaction/export/csv
 */
const exportTransactionsCsv = asyncHandler(async (req, res) => {
  const { filter } = await buildTransactionsQuery(req.user._id, req.query);

  if (!filter) {
    return res.status(400).send("No accounts found for this user");
  }

  const transactions = await transactionModel
    .find(filter)
    .sort({ createdAt: -1 })
    .populate({ path: "fromAccount", populate: { path: "user", select: "name" } })
    .populate({ path: "toAccount", populate: { path: "user", select: "name" } });

  const csvData = await csvExportService.exportTransactionsCsv(transactions);

  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", `attachment; filename=transactions-${Date.now()}.csv`);
  res.status(200).send(csvData);
});

/**
 * GET /api/v1/transaction/:id
 */
const getTransactionById = asyncHandler(async (req, res) => {
  const userAccounts = await accountModel.find({ user: req.user._id }).select("_id").lean();
  const accountIds = userAccounts.map((a) => a._id);

  const transaction = await transactionModel
    .findOne({
      _id: req.params.id,
      $or: [{ fromAccount: { $in: accountIds } }, { toAccount: { $in: accountIds } }],
    })
    .populate({ path: "fromAccount", populate: { path: "user", select: "_id name email" } })
    .populate({ path: "toAccount", populate: { path: "user", select: "_id name email" } });

  if (!transaction) {
    return res.status(404).json({ message: "Transaction not found" });
  }

  res.status(200).json({ transaction: serializeTransaction(transaction) });
});

module.exports = {
  createTransaction,
  createInitialFundsTransaction,
  getTransactionHistory,
  exportTransactionsCsv,
  getTransactionById,
};
