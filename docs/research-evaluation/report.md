# Flight Delay Prediction — Test-Set Research Report

## Scope

These are test-set metrics from the untouched test partition. Saved validation thresholds are used; test data is not used to optimize thresholds.

No statistical significance is claimed.

## Test Dataset

- Date range: 2022-07-12 to 2022-07-31
- Test records: 391484
- Feature count: 34
- Feature contract: flight-delay-safe-34
- Contract version: 1
- Feature dtype: float32

## Environment

- joblib: 1.6.0
- numpy: 2.5.3
- pandas: 3.0.6
- python: 3.12.10
- scikit_learn: 1.9.1

## Warnings and Limitations

- None recorded.

## Experiments

### model_a_baseline

- Target threshold: 15 minutes
- Training method: class balancing only
- Saved validation threshold: 0.5082978151728585
- Test records: 391484
- Model artifact: `model_a_baseline/model.joblib`
- Model artifact SHA-256: `e34b116543be78bcd7b5205480622b09112e4d6177153c12fabf3c6c99cd823d`
- Threshold artifact: `model_a_baseline/threshold.json`
- Threshold artifact SHA-256: `04d60ae73c4a5ccedf71f0a1372c277ea5867074c3d94f306e2a567330e322fd`

| Metric | Value |
|---|---:|
| Accuracy | 0.6454465572028486 |
| Precision | 0.37764899122942946 |
| Recall | 0.613432941010642 |
| F1 | 0.4674938041418257 |
| False-positive rate | 0.3436700997052995 |
| PR-AUC | 0.41375091308356243 |
| ROC-AUC | 0.6820834603291552 |

| Confusion count | Value |
|---|---:|
| True negatives | 191754 |
| False positives | 100407 |
| False negatives | 38395 |
| True positives | 60928 |

### Severity subgroups

| Group | Records | Precision | Recall | F1 | False negatives | False positives |
|---|---:|---:|---:|---:|---:|---:|
| on_time_below_15 | 292161 | 0.0 | 0.0 | 0.0 | 0 | 100407 |
| moderate_15_to_45 | 50205 | 1.0 | 0.5890648341798626 | 0.7413981122851878 | 20631 | 0 |
| significant_45_to_120 | 34773 | 1.0 | 0.6517700514767204 | 0.7891777077493601 | 12109 | 0 |
| severe_120_plus | 14345 | 1.0 | 0.6057859881491809 | 0.7545040156283915 | 5655 | 0 |

### model_a_severity_weighted

- Target threshold: 15 minutes
- Training method: class balancing plus severity weighting
- Saved validation threshold: 0.476401507549395
- Test records: 391484
- Model artifact: `model_a_severity_weighted/model.joblib`
- Model artifact SHA-256: `47b4d59f64a0b11a42347a2ea1a474d2a56089f4d2720c5f4a9f95e10ebf75be`
- Threshold artifact: `model_a_severity_weighted/threshold.json`
- Threshold artifact SHA-256: `a9e1511e7a70abbbd1534a6e461df9ebab406b01f30cd7bf0677e42949451b13`

| Metric | Value |
|---|---:|
| Accuracy | 0.6196702802668819 |
| Precision | 0.3574066829290744 |
| Recall | 0.6254643939470214 |
| F1 | 0.4548819465546846 |
| False-positive rate | 0.3822994855576206 |
| PR-AUC | 0.38027442686333895 |
| ROC-AUC | 0.6586073682735584 |

| Confusion count | Value |
|---|---:|
| True negatives | 180468 |
| False positives | 111693 |
| False negatives | 37200 |
| True positives | 62123 |

### Severity subgroups

| Group | Records | Precision | Recall | F1 | False negatives | False positives |
|---|---:|---:|---:|---:|---:|---:|
| on_time_below_15 | 292161 | 0.0 | 0.0 | 0.0 | 0 | 111693 |
| moderate_15_to_45 | 50205 | 1.0 | 0.5888656508315905 | 0.7412403314570823 | 20641 | 0 |
| significant_45_to_120 | 34773 | 1.0 | 0.6726483190981508 | 0.8042913879958049 | 11383 | 0 |
| severe_120_plus | 14345 | 1.0 | 0.6391774137330081 | 0.7798758186612231 | 5176 | 0 |

### model_b_baseline

- Target threshold: 45 minutes
- Training method: class balancing only
- Saved validation threshold: 0.5692213446631238
- Test records: 391484
- Model artifact: `model_b_baseline/model.joblib`
- Model artifact SHA-256: `7c55246ab644e86d303944311f2da0b790decbbbf80bf298ce9ed09814879373`
- Threshold artifact: `model_b_baseline/threshold.json`
- Threshold artifact SHA-256: `ffda49c0ff51bcba8b527be620bd29da942379aaf71ba7f8e38ddc51c103a921`

| Metric | Value |
|---|---:|
| Accuracy | 0.7450317254345005 |
| Precision | 0.2207644855695087 |
| Recall | 0.4080174274196832 |
| F1 | 0.286508742083518 |
| False-positive rate | 0.20661806370959734 |
| PR-AUC | 0.20866854173081634 |
| ROC-AUC | 0.6666103264711313 |

| Confusion count | Value |
|---|---:|
| True negatives | 271627 |
| False positives | 70739 |
| False negatives | 29077 |
| True positives | 20041 |

### Severity subgroups

| Group | Records | Precision | Recall | F1 | False negatives | False positives |
|---|---:|---:|---:|---:|---:|---:|
| on_time_below_15 | 292161 | 0.0 | 0.0 | 0.0 | 0 | 53662 |
| moderate_15_to_45 | 50205 | 0.0 | 0.0 | 0.0 | 0 | 17077 |
| significant_45_to_120 | 34773 | 1.0 | 0.41445949443533775 | 0.5860323269289418 | 20361 | 0 |
| severe_120_plus | 14345 | 1.0 | 0.392401533635413 | 0.5636327225393011 | 8716 | 0 |

### model_b_severity_weighted

- Target threshold: 45 minutes
- Training method: class balancing plus severity weighting
- Saved validation threshold: 0.5618859922063052
- Test records: 391484
- Model artifact: `model_b_severity_weighted/model.joblib`
- Model artifact SHA-256: `4d47f1faba2070e97da9e1c412bc10df33d3219d03e0d7dcaafa8b983e430e65`
- Threshold artifact: `model_b_severity_weighted/threshold.json`
- Threshold artifact SHA-256: `12545203c6fa5d4e53c750175d4d44a139b4be86b7f124d08f5b3d762567369b`

| Metric | Value |
|---|---:|
| Accuracy | 0.7583451686403532 |
| Precision | 0.21454928835002635 |
| Recall | 0.3480190561504947 |
| F1 | 0.26545127026523385 |
| False-positive rate | 0.18278684215138186 |
| PR-AUC | 0.19743711839417993 |
| ROC-AUC | 0.6482969046295753 |

| Confusion count | Value |
|---|---:|
| True negatives | 279786 |
| False positives | 62580 |
| False negatives | 32024 |
| True positives | 17094 |

### Severity subgroups

| Group | Records | Precision | Recall | F1 | False negatives | False positives |
|---|---:|---:|---:|---:|---:|---:|
| on_time_below_15 | 292161 | 0.0 | 0.0 | 0.0 | 0 | 48453 |
| moderate_15_to_45 | 50205 | 0.0 | 0.0 | 0.0 | 0 | 14127 |
| significant_45_to_120 | 34773 | 1.0 | 0.3503005205187933 | 0.5188482344422201 | 22592 | 0 |
| severe_120_plus | 14345 | 1.0 | 0.34248867201115374 | 0.5102295150067504 | 9432 | 0 |

## Baseline vs Proposed Comparisons

### Model A: baseline vs severity weighted

| Metric | Baseline | Proposed | Improvement |
|---|---:|---:|---:|
| accuracy | 0.6454465572028486 | 0.6196702802668819 | -0.025776276935966735 |
| precision | 0.37764899122942946 | 0.3574066829290744 | -0.02024230830035506 |
| recall | 0.613432941010642 | 0.6254643939470214 | 0.012031452936379305 |
| f1 | 0.4674938041418257 | 0.4548819465546846 | -0.012611857587141062 |
| pr_auc | 0.41375091308356243 | 0.38027442686333895 | -0.03347648622022348 |
| roc_auc | 0.6820834603291552 | 0.6586073682735584 | -0.023476092055596864 |
| false_positive_rate | 0.3436700997052995 | 0.3822994855576206 | 0.03862938585232112 |
| severe_120_plus_recall | 0.6057859881491809 | 0.6391774137330081 | 0.03339142558382713 |
| severe_120_plus_f1 | 0.7545040156283915 | 0.7798758186612231 | 0.025371803032831597 |

For false-positive rate, a negative difference indicates improvement.

### Model B: baseline vs severity weighted

| Metric | Baseline | Proposed | Improvement |
|---|---:|---:|---:|
| accuracy | 0.7450317254345005 | 0.7583451686403532 | 0.013313443205852704 |
| precision | 0.2207644855695087 | 0.21454928835002635 | -0.006215197219482355 |
| recall | 0.4080174274196832 | 0.3480190561504947 | -0.0599983712691885 |
| f1 | 0.286508742083518 | 0.26545127026523385 | -0.021057471818284157 |
| pr_auc | 0.20866854173081634 | 0.19743711839417993 | -0.011231423336636404 |
| roc_auc | 0.6666103264711313 | 0.6482969046295753 | -0.018313421841555932 |
| false_positive_rate | 0.20661806370959734 | 0.18278684215138186 | -0.023831221558215487 |
| severe_120_plus_recall | 0.392401533635413 | 0.34248867201115374 | -0.049912861624259286 |
| severe_120_plus_f1 | 0.5636327225393011 | 0.5102295150067504 | -0.05340320753255068 |

For false-positive rate, a negative difference indicates improvement.
