const transactionService = require("../services/transactionService");
const { classifyTransactionText, learnCategoryFeedback } = require("../services/classifierService");

const getTransactions = async (req, res) => {
  try {
    const transactions = await transactionService.getAllTransactions(req.user.id);

    res.json({
      success: true,
      data: transactions,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch transactions",
    });
  }
};

const getTransaction = async (req, res) => {
  try {
    const transaction = await transactionService.getTransactionById(
      req.params.id,
      req.user.id
    );

    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: "Transaction not found",
      });
    }

    res.json({
      success: true,
      data: transaction,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch transaction",
    });
  }
};

const createTransaction = async (req, res) => {
  try {
    const payload = { ...req.body };
    const originalCategory = payload.category;
    let autoCorrected = false;

    if (payload.description && payload.description.trim()) {
      const mlResult = classifyTransactionText(
        payload.description,
        payload.type || "expense"
      );
      if (mlResult.matched && mlResult.confidence >= 0.2) {
        if (
          originalCategory &&
          originalCategory.toLowerCase() !== mlResult.category.toLowerCase()
        ) {
          autoCorrected = true;
        }
        payload.category = mlResult.category;
      }
    }

    const transaction = await transactionService.createTransaction(
      req.user.id,
      payload
    );

    res.status(201).json({
      success: true,
      message: autoCorrected
        ? `Transaction added & category auto-corrected from ${originalCategory} to ${transaction.category} by ML.`
        : "Transaction created successfully",
      autoCorrected,
      originalCategory,
      data: transaction,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

const updateTransaction = async (req, res) => {
  try {
    const transaction = await transactionService.updateTransaction(
      req.params.id,
      req.user.id,
      req.body
    );

    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: "Transaction not found",
      });
    }

    // Active-learning feedback: incrementally update Naive Bayes on user category correction
    if (req.body.category && transaction.description) {
      learnCategoryFeedback(transaction.description, transaction.category, transaction.type);
    }

    res.json({
      success: true,
      message: "Transaction updated successfully",
      data: transaction,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

const deleteTransaction = async (req, res) => {
  try {
    const transaction = await transactionService.deleteTransaction(
      req.params.id,
      req.user.id
    );

    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: "Transaction not found",
      });
    }

    // Active-learning feedback: incrementally update Naive Bayes on user category correction
    if (req.body.category && transaction.description) {
      learnCategoryFeedback(transaction.description, transaction.category, transaction.type);
    }

    res.json({
      success: true,
      message: "Transaction deleted successfully",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to delete transaction",
    });
  }
};

module.exports = {
  getTransactions,
  getTransaction,
  createTransaction,
  updateTransaction,
  deleteTransaction,
};