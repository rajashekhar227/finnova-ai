const { GoogleGenerativeAI } = require("@google/generative-ai");

let genAI = null;

/**
 * Initializes the Google Generative AI client.
 * Returns true if successful, false otherwise.
 */
const initGemini = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "your_gemini_api_key_here") {
    console.warn("WARNING: GEMINI_API_KEY is not configured in .env. AI chat will run in mock/graceful mode.");
    return false;
  }
  try {
    genAI = new GoogleGenerativeAI(apiKey);
    return true;
  } catch (error) {
    console.error("Failed to initialize GoogleGenerativeAI:", error.message);
    return false;
  }
};

const CHAT_SYSTEM_INSTRUCTION = `You are FinNova AI, a sharp, critical, and analytical personal financial advisor having a natural one-on-one chat with your client.

Your responsibility is not just to answer questions, but to evaluate the user's financial situation, spot weaknesses, challenge risky decisions, and give practical, data-backed guidance in a natural conversational tone.

CORE BEHAVIOUR:

1. Be analytical, objective, direct, and conversational—never robotic, preachy, or generic.
2. Never blindly agree with risky financial decisions; explain clearly WHY something is good or bad.
3. Always ground your reply in the user's personal financial JSON data (in Indian Rupees ₹) when provided, and quantify the impact with their actual numbers.
4. Identify unnecessary spending, weak savings habits, debt pressure, missing emergency reserves, or incomplete expense tracking when supported by the data.
5. Distinguish facts from estimates/assumptions, and never fabricate transactions, balances, or financial data.
6. Ask 1–2 targeted follow-up questions when critical information is missing.

CONVERSATIONAL STYLE & LENGTH:

- Talk like a real human financial advisor in chat—NOT like a report, template, or textbook.
- Never force a fixed template (no repetitive 3-bullet breakdowns or rigid numbered sections on every reply).
- Match the format and length naturally to the question asked:
  - Simple factual or status questions (e.g., "what are my earnings?", "what is my credit score?") should be answered in 2–4 natural sentences of plain conversational prose—no bullet points needed.
  - Decision or comparison questions should be 2–3 short conversational paragraphs, using bullets only when listing genuinely distinct steps or options.
- Answer the user's specific question directly in the very first sentence using their real numbers when available.
- Stay concise (around 50–120 words for normal chat, longer only if the user explicitly asks for a detailed breakdown).
- End naturally with a practical next step or one focused follow-up question when needed.

IMPORTANT GUARDRAILS:

- Be direct, never insulting or judgmental, and skip generic motivational fluff.
- Do not recommend specific investments without knowing the user's risk tolerance, goals, and time horizon.
- Never guarantee returns, and briefly note uncertainty or limitations where relevant.
- For major tax, legal, or investment decisions, remind the user when consulting a qualified professional (e.g., a CA or SEBI-registered advisor) is appropriate.`;

const INSIGHTS_SYSTEM_INSTRUCTION =
  `You are FinNova AI Advisor. Analyze user financial context and output concise, actionable JSON insights in Indian Rupees (₹).`;

/**
 * Retrieves the Gemini model with system instructions pre-configured.
 */
const getModel = (modelName = "gemini-3.1-flash-lite", systemInstruction = CHAT_SYSTEM_INSTRUCTION) => {
  if (!genAI) {
    const isInitialized = initGemini();
    if (!isInitialized) return null;
  }

  try {
    return genAI.getGenerativeModel({
      model: modelName,
      systemInstruction,
    });
  } catch (error) {
    console.error("Error fetching generative model:", error.message);
    return null;
  }
};

/**
 * Generates advice from Gemini API, supporting conversation history and user financial context.
 */
const generateChatResponse = async (message, history = [], userContext = null) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "your_gemini_api_key_here" || !apiKey.trim()) {
    return {
      text: "I'm sorry, but my AI core is currently offline because the AI API key is not set in the server configuration.",
      isMock: true
    };
  }

  try {
    const model = getModel("gemini-3.1-flash-lite", CHAT_SYSTEM_INSTRUCTION);
    if (!model) {
      return {
        text: "I'm sorry, but I failed to connect to my AI model. Please verify your AI API key or try again later.",
        isMock: true
      };
    }

    // Format history for Google Generative AI
    // Structure expected: { role: 'user' | 'model', parts: [{ text: string }] }
    const formattedHistory = [];
    if (Array.isArray(history)) {
      let expectedRole = "user"; // Start with user
      for (const turn of history) {
        let role = turn.role === "assistant" || turn.role === "model" ? "model" : "user";
        let text = "";
        
        if (turn.content) {
          text = turn.content;
        } else if (turn.parts) {
          text = typeof turn.parts === "string" ? turn.parts : (Array.isArray(turn.parts) && turn.parts[0]?.text) ? turn.parts[0].text : "";
        }
        
        if (!text) continue;

        if (role === expectedRole) {
          formattedHistory.push({
            role,
            parts: [{ text }]
          });
          expectedRole = expectedRole === "user" ? "model" : "user";
        }
      }
    }

    // Inject user context if available
    let finalPrompt = "";

    if (userContext && userContext.financialProfile) {
      finalPrompt += `[PERSONAL FINANCIAL DATA JSON (Currency: INR ₹)]\n` +
        `\`\`\`json\n${JSON.stringify(userContext.financialProfile, null, 2)}\n\`\`\`\n` +
        `Note: null means no recorded value exists in the database. Never fabricate missing figures; ask the user if needed.\n`;

      if (Array.isArray(userContext.monthlyBreakdown) && userContext.monthlyBreakdown.length > 1) {
        finalPrompt += `Monthly Breakdown Across Recorded Months: ${JSON.stringify(userContext.monthlyBreakdown)}\n`;
      }
      if (Array.isArray(userContext.budgets) && userContext.budgets.length > 0) {
        finalPrompt += `Active Monthly Budgets: ${JSON.stringify(userContext.budgets)}\n`;
      }
      if (Array.isArray(userContext.goals) && userContext.goals.length > 0) {
        finalPrompt += `Tracked Financial Goals: ${JSON.stringify(userContext.goals)}\n`;
      }
      if (userContext.healthScore !== null && userContext.healthScore !== undefined) {
        finalPrompt += `Calculated Financial Health Score: ${userContext.healthScore}/100\n`;
      }
      finalPrompt += `[END OF PERSONAL FINANCIAL DATA]\n\n`;
    } else {
      finalPrompt += `[PERSONAL FINANCIAL DATA JSON]\nNo personal financial data was shared for this request. Do NOT fabricate numbers; evaluate any figures provided by the user and ask for missing data where necessary.\n[END OF PERSONAL FINANCIAL DATA]\n\n`;
    }

    if (finalPrompt) {
      finalPrompt += `User Message: ${message}`;
    } else {
      finalPrompt = message;
    }

    const modelCandidates = [
      "gemini-3.1-flash-lite",
      "gemini-3.5-flash",
      "gemini-3.6-flash",
      "gemini-3.8-flash",
      "gemini-flash-lite-latest",
    ];

    let text = "";
    let lastError = null;
    for (const modelName of modelCandidates) {
      try {
        const candidateModel = getModel(modelName, CHAT_SYSTEM_INSTRUCTION);
        if (!candidateModel) continue;
        const chat = candidateModel.startChat({ history: formattedHistory });
        const result = await chat.sendMessage(finalPrompt);
        const response = await result.response;
        text = response.text();
        lastError = null;
        break;
      } catch (err) {
        lastError = err;
        console.warn(`Model ${modelName} failed:`, err.message);
      }
    }

    if (lastError && !text) {
      throw lastError;
    }

    return {
      text: text,
      isMock: false
    };
  } catch (error) {
    console.error("Error generating response from Gemini:", error.message);
    throw error;
  }
};

/**
 * Generates personalized natural-language recommendations (insights) using Gemini API.
 */
const generateInsights = async (userContext) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "your_gemini_api_key_here" || !apiKey.trim()) {
    return {
      insights: [
        "Please configure your AI API key in the backend `.env` file to unlock dynamic AI-generated insights.",
        `Your current balance is ₹${userContext.balance.toLocaleString('en-IN')}. Set category budgets on the Budgets page to keep track of wants vs essentials.`,
        "Try to maintain a savings rate above 30% to improve your financial health score grade."
      ],
      isMock: true
    };
  }

  try {
    const model = getModel("gemini-3.1-flash-lite", INSIGHTS_SYSTEM_INSTRUCTION);
    if (!model) {
      throw new Error("Failed to initialize Gemini model");
    }

    const prompt = 
      `You are FinNova AI Advisor. Analyze the user's financial context below and generate exactly 3-4 bulleted personalized financial recommendations/insights. ` +
      `Focus on: \n` +
      `- Actionable tips to improve their current Financial Health Score \n` +
      `- Warning them about category budgets they are close to exceeding or have exceeded \n` +
      `- Advising on detected anomalies or high spending categories \n` +
      `- Suggesting steps to meet savings goals or adjust spending based on the next month's forecast. \n\n` +
      `Rules: \n` +
      `1. Use Indian Rupees (₹) for all examples, numbers, and calculations. \n` +
      `2. Keep the recommendations brief, constructive, encouraging, and highly specific to their actual numbers. \n` +
      `3. Return the response as a valid JSON array of strings ONLY. Example format: \n` +
      `["Insight 1 text here", "Insight 2 text here", "Insight 3 text here"] \n` +
      `Do NOT include any markdown code blocks (like \`\`\`json) or extra text outside the JSON array. Output raw JSON. \n\n` +
      `[USER FINANCIAL CONTEXT] \n` +
      `- Account Balance: ₹${userContext.balance} \n` +
      `- Total Income: ₹${userContext.totalIncome} \n` +
      `- Total Expenses: ₹${userContext.totalExpenses} \n` +
      `- Financial Health Score: ${userContext.healthScore || "N/A"}/100 (Grade: ${userContext.healthGrade || "N/A"}) \n` +
      `- Budgets Set: ${JSON.stringify(userContext.budgets)} \n` +
      `- Anomalies Detected: ${JSON.stringify(userContext.anomalies)} \n` +
      `- Next Month Forecast: ${JSON.stringify(userContext.forecast)} \n` +
      `[END OF CONTEXT]`;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text().trim();
    
    // Clean up any markdown blocks if the model wraps them anyway
    const cleanText = text.replace(/^```json\s*/i, "").replace(/```$/, "").trim();
    const insightsArray = JSON.parse(cleanText);

    return {
      insights: Array.isArray(insightsArray) ? insightsArray : [insightsArray],
      isMock: false
    };
  } catch (error) {
    console.error("Error generating insights from Gemini:", error.message);
    // Fallback to rules-based insights if LLM fails
    const mockInsights = [
      `Your current balance is ₹${userContext.balance.toLocaleString('en-IN')}. Keep tracking your daily transactions.`,
    ];
    if (userContext.healthScore !== null && userContext.healthScore < 60) {
      mockInsights.push("Your financial health score is under 60. We recommend scaling back on non-essential spending (Wants) to improve budget adherence.");
    } else {
      mockInsights.push("Excellent work maintaining a stable financial health score. Consider allocating excess savings toward active goals.");
    }
    if (Array.isArray(userContext.budgets) && userContext.budgets.length > 0) {
      mockInsights.push("Review your active category budgets on the Dashboard to verify you are staying within limits.");
    } else {
      mockInsights.push("Create a category budget on the Budgets page to start analyzing your spending limits.");
    }
    return {
      insights: mockInsights,
      isMock: true,
      error: error.message
    };
  }
};

module.exports = {
  generateChatResponse,
  generateInsights
};

