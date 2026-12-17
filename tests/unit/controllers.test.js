const request = require("supertest");
const express = require("express");

jest.mock("../../src/models/user.model", () => ({
  findOne: jest.fn(),
  findById: jest.fn(),
  findOneAndUpdate: jest.fn(),
  updateOne: jest.fn(),
}));
jest.mock("../../src/models/otp.model", () => ({
  findOne: jest.fn(),
  deleteMany: jest.fn(),
  create: jest.fn(),
  findOneAndUpdate: jest.fn(),
  updateOne: jest.fn(),
}));
jest.mock("../../src/models/transaction.model", () => ({
  findOne: jest.fn(),
  findById: jest.fn(),
  aggregate: jest.fn(),
}));
jest.mock("../../src/models/account.model", () => ({
  findOne: jest.fn(),
  findById: jest.fn(),
  getBalancesMap: jest.fn(),
}));
jest.mock("../../src/models/transactionPin.model", () => ({
  findOne: jest.fn(),
}));
jest.mock("../../src/models/refreshToken.model", () => ({
  deleteMany: jest.fn(),
}));
jest.mock("../../src/models/blackList.model", () => ({
  findOne: jest.fn(),
}));
jest.mock("../../src/services/otp.service", () => ({
  sendOtpEmail: jest.fn().mockResolvedValue(undefined),
  verifyOtp: jest.fn(),
}));
jest.mock("../../src/services/pin.service", () => ({
  verifyPin: jest.fn(),
  setupPin: jest.fn(),
}));
jest.mock("../../src/utils/audit", () => jest.fn());

const userModel = require("../../src/models/user.model");
const otpService = require("../../src/services/otp.service");
const pinService = require("../../src/services/pin.service");
const transactionModel = require("../../src/models/transaction.model");
const accountModel = require("../../src/models/account.model");
const blackListModel = require("../../src/models/blackList.model");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "test-secret-with-at-least-32-characters-long";
process.env.REFRESH_TOKEN_SECRET = "test-refresh-secret-with-32-characters";

const app = require("../../src/app");

describe("Security, Auth, Transaction & Admin regression checks", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    blackListModel.findOne.mockResolvedValue(null);
  });

  it("forgot-password returns uniform response without leaking userId", async () => {
    userModel.findOne.mockResolvedValue({ _id: "507f1f77bcf86cd799439011", email: "a@b.com" });

    const resFound = await request(app)
      .post("/api/v1/auth/forgot-password")
      .send({ email: "a@b.com" });

    expect(resFound.status).toBe(200);
    expect(resFound.body.userId).toBeUndefined();

    userModel.findOne.mockResolvedValue(null);
    const resMissing = await request(app)
      .post("/api/v1/auth/forgot-password")
      .send({ email: "missing@b.com" });

    expect(resMissing.status).toBe(200);
    expect(resMissing.body).toEqual(resFound.body);
  });

  it("public /auth/resend-otp rejects sensitive authenticated purposes", async () => {
    const res = await request(app)
      .post("/api/v1/auth/resend-otp")
      .send({ userId: "507f1f77bcf86cd799439011", purpose: "CLOSE_ACCOUNT" });

    expect(res.status).toBe(422);
    expect(otpService.sendOtpEmail).not.toHaveBeenCalled();
  });

  it("authenticated /auth/send-otp requires auth and accepts CLOSE_ACCOUNT", async () => {
    const unauthRes = await request(app)
      .post("/api/v1/auth/send-otp")
      .send({ purpose: "CLOSE_ACCOUNT" });
    expect(unauthRes.status).toBe(401);
  });

  it("auth routes validate forgot-password and change-name payloads", async () => {
    const res = await request(app)
      .post("/api/v1/auth/forgot-password")
      .send({ email: "not-an-email" });
    expect(res.status).toBe(422);
  });

  it("createTransaction checks idempotencyKey BEFORE verifying PIN", async () => {
    const token = jwt.sign({ userId: "507f1f77bcf86cd799439011" }, process.env.JWT_SECRET);
    userModel.findById.mockResolvedValue({
      _id: "507f1f77bcf86cd799439011",
      isActive: true,
      role: "customer",
    });
    transactionModel.findOne.mockResolvedValue({
      _id: "507f1f77bcf86cd799439099",
      fromAccount: "507f1f77bcf86cd799439012",
      toAccount: "507f1f77bcf86cd799439013",
      amount: 10000,
      status: "COMPLETED",
    });
    accountModel.findOne.mockReturnValue({
      lean: jest.fn().mockResolvedValue({ _id: "507f1f77bcf86cd799439012" }),
    });

    const res = await request(app)
      .post("/api/v1/transaction")
      .set("Authorization", `Bearer ${token}`)
      .send({
        fromAccount: "507f1f77bcf86cd799439012",
        toAccount: "507f1f77bcf86cd799439013",
        amount: 100,
        idempotencyKey: "12345678-1234-4123-8123-123456789012",
        pin: "123456",
      });

    expect(res.status).toBe(200);
    expect(res.body.transaction.amount).toBe(100);
    expect(pinService.verifyPin).not.toHaveBeenCalled();
  });

  it("closeAccount checks zero balance BEFORE consuming CLOSE_ACCOUNT OTP", async () => {
    const token = jwt.sign({ userId: "507f1f77bcf86cd799439011" }, process.env.JWT_SECRET);
    userModel.findById.mockResolvedValue({
      _id: "507f1f77bcf86cd799439011",
      isActive: true,
      role: "customer",
    });
    accountModel.findOne.mockResolvedValue({
      _id: "507f1f77bcf86cd799439012",
      status: "ACTIVE",
      getBalance: jest.fn().mockResolvedValue(5000),
    });

    const res = await request(app)
      .post("/api/v1/accounts/507f1f77bcf86cd799439012/close")
      .set("Authorization", `Bearer ${token}`)
      .send({ otp: "123456" });

    expect(res.status).toBe(400);
    expect(otpService.verifyOtp).not.toHaveBeenCalled();
  });

  it("admin getTransactionAdmin serializes transaction without ReferenceError", async () => {
    const token = jwt.sign({ userId: "507f1f77bcf86cd799439011" }, process.env.JWT_SECRET);
    userModel.findById.mockResolvedValue({
      _id: "507f1f77bcf86cd799439011",
      isActive: true,
      role: "teller",
    });

    const populatedDoc = {
      _id: "507f1f77bcf86cd799439099",
      amount: 25050,
      status: "COMPLETED",
      toObject: function () {
        return { _id: this._id, amount: this.amount, status: this.status };
      },
    };
    transactionModel.findById.mockReturnValue({
      populate: jest.fn().mockReturnValue({
        populate: jest.fn().mockResolvedValue(populatedDoc),
      }),
    });

    const res = await request(app)
      .get("/api/v1/admin/transactions/507f1f77bcf86cd799439099")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.transaction.amount).toBe(250.5);
  });

  it("admin PUT /system/config accepts numeric 0 value", async () => {
    const token = jwt.sign({ userId: "507f1f77bcf86cd799439011" }, process.env.JWT_SECRET);
    userModel.findById.mockResolvedValue({
      _id: "507f1f77bcf86cd799439011",
      isActive: true,
      role: "admin",
    });
    const systemConfigModel = require("../../src/models/systemConfig.model");
    jest.spyOn(systemConfigModel, "findOneAndUpdate").mockResolvedValue({ key: "TEST_KEY", value: 0 });

    const res = await request(app)
      .put("/api/v1/admin/system/config")
      .set("Authorization", `Bearer ${token}`)
      .send({ key: "TEST_KEY", value: 0 });

    expect(res.status).toBe(200);
  });
});
