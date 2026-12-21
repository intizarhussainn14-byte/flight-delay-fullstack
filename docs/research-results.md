# Research results

**Question:** does giving longer delays more weight in training improve delay prediction?

**Answer:** not overall. Severity weighting lowered F1, PR-AUC and ROC-AUC for both delay definitions. It found slightly more very long delays in the 15-minute task, at the cost of many more false alarms.

## Models

| ID | Predicts | Training |
| --- | --- | --- |
| `model_a_baseline` | Arrival delay of 15 minutes or more | Class balancing |
| `model_a_severity_weighted` | Arrival delay of 15 minutes or more | Class balancing and severity weights |
| `model_b_baseline` | Arrival delay of 45 minutes or more | Class balancing |
| `model_b_severity_weighted` | Arrival delay of 45 minutes or more | Class balancing and severity weights |

All four are Random Forests with the same settings: 100 trees, maximum depth 15, at least 50 samples per leaf, `class_weight="balanced"`, and random seed 42.

## Severity weighting

Each training flight gets the weight

```text
weight = max(1, ArrDelay / threshold)
```

where `threshold` is 15 or 45 minutes. In the 15-minute task, an on-time flight has weight 1, a 30-minute delay has weight 2, and a 150-minute delay has weight 10. Weights have no upper limit. They are combined with class balancing.

`ArrDelay` is used only to create labels and weights for training. It is never a model input, and the API rejects it.

## Inputs: the 34-feature contract

The models use only information that is known before departure. The contract, `flight-delay-safe-34`, has 25 numeric and 9 categorical features.

- **Numeric:** `Quarter`, `Month`, `DayofMonth`, `DayOfWeek`, `CRSDepTime`, `CRSArrTime`, `CRSElapsedTime`, `Distance`, `DistanceGroup`, `Flight_Number_Marketing_Airline`, `DOT_ID_Marketing_Airline`, `OriginAirportID`, `OriginAirportSeqID`, `OriginCityMarketID`, `OriginStateFips`, `OriginWac`, `DestAirportID`, `DestAirportSeqID`, `DestCityMarketID`, `DestStateFips`, `DestWac`, `DepHour`, `ArrHour`, `DayOfYear`, `IsWeekend`
- **Categorical:** `Origin`, `Dest`, `OriginState`, `DestState`, `Marketing_Airline_Network`, `DepTimeBlk`, `ArrTimeBlk`, `IATA_Code_Marketing_Airline`, `Route`

Categories that were not seen in training are encoded as `-1`.

## Data

The source is `Combined_Flights_2022.csv`, split by date:

| Part | Dates (2022) | Flights used |
| --- | --- | ---: |
| Training | January 1 – June 21 | 1,000,000, sampled by month and delay group |
| Validation | June 22 – July 11 | 389,560 |
| Test | July 12 – July 31 | 391,484 |

Each model's probability threshold was chosen on the validation data and then frozen. The evaluation run did not tune thresholds on test data or retrain models.

## Test results

| Metric | A baseline (15 min) | A severity (15 min) | B baseline (45 min) | B severity (45 min) |
| --- | ---: | ---: | ---: | ---: |
| Accuracy | 0.6454 | 0.6197 | 0.7450 | 0.7583 |
| Precision | 0.3776 | 0.3574 | 0.2208 | 0.2145 |
| Recall | 0.6134 | 0.6255 | 0.4080 | 0.3480 |
| F1 | 0.4675 | 0.4549 | 0.2865 | 0.2655 |
| PR-AUC | 0.4138 | 0.3803 | 0.2087 | 0.1974 |
| ROC-AUC | 0.6821 | 0.6586 | 0.6666 | 0.6483 |
| False-positive rate | 0.3437 | 0.3823 | 0.2066 | 0.1828 |

## What the results show

**15-minute task.** Severity weighting raised recall for delays of 120 minutes or more from 0.6058 to 0.6392. That is 479 more of the 14,345 longest delays found. It also added 11,286 false alarms, and overall F1, PR-AUC and ROC-AUC fell.

**45-minute task.** Severity weighting lowered the false-positive rate from 0.2066 to 0.1828, but recall fell from 0.4080 to 0.3480. Recall for delays of 120 minutes or more also fell, from 0.3924 to 0.3425. This is the opposite of what the weighting was meant to do.

**Accuracy is misleading here.** Most flights are not delayed, so always predicting "no delay" would score about 0.746 in the 15-minute task and 0.875 in the 45-minute task. All four models are below that. They trade accuracy for finding delays, so F1, PR-AUC and recall are more useful measures.

## Limitations

- The test period is 20 days in one summer. Results may differ in other seasons and years.
- No significance tests were run, so no statistical significance is claimed.
- This may not have been the first use of the test data. The report folder is named `corrected`, and its history before this run is not established.
- Each model was trained once with one random seed.
- Probabilities have not been calibrated.
- Weather, air traffic and earlier delays of the same aircraft are not included.
- Precision and F1 for single delay groups in the report should not be quoted. A group that contains only delayed flights has a precision of 1 by definition. Use recall instead.

The report itself says "None recorded" under limitations. It is kept unchanged, so the limitations are listed here.

## Source

- [Evaluation report](research-evaluation/report.md), with [full results](research-evaluation/test_evaluation.json) and comparisons as [JSON](research-evaluation/comparisons.json) and [CSV](research-evaluation/comparisons.csv)

These are exact copies of `reports/research_test_evaluation_1m_corrected/` in the separate research project, `flight-delay-ml`. The training and evaluation code is also in that project, not here. File paths inside the JSON files refer to the computer where the evaluation ran.
