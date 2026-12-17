const mongoose = require("mongoose");
const path = require("path");
const fs = require("fs");
const argon2 = require("argon2");
// Load ENV
const envPath = path.resolve(__dirname, ".env");
if (fs.existsSync(envPath)) {
  require("dotenv").config({ path: envPath });
}

const userModel = require("./src/models/user.model");
const accountModel = require("./src/models/account.model");
const ledgerModel = require("./src/models/ledger.model");
const transactionModel = require("./src/models/transaction.model");
const TransactionPinModel = require("./src/models/transactionPin.model");

const { v4: uuidv4 } = require("uuid");

async function seed() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("Connected to MongoDB...");

    await mongoose.connection.collection("users").deleteMany({
      email: {
        $in: [
          "alice@bankledger.com",
          "bob@bankledger.com",
          "reserve@bankledger.com",
          "admin@bankledger.com",
          "superadmin@bankledger.com",
        ],
      },
    });
    await mongoose.connection.collection("accounts").deleteMany({});
    await mongoose.connection.collection("transactions").deleteMany({});
    await mongoose.connection.collection("ledgers").deleteMany({});
    await mongoose.connection.collection("transactionpins").deleteMany({});

    const pinHash = await argon2.hash("123456", {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 4,
    });

    // Pass plain password — userModel.pre("save") hashes it once with Argon2id
    const systemUser = await userModel.create({
      email: "reserve@bankledger.com",
      password: "ReservePassword123",
      name: "System Reserve",
      role: "superAdmin",
      systemUser: true,
      isActive: true,
    });

    const customer1 = await userModel.create({
      email: "alice@bankledger.com",
      password: "Password123",
      name: "Alice Smith",
      role: "customer",
      isActive: true,
    });

    await TransactionPinModel.create({
      user: customer1._id,
      pinHash,
    });

    const customer2 = await userModel.create({
      email: "bob@bankledger.com",
      password: "Password123",
      name: "Bob Jones",
      role: "customer",
      isActive: true,
    });

    await TransactionPinModel.create({
      user: customer2._id,
      pinHash,
    });

    const adminUser = await userModel.create({
      email: "admin@bankledger.com",
      password: "Admin@123",
      name: "Operations Admin",
      role: "admin",
      isActive: true,
    });

    await TransactionPinModel.create({
      user: adminUser._id,
      pinHash,
    });

    const superAdminUser = await userModel.create({
      email: "superadmin@bankledger.com",
      password: "SuperAdmin@123",
      name: "Chief Super Admin",
      role: "superAdmin",
      isActive: true,
    });

    await TransactionPinModel.create({
      user: superAdminUser._id,
      pinHash,
    });

    console.log("Created users System Reserve, Alice, Bob, Operations Admin, and Chief Super Admin.");

    const acc1 = await accountModel.create({
      user: customer1._id,
      nickname: "Alice Checking",
    });

    const acc2 = await accountModel.create({
      user: customer2._id,
      nickname: "Bob Savings",
    });

    const systemAcc = await accountModel.create({
      user: systemUser._id,
      nickname: "System Reserve Pool",
      status: "ACTIVE",
    });

    console.log("Created accounts for System Reserve, Alice, and Bob.");

    // Fund Alice's Account (50,000 INR = 5,000,000 Paise)
    const amountPaise = 5000000;

    const tx = await transactionModel.create({
      fromAccount: systemAcc._id,
      toAccount: acc1._id,
      amount: amountPaise,
      status: "COMPLETED",
      description: "Initial funding by System Admin",
      idempotencyKey: uuidv4(),
    });

    await Promise.all([
      ledgerModel.create({
        transaction: tx._id,
        account: systemAcc._id,
        type: "DEBIT",
        amount: amountPaise,
        balanceAfter: -amountPaise,
      }),
      ledgerModel.create({
        transaction: tx._id,
        account: acc1._id,
        type: "CREDIT",
        amount: amountPaise,
        balanceAfter: amountPaise,
      }),
      accountModel.updateOne({ _id: systemAcc._id }, { $set: { balance: -amountPaise, txSeq: 1 } }),
      accountModel.updateOne({ _id: acc1._id }, { $set: { balance: amountPaise, txSeq: 1 } }),
    ]);

    console.log("Funded Alice's account with 50,000 INR.");
    console.log("\n=================================");
    console.log("Test Credentials:");
    console.log("Customer 1  : alice@bankledger.com / Password123 / PIN: 123456");
    console.log("Customer 2  : bob@bankledger.com / Password123 / PIN: 123456");
    console.log("Admin       : admin@bankledger.com / Admin@123 / PIN: 123456");
    console.log("Super Admin : superadmin@bankledger.com / SuperAdmin@123 / PIN: 123456");
    console.log("System Pool : reserve@bankledger.com / ReservePassword123");
    console.log("=================================\n");
    console.log("Seed successful.");
    process.exit(0);
  } catch (err) {
    console.error("Seed error:", err);
    process.exit(1);
  }
}

seed();
