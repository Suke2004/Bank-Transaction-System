const express = require("express");
const authController = require("../controllers/auth.controller");
const { authMiddleware } = require("../middleware/auth.middleware");
const {
  validateRegister,
  validateLogin,
  validateVerifyEmailOrLoginOtp,
  validateForgotPassword,
  validateResetPassword,
  validateResendOtp,
  validateSendAuthOtp,
  validateChangePassword,
  validateChangeName,
  validateNotificationPrefs,
  validatePin,
  validateChangePin,
  validateObjectIdParam,
} = require("../middleware/validate.middleware");

const router = express.Router();

/* ─── PUBLIC ROUTES ──────────────────────────────────────────────────── */

/* POST /api/v1/auth/register */
router.post("/register", validateRegister, authController.userRegisterController);

/* POST /api/v1/auth/verify-email */
router.post("/verify-email", validateVerifyEmailOrLoginOtp, authController.verifyEmailController);

/* POST /api/v1/auth/login */
router.post("/login", validateLogin, authController.userLoginController);

/* POST /api/v1/auth/verify-login-otp */
router.post("/verify-login-otp", validateVerifyEmailOrLoginOtp, authController.verifyLoginOtpController);

/* POST /api/v1/auth/refresh */
router.post("/refresh", authController.refreshTokenController);

/* POST /api/v1/auth/logout */
router.post("/logout", authController.userLogoutController);

/* POST /api/v1/auth/forgot-password */
router.post("/forgot-password", validateForgotPassword, authController.sendForgotPasswordOtpController);

/* POST /api/v1/auth/reset-password */
router.post("/reset-password", validateResetPassword, authController.resetPasswordController);

/* POST /api/v1/auth/resend-otp (public OTP purposes only) */
router.post("/resend-otp", validateResendOtp, authController.resendOtpController);

/* ─── PROTECTED ROUTES (Requires Auth) ───────────────────────────────── */

/* POST /api/v1/auth/send-otp (authenticated OTP purposes only) */
router.post("/send-otp", authMiddleware, validateSendAuthOtp, authController.sendAuthOtpController);

/* GET /api/v1/auth/me */
router.get("/me", authMiddleware, authController.getMeController);

/* PATCH /api/v1/auth/change-password */
router.patch("/change-password", authMiddleware, validateChangePassword, authController.changePasswordController);

/* PATCH /api/v1/auth/change-name */
router.patch("/change-name", authMiddleware, validateChangeName, authController.changeNameController);

/* POST /api/v1/auth/pin/setup */
router.post("/pin/setup", authMiddleware, validatePin, authController.setupPinController);

/* POST /api/v1/auth/pin/verify */
router.post("/pin/verify", authMiddleware, validatePin, authController.verifyPinController);

/* PUT /api/v1/auth/pin/change */
router.put("/pin/change", authMiddleware, validateChangePin, authController.changePinController);

/* POST /api/v1/auth/pin/send-otp */
router.post("/pin/send-otp", authMiddleware, authController.sendPinChangeOtpController);

/* GET /api/v1/auth/sessions */
router.get("/sessions", authMiddleware, authController.listSessionsController);

/* DELETE /api/v1/auth/sessions/:id */
router.delete("/sessions/:id", authMiddleware, validateObjectIdParam("id"), authController.revokeSessionController);

/* DELETE /api/v1/auth/sessions */
router.delete("/sessions", authMiddleware, authController.revokeAllSessionsController);

/* PATCH /api/v1/auth/notifications */
router.patch("/notifications", authMiddleware, validateNotificationPrefs, authController.updateNotificationPrefsController);

/* POST /api/v1/auth/totp/setup */
router.post("/totp/setup", authMiddleware, authController.setupTotpController);

/* POST /api/v1/auth/totp/verify */
router.post("/totp/verify", authMiddleware, authController.verifyTotpSetupController);

/* POST /api/v1/auth/totp/disable */
router.post("/totp/disable", authMiddleware, authController.disableTotpController);

module.exports = router;
