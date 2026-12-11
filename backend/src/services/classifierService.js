/**
 * Multinomial Naive Bayes Text Classifier for Indian Personal Finance Transactions.
 * Trains on startup using labeled Indian merchant & transaction phrases with Laplace smoothing.
 */

const EXPENSE_TRAINING_DATA = [
  // Food
  ["zomato food delivery order", "Food"],
  ["swiggy dinner lunch breakfast", "Food"],
  ["dominos pizza burger king kfc mcdonalds", "Food"],
  ["restaurant cafe coffee starbucks tea snacks", "Food"],
  ["groceries vegetables fruits milk blinkit zepto bigbasket", "Food"],
  ["biryani meal canteen mess bakery sweets", "Food"],

  // Transport
  ["uber ola rapido auto cab taxi ride", "Transport"],
  ["metro train ticket irctc bus flight indigo", "Transport"],
  ["petrol diesel fuel pump shell hpcl iocl", "Transport"],
  ["parking toll fastag car service bike repair", "Transport"],
  ["airport commute travel ticket journey roadtrip makemytrip goibibo", "Transport"],

  // Rent
  ["house rent monthly flat apartment pg hostel", "Rent"],
  ["landlord maintenance society deposit brokerage", "Rent"],
  ["home lease room rent", "Rent"],

  // Shopping
  ["amazon flipkart myntra ajio meesho order", "Shopping"],
  ["clothes shoes sneakers apparel jacket shirt jeans", "Shopping"],
  ["electronics mobile phone laptop headphones charger", "Shopping"],
  ["mall shopping store retail sports gear watch", "Shopping"],
  ["furniture home decor skincare cosmetics", "Shopping"],

  // Bills
  ["electricity power bill bescom tata power", "Bills"],
  ["water gas cylinder piped gas bill", "Bills"],
  ["wifi broadband internet jio airtel fiber recharge", "Bills"],
  ["mobile postpaid prepaid phone recharge", "Bills"],
  ["credit card emi loan installment insurance premium", "Bills"],
  ["dth tata play cable utility bill", "Bills"],

  // Entertainment
  ["netflix amazon prime hotstar spotify youtube premium", "Entertainment"],
  ["movie ticket pvr inox cinema theatre", "Entertainment"],
  ["gaming steam playstation concert event club", "Entertainment"],
  ["bowling outing park amusement", "Entertainment"],
  ["holiday vacation trip tour resort getaway picnic sightseeing", "Entertainment"],

  // Healthcare
  ["hospital clinic doctor consultation checkup", "Healthcare"],
  ["pharmacy medicine medical apollo pharmeasy 1mg", "Healthcare"],
  ["dental eye test blood lab diagnostic scan", "Healthcare"],
  ["gym fitness health supplement", "Healthcare"],

  // Education
  ["college school tuition fee exam form", "Education"],
  ["udemy coursera course book textbook stationery", "Education"],
  ["coaching workshop certification training seminar", "Education"],
];

const INCOME_TRAINING_DATA = [
  ["monthly salary payroll stipend paycheck bonus", "Salary"],
  ["freelance consulting client payment invoice", "Salary"],
  ["dividend interest fd mutual fund sip profit stock", "Investment"],
  ["capital gains returns Zerodha groww", "Investment"],
  ["birthday gift cash reward prize", "Gift"],
  ["refund cashback return reversal reimbursement", "Refund"],
];

const tokenize = (text = "") =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2);

class MultinomialNaiveBayes {
  constructor(trainingData, alpha = 1.0) {
    this.alpha = alpha;
    this.classCounts = {};
    this.wordCounts = {};
    this.totalWordsPerClass = {};
    this.vocab = new Set();
    this.totalDocs = trainingData.length;
    this.train(trainingData);
  }

  train(trainingData) {
    for (const [text, label] of trainingData) {
      this.partialFit(text, label, 1);
    }
  }

  /**
   * Incremental online update (Active Learning / Human-in-the-loop feedback).
   * Updates class priors and token likelihoods in O(|tokens|) without full retraining.
   */
  partialFit(text, label, weight = 1) {
    if (!text || !label) return false;
    const tokens = tokenize(text);
    if (tokens.length === 0) return false;

    this.classCounts[label] = (this.classCounts[label] || 0) + weight;
    if (!this.wordCounts[label]) {
      this.wordCounts[label] = {};
      this.totalWordsPerClass[label] = 0;
    }
    this.totalDocs = Object.values(this.classCounts).reduce((s, c) => s + c, 0);

    for (const token of tokens) {
      this.vocab.add(token);
      this.wordCounts[label][token] = (this.wordCounts[label][token] || 0) + weight;
      this.totalWordsPerClass[label] += weight;
    }
    return true;
  }

  predict(text) {
    const tokens = tokenize(text);
    const knownTokens = tokens.filter((t) => this.vocab.has(t));
    if (knownTokens.length === 0) {
      return { matched: false, category: null, confidence: 0 };
    }

    const vocabSize = this.vocab.size;
    const classes = Object.keys(this.classCounts);
    const logProbs = {};

    for (const cls of classes) {
      let logProb = Math.log(this.classCounts[cls] / this.totalDocs);
      const denom = this.totalWordsPerClass[cls] + this.alpha * vocabSize;

      for (const token of knownTokens) {
        const count = this.wordCounts[cls][token] || 0;
        logProb += Math.log((count + this.alpha) / denom);
      }
      logProbs[cls] = logProb;
    }

    // Softmax normalization for confidence
    const maxLog = Math.max(...Object.values(logProbs));
    let sumExp = 0;
    const expScores = {};
    for (const cls of classes) {
      const val = Math.exp(logProbs[cls] - maxLog);
      expScores[cls] = val;
      sumExp += val;
    }

    let bestClass = classes[0];
    let bestProb = 0;
    for (const cls of classes) {
      const prob = expScores[cls] / sumExp;
      if (prob > bestProb) {
        bestProb = prob;
        bestClass = cls;
      }
    }

    return {
      matched: true,
      category: bestClass,
      confidence: Number(bestProb.toFixed(3)),
      algorithm: "Multinomial Naive Bayes",
    };
  }
}

const expenseClassifier = new MultinomialNaiveBayes(EXPENSE_TRAINING_DATA);
const incomeClassifier = new MultinomialNaiveBayes(INCOME_TRAINING_DATA);

const classifyTransactionText = (description, type = "expense") => {
  if (!description || typeof description !== "string" || !description.trim()) {
    return { matched: false, category: null, confidence: 0 };
  }
  const model = type === "income" ? incomeClassifier : expenseClassifier;
  return model.predict(description);
};

const learnCategoryFeedback = (description, category, type = "expense", weight = 2) => {
  if (!description || !category || typeof description !== "string") {
    return { updated: false };
  }
  const model = type === "income" ? incomeClassifier : expenseClassifier;
  const updated = model.partialFit(description, category, weight);
  return { updated, category, type };
};

module.exports = {
  classifyTransactionText,
  learnCategoryFeedback,
  MultinomialNaiveBayes,
  EXPENSE_TRAINING_DATA,
  INCOME_TRAINING_DATA,
};
