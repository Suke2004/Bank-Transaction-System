const crypto = require("crypto");
const otpModel = require("../models/otp.model");
const userModel = require("../models/user.model");
const emailService = require("./email.service");
const { getConfigValue } = require("../utils/config");

// Hash helper using SHA-256
const hashOtp = (otp) => {
  return crypto.createHash("sha256").update(otp).digest("hex");
};

/**
 * Generates a random 6-digit OTP, deletes any active OTPs for this user and purpose,
 * hashes the new OTP, stores it in the database, and returns the raw OTP.
 */
const generateAndStoreOtp = async (userId, purpose) => {
  // Generate 6-digit code (100000 to 999999 inclusive)
  const rawOtp = crypto.randomInt(100000, 1000000).toString();
  const otpHash = hashOtp(rawOtp);

  // Delete previous active OTPs for the user and purpose to prevent token pile-up
  await otpModel.deleteMany({ user: userId, purpose });

  const expiryMinutes = Number(await getConfigValue("OTP_EXPIRY_MINUTES", 10)) || 10;
  const expiresAt = new Date(Date.now() + expiryMinutes * 60 * 1000);

  await otpModel.create({
    user: userId,
    otpHash,
    purpose,
    expiresAt,
    attempts: 0,
    used: false,
  });

  return rawOtp;
};

/**
 * Verifies the raw OTP against the hashed value in the database.
 * Atomically increments attempts to prevent concurrent brute-force races.
 * Returns boolean.
 */
const verifyOtp = async (userId, purpose, rawOtp) => {
  if (!rawOtp) return false;

  const now = new Date();
  const otpDoc = await otpModel.findOneAndUpdate(
    {
      user: userId,
      purpose,
      used: false,
      expiresAt: { $gt: now },
      attempts: { $lt: 3 },
    },
    { $inc: { attempts: 1 } },
    { new: true }
  );

  if (!otpDoc) return false;

  const matches = otpDoc.otpHash === hashOtp(rawOtp);
  if (matches) {
    const claimed = await otpModel.findOneAndUpdate(
      { _id: otpDoc._id, used: false },
      { $set: { used: true } },
      { new: true }
    );
    return Boolean(claimed);
  }

  // Invalidate immediately on the 3rd failed attempt
  if (otpDoc.attempts >= 3) {
    await otpModel.updateOne({ _id: otpDoc._id }, { $set: { used: true } });
  }

  return false;
};

/**
 * Generates an OTP and sends it to the user's email
 */
const sendOtpEmail = async (userId, purpose) => {
  const user = await userModel.findById(userId);
  if (!user) throw new Error("User not found");

  const rawOtp = await generateAndStoreOtp(userId, purpose);
  if (process.env.NODE_ENV === "development") {
    console.log(`\n🔑 [DEV FALLBACK] OTP sent to ${user.email} for ${purpose}: ${rawOtp}\n`);
  }
  await emailService.sendOtpEmail(user.email, user.name, rawOtp, purpose);
};

module.exports = {
  generateAndStoreOtp,
  verifyOtp,
  sendOtpEmail,
  hashOtp,
};
