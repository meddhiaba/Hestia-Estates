# -*- coding: utf-8 -*-

import json
from pathlib import Path

from datasets import Dataset
from sklearn.metrics import classification_report, accuracy_score
from setfit import SetFitModel, SetFitTrainer


BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
MODELS_DIR = BASE_DIR / "models"
OUTPUT_DIR = MODELS_DIR / "intent_setfit"


# Loads json file.
def load_json_file(path: Path):
    if not path.exists():
        raise FileNotFoundError(f"Missing training file: {path}")

    with open(path, "r", encoding="utf-8") as file:
        return json.load(file)


# Builds dataset.
def build_dataset(records):
    texts = [item["text"] for item in records]
    labels = [item["label"] for item in records]

    return Dataset.from_dict({
        "text": texts,
        "label": labels,
    })


# Handles main.
def main():
    train_records = load_json_file(DATA_DIR / "train_intents.json")
    eval_records = load_json_file(DATA_DIR / "eval_intents.json")

    train_dataset = build_dataset(train_records)
    eval_dataset = build_dataset(eval_records)

    model = SetFitModel.from_pretrained(
        "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
    )

    trainer = SetFitTrainer(
        model=model,
        train_dataset=train_dataset,
        eval_dataset=eval_dataset,
        metric="accuracy",
        batch_size=8,
        num_iterations=20,
        num_epochs=1,
    )

    trainer.train()

    predictions = trainer.model.predict(eval_dataset["text"])
    true_labels = eval_dataset["label"]

    print("Accuracy:", accuracy_score(true_labels, predictions))
    print()
    print("Classification report:")
    print(classification_report(true_labels, predictions))

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    trainer.model.save_pretrained(str(OUTPUT_DIR))

    print()
    print(f"Model saved to: {OUTPUT_DIR}")


if __name__ == "__main__":
    main()