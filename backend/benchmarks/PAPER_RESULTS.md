# FinNova AI — Experimental Benchmark Results

Generated automatically by `node benchmarks/evaluate_paper_metrics.js`.

## Table 1: Transaction Auto-Categorization (30 Unseen Indian/UPI Descriptions)
| Model | Accuracy (%) | Macro-F1 (%) | Batch Latency (ms) |
| :--- | :---: | :---: | :---: |
| Keyword Rule Baseline | 66.67 | 79.97 | 0.258 |
| Static Multinomial Naive Bayes | 90 | 91.94 | 0.557 |
| **Online-Adaptive Naive Bayes (Ours)** | **90** | **88.47** | **0.264** |

## Table 2: Anomaly Detection Ablation (182 Transactions, 15 Injected Anomalies)
| Method | Precision (%) | Recall (%) | F1-Score (%) | FPR (%) | Latency (ms) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Global Z-Score (Baseline) | 45.45 | 33.33 | 38.46 | 3.59 | 0.11 |
| Category MAD-Z | 100 | 66.67 | 80 | 0 | 0.29 |
| Standalone Isolation Forest | 50 | 40 | 44.44 | 3.59 | 11.23 |
| **FinNova Hybrid Ensemble (Ours)** | **100** | **100** | **100** | **0** | **23.77** |

## Table 3: Explainable Health Score & Counterfactual Generation
- **Profiles Evaluated:** 50
- **Total Latency:** 0.97 ms (0.019 ms/profile)
- **Actionable Counterfactuals Generated:** 200 (4 per profile)
