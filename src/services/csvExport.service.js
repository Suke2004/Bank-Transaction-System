const fastcsv = require("fast-csv");

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) by prefixing cells
 * beginning with =, +, -, @, tab, or carriage return with a single quote.
 */
const sanitizeCsvCell = (value) => {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
};

const writeCsv = (rows, options = { headers: true }) => {
  return fastcsv.writeToString(rows, options);
};

/**
 * Exports transaction records to CSV format
 */
const exportTransactionsCsv = async (transactions) => {
  const rows = transactions.map((tx) => ({
    "Transaction ID": tx._id.toString(),
    "From Account ID": tx.fromAccount?._id?.toString() || tx.fromAccount?.toString() || "System/External",
    "From User": sanitizeCsvCell(tx.fromAccount?.user?.name || "System/External"),
    "To Account ID": tx.toAccount?._id?.toString() || tx.toAccount?.toString(),
    "To User": sanitizeCsvCell(tx.toAccount?.user?.name || "Unknown"),
    "Amount (INR)": (tx.amount / 100).toFixed(2),
    "Status": tx.status,
    "Date": tx.createdAt ? new Date(tx.createdAt).toLocaleString("en-IN") : "N/A",
    "Description": sanitizeCsvCell(tx.description || ""),
  }));

  return await writeCsv(rows);
};

/**
 * Exports a detailed account statement (ledger entries) to CSV
 */
const exportStatementCsv = async (entries) => {
  const rows = entries.map((entry) => ({
    "Date": entry.createdAt ? new Date(entry.createdAt).toLocaleString("en-IN") : "N/A",
    "Type": entry.type, // DEBIT or CREDIT
    "Amount (INR)": (entry.amount / 100).toFixed(2),
    "Balance (INR)": entry.balanceAfter !== undefined ? (entry.balanceAfter / 100).toFixed(2) : "N/A",
    "Description": sanitizeCsvCell(entry.transaction?.description || entry.description || ""),
  }));

  return await writeCsv(rows);
};

/**
 * Exports audit log entries to CSV for admin use.
 * Supports both raw AuditLogModel documents (userId/ip/metadata) and mapped objects.
 */
const exportAuditLogCsv = async (logs) => {
  const rows = logs.map((log) => {
    const userObj = log.userId || log.user;
    const ip = log.ip || log.ipAddress || "N/A";
    const meta = log.metadata !== undefined ? log.metadata : log.details;
    const detailsStr = typeof meta === "object" && meta !== null ? JSON.stringify(meta) : meta || "";

    return {
      "Timestamp": log.createdAt ? new Date(log.createdAt).toLocaleString("en-IN") : "N/A",
      "User ID": userObj?._id?.toString() || (typeof userObj === "string" ? userObj : userObj?.toString()) || "System",
      "User Email": sanitizeCsvCell(userObj?.email || "System"),
      "Action": sanitizeCsvCell(log.action),
      "IP Address": sanitizeCsvCell(ip),
      "Details": sanitizeCsvCell(detailsStr),
    };
  });

  return await writeCsv(rows);
};

module.exports = {
  exportTransactionsCsv,
  exportStatementCsv,
  exportAuditLogCsv,
  sanitizeCsvCell,
};
