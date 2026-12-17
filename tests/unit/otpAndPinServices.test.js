jest.mock("../../src/models/otp.model", () => ({
  deleteMany: jest.fn(),
  create: jest.fn(),
  findOneAndUpdate: jest.fn(),
  updateOne: jest.fn(),
}));
jest.mock("../../src/models/user.model", () => ({
  findById: jest.fn(),
}));
jest.mock("../../src/models/transactionPin.model", () => ({
  findOne: jest.fn(),
  findOneAndUpdate: jest.fn(),
  updateOne: jest.fn(),
}));
jest.mock("../../src/services/email.service", () => ({
  sendOtpEmail: jest.fn().mockResolvedValue(undefined),
}));
jest.mock("../../src/utils/config", () => ({
  getConfigValue: jest.fn().mockResolvedValue(10),
}));

const otpModel = require("../../src/models/otp.model");
const userModel = require("../../src/models/user.model");
const pinModel = require("../../src/models/transactionPin.model");
const otpService = require("../../src/services/otp.service");
const pinService = require("../../src/services/pin.service");
const rbacMiddleware = require("../../src/middleware/rbac.middleware");
const argon2 = require("argon2");

describe("otpService", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("does not log raw OTP to console when NODE_ENV is not development", async () => {
    const prevEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = "production";
    const logSpy = jest.spyOn(console, "log").mockImplementation(() => {});
    userModel.findById.mockResolvedValue({ _id: "u1", email: "u@test.com", name: "User" });

    await otpService.sendOtpEmail("u1", "LOGIN");

    expect(logSpy).not.toHaveBeenCalled();
    logSpy.mockRestore();
    process.env.NODE_ENV = prevEnv;
  });

  it("invalidates OTP on 3rd failed verification attempt", async () => {
    otpModel.findOneAndUpdate.mockResolvedValue({
      _id: "otp1",
      otpHash: otpService.hashOtp("123456"),
      attempts: 3,
      used: false,
    });

    const ok = await otpService.verifyOtp("u1", "LOGIN", "000000");
    expect(ok).toBe(false);
    expect(otpModel.updateOne).toHaveBeenCalledWith(
      { _id: "otp1" },
      { $set: { used: true } }
    );
  });

  it("returns true when OTP matches and atomic claim succeeds", async () => {
    otpModel.findOneAndUpdate
      .mockResolvedValueOnce({
        _id: "otp1",
        otpHash: otpService.hashOtp("654321"),
        attempts: 1,
        used: false,
      })
      .mockResolvedValueOnce({ _id: "otp1", used: true });

    const ok = await otpService.verifyOtp("u1", "LOGIN", "654321");
    expect(ok).toBe(true);
  });
});

describe("pinService", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("atomically increments failedAttempts and locks on 3rd wrong PIN", async () => {
    const hash = await argon2.hash("111111", { type: argon2.argon2id });
    pinModel.findOne.mockResolvedValue({ _id: "p1", pinHash: hash, lockedUntil: null });
    pinModel.findOneAndUpdate.mockResolvedValue({ _id: "p1", failedAttempts: 3 });

    const ok = await pinService.verifyPin("u1", "999999");
    expect(ok).toBe(false);
    expect(pinModel.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: "p1" },
      { $inc: { failedAttempts: 1 } },
      { new: true }
    );
    expect(pinModel.updateOne).toHaveBeenCalledWith(
      { _id: "p1" },
      expect.objectContaining({ $set: expect.objectContaining({ lockedUntil: expect.any(Date) }) })
    );
  });
});

describe("rbacMiddleware", () => {
  it("allows higher roles and rejects lower roles", () => {
    const guard = rbacMiddleware("manager");
    const next = jest.fn();
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };

    guard({ user: { role: "teller" } }, res, next);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();

    guard({ user: { role: "admin" } }, res, next);
    expect(next).toHaveBeenCalledTimes(1);
  });
});
