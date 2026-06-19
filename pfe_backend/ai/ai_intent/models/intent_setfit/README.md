---
tags:
  - setfit
  - sentence-transformers
  - text-classification
  - generated_from_setfit_trainer
widget:
  - text: Pouvez-vous envoyer la localisation ?
  - text: nbadel el rdv
  - text: Je souhaite visiter l'appartement vendredi
  - text: najemch nji ghodwa badelha
  - text: Je veux visiter le bien la semaine prochaine
metrics:
  - accuracy
pipeline_tag: text-classification
library_name: setfit
inference: true
base_model: sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2
---

# SetFit with sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2

This is a [SetFit](https://github.com/huggingface/setfit) model that can be used for Text Classification. This SetFit model uses [sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2](https://huggingface.co/sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2) as the Sentence Transformer embedding model. A [LogisticRegression](https://scikit-learn.org/stable/modules/generated/sklearn.linear_model.LogisticRegression.html) instance is used for classification.

The model has been trained using an efficient few-shot learning technique that involves:

1. Fine-tuning a [Sentence Transformer](https://www.sbert.net) with contrastive learning.
2. Training a classification head with features from the fine-tuned Sentence Transformer.

## Model Details

### Model Description

- **Model Type:** SetFit
- **Sentence Transformer body:** [sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2](https://huggingface.co/sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2)
- **Classification head:** a [LogisticRegression](https://scikit-learn.org/stable/modules/generated/sklearn.linear_model.LogisticRegression.html) instance
- **Maximum Sequence Length:** 128 tokens
- **Number of Classes:** 4 classes
  <!-- - **Training Dataset:** [Unknown](https://huggingface.co/datasets/unknown) -->
  <!-- - **Language:** Unknown -->
  <!-- - **License:** Unknown -->

### Model Sources

- **Repository:** [SetFit on GitHub](https://github.com/huggingface/setfit)
- **Paper:** [Efficient Few-Shot Learning Without Prompts](https://arxiv.org/abs/2209.11055)
- **Blogpost:** [SetFit: Efficient Few-Shot Learning Without Prompts](https://huggingface.co/blog/setfit)

### Model Labels

| Label      | Examples                                                                                                                   |
| :--------- | :------------------------------------------------------------------------------------------------------------------------- |
| BOOK       | <ul><li>'I want to book a visit'</li><li>'Book an appointment'</li><li>'Schedule a visit for tomorrow'</li></ul>           |
| RESCHEDULE | <ul><li>'I want to reschedule my appointment'</li><li>'Move my visit to Friday'</li><li>'Change my booking time'</li></ul> |
| CANCEL     | <ul><li>'Cancel my appointment'</li><li>'Please cancel my visit'</li><li>'I want to cancel it'</li></ul>                   |
| UNKNOWN    | <ul><li>'Hello'</li><li>'Thanks'</li><li>'Okay'</li></ul>                                                                  |

## Uses

### Direct Use for Inference

First install the SetFit library:

```bash
pip install setfit
```

Then you can load this model and run inference.

```python
from setfit import SetFitModel

# Download from the ðŸ¤— Hub
model = SetFitModel.from_pretrained("setfit_model_id")
# Run inference
preds = model("nbadel el rdv")
```

<!--
### Downstream Use

*List how someone could finetune this model on their own dataset.*
-->

<!--
### Out-of-Scope Use

*List how the model may foreseeably be misused and address what users ought not to do with the model.*
-->

<!--
## Bias, Risks and Limitations

*What are the known or foreseeable issues stemming from this model? You could also flag here known failure cases or weaknesses of the model.*
-->

<!--
### Recommendations

*What are recommendations with respect to the foreseeable issues? For example, filtering explicit content.*
-->

## Training Details

### Training Set Metrics

| Training set | Min | Median | Max |
| :----------- | :-- | :----- | :-- |
| Word count   | 1   | 3.8915 | 12  |

| Label      | Training Sample Count |
| :--------- | :-------------------- |
| BOOK       | 150                   |
| CANCEL     | 150                   |
| RESCHEDULE | 150                   |
| UNKNOWN    | 149                   |

### Training Hyperparameters

- batch_size: (8, 8)
- num_epochs: (1, 1)
- max_steps: -1
- sampling_strategy: oversampling
- num_iterations: 20
- body_learning_rate: (2e-05, 2e-05)
- head_learning_rate: 2e-05
- loss: CosineSimilarityLoss
- distance_metric: cosine_distance
- margin: 0.25
- end_to_end: False
- use_amp: False
- warmup_proportion: 0.1
- l2_weight: 0.01
- seed: 42
- eval_max_steps: -1
- load_best_model_at_end: False

### Training Results

| Epoch  | Step | Training Loss | Validation Loss |
| :----: | :--: | :-----------: | :-------------: |
| 0.0003 |  1   |    0.4407     |        -        |
| 0.0167 |  50  |    0.2779     |        -        |
| 0.0334 | 100  |    0.2623     |        -        |
| 0.0501 | 150  |    0.2181     |        -        |
| 0.0668 | 200  |    0.2051     |        -        |
| 0.0835 | 250  |    0.1945     |        -        |
| 0.1002 | 300  |    0.1425     |        -        |
| 0.1169 | 350  |    0.0929     |        -        |
| 0.1336 | 400  |    0.0792     |        -        |
| 0.1503 | 450  |     0.034     |        -        |
| 0.1669 | 500  |    0.0225     |        -        |
| 0.1836 | 550  |    0.0208     |        -        |
| 0.2003 | 600  |    0.0105     |        -        |
| 0.2170 | 650  |    0.0074     |        -        |
| 0.2337 | 700  |    0.0037     |        -        |
| 0.2504 | 750  |    0.0041     |        -        |
| 0.2671 | 800  |     0.005     |        -        |
| 0.2838 | 850  |    0.0035     |        -        |
| 0.3005 | 900  |    0.0016     |        -        |
| 0.3172 | 950  |    0.0008     |        -        |
| 0.3339 | 1000 |     0.003     |        -        |
| 0.3506 | 1050 |    0.0009     |        -        |
| 0.3673 | 1100 |     0.001     |        -        |
| 0.3840 | 1150 |    0.0006     |        -        |
| 0.4007 | 1200 |    0.0006     |        -        |
| 0.4174 | 1250 |    0.0004     |        -        |
| 0.4341 | 1300 |    0.0005     |        -        |
| 0.4508 | 1350 |    0.0003     |        -        |
| 0.4674 | 1400 |    0.0003     |        -        |
| 0.4841 | 1450 |    0.0004     |        -        |
| 0.5008 | 1500 |    0.0003     |        -        |
| 0.5175 | 1550 |    0.0003     |        -        |
| 0.5342 | 1600 |    0.0003     |        -        |
| 0.5509 | 1650 |    0.0002     |        -        |
| 0.5676 | 1700 |    0.0002     |        -        |
| 0.5843 | 1750 |    0.0003     |        -        |
| 0.6010 | 1800 |    0.0002     |        -        |
| 0.6177 | 1850 |    0.0002     |        -        |
| 0.6344 | 1900 |    0.0002     |        -        |
| 0.6511 | 1950 |    0.0002     |        -        |
| 0.6678 | 2000 |    0.0002     |        -        |
| 0.6845 | 2050 |    0.0002     |        -        |
| 0.7012 | 2100 |    0.0002     |        -        |
| 0.7179 | 2150 |    0.0002     |        -        |
| 0.7346 | 2200 |    0.0002     |        -        |
| 0.7513 | 2250 |    0.0002     |        -        |
| 0.7679 | 2300 |    0.0002     |        -        |
| 0.7846 | 2350 |    0.0002     |        -        |
| 0.8013 | 2400 |    0.0002     |        -        |
| 0.8180 | 2450 |    0.0002     |        -        |
| 0.8347 | 2500 |    0.0002     |        -        |
| 0.8514 | 2550 |    0.0002     |        -        |
| 0.8681 | 2600 |    0.0001     |        -        |
| 0.8848 | 2650 |    0.0001     |        -        |
| 0.9015 | 2700 |    0.0002     |        -        |
| 0.9182 | 2750 |    0.0002     |        -        |
| 0.9349 | 2800 |    0.0001     |        -        |
| 0.9516 | 2850 |    0.0001     |        -        |
| 0.9683 | 2900 |    0.0001     |        -        |
| 0.9850 | 2950 |    0.0001     |        -        |

### Framework Versions

- Python: 3.10.20
- SetFit: 1.1.3
- Sentence Transformers: 5.4.0
- Transformers: 4.55.4
- PyTorch: 2.11.0+cpu
- Datasets: 4.8.5
- Tokenizers: 0.21.4

## Citation

### BibTeX

```bibtex
@article{https://doi.org/10.48550/arxiv.2209.11055,
    doi = {10.48550/ARXIV.2209.11055},
    url = {https://arxiv.org/abs/2209.11055},
    author = {Tunstall, Lewis and Reimers, Nils and Jo, Unso Eun Seo and Bates, Luke and Korat, Daniel and Wasserblat, Moshe and Pereg, Oren},
    keywords = {Computation and Language (cs.CL), FOS: Computer and information sciences, FOS: Computer and information sciences},
    title = {Efficient Few-Shot Learning Without Prompts},
    publisher = {arXiv},
    year = {2022},
    copyright = {Creative Commons Attribution 4.0 International}
}
```

<!--
## Glossary

*Clearly define terms in order to be accessible across audiences.*
-->

<!--
## Model Card Authors

*Lists the people who create the model card, providing recognition and accountability for the detailed work that goes into its construction.*
-->

<!--
## Model Card Contact

*Provides a way for people who have updates to the Model Card, suggestions, or questions, to contact the Model Card authors.*
-->

---

## Current Workspace Update (2026-06-11)

- Active development branches in this workspace are `frontend-v17` and `backend-v17`.
- Frontend runtime is now `Next.js 16.1.6` with `React 19.2.3`.
- Backend integrations now run through `src/routes/integration_V5.routes.js`, `src/routes/createTelegramIntegrationRouter.js`, and `src/services/integration_v5.service.js`; legacy v2/v4 integration files are no longer part of the active path.
- Frontend cleanup removed legacy mini-game UI modules and keeps optimized assets under `public/brand/` and `public/images/hestia/`.
- QA tooling now includes Playwright E2E (`pfe_frontend/e2e/*`), Lighthouse CI (`pfe_frontend/lighthouserc.json`, `pfe_frontend/docker-compose.lighthouse.yml`), and backend audit helpers (`pfe_backend/scripts/run-audit.mjs`, `pfe_backend/test/security-headers.test.js`, `pfe_backend/test/load.mjs`).
- The latest checked-in smoke report is `TECHNICAL_SOUTENANCE_TEST_REPORT.md` generated on `2026-06-04`, with `11` passed scenarios and `0` failed.
- Compose files currently live inside the app folders: `pfe_backend/docker-compose.yml`, `pfe_backend/n8n/docker-compose.yml`, and `pfe_frontend/docker-compose.lighthouse.yml`. There is currently no root `docker-compose.yml` checked into this workspace.
