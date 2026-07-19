"""
Module 5 - Mapping engine

Two scoring layers, combined:
1. Fuzzy text matching (rapidfuzz) - always available, catches near-identical
   names like "Patient_Name" vs "patient name".
2. Semantic embeddings (sentence-transformers) - OPTIONAL. Catches
   conceptually-related but textually different names (e.g. "DOB" vs
   "date de naissance"). Loaded lazily and only if the package + model are
   available; falls back to fuzzy-only otherwise, same pattern as openpyxl
   in Module 3.

No paid API is used anywhere in this file - both layers run fully locally.
"""
import re
from functools import lru_cache

from rapidfuzz import fuzz

from plugins.canonical_fields import CANONICAL_FIELDS

# Weight given to each layer when both are available. Fuzzy alone is used
# at weight 1.0 if semantic scoring isn't available.
FUZZY_WEIGHT = 0.5
SEMANTIC_WEIGHT = 0.5

AUTO_APPLY_THRESHOLD = 0.90  # "correction automatique": auto-accept above this confidence


def normalize(name: str) -> str:
    """Lowercase, replace separators with spaces, strip accents-insensitive punctuation."""
    name = name.strip().lower()
    name = re.sub(r"[_\-\.]+", " ", name)
    name = re.sub(r"\s+", " ", name)
    return name.strip()


@lru_cache(maxsize=1)
def _get_embedding_model():
    """
    Lazily loads a small multilingual sentence-transformers model, once per
    process. Returns None if the package isn't installed or the model can't
    be downloaded/loaded - callers must handle that gracefully (fuzzy-only
    fallback), not crash.
    """
    try:
        from sentence_transformers import SentenceTransformer
        return SentenceTransformer("paraphrase-multilingual-MiniLM-L12-v2")
    except Exception:
        return None


def _fuzzy_score(source_norm: str, synonyms: list[str]) -> float:
    best = 0.0
    for syn in synonyms:
        score = fuzz.token_sort_ratio(source_norm, syn) / 100.0
        best = max(best, score)
    return best


def _semantic_score(source_norm: str, synonyms: list[str], model) -> float:
    try:
        import numpy as np
        source_emb = model.encode([source_norm])[0]
        synonym_embs = model.encode(synonyms)
        sims = synonym_embs @ source_emb / (
            (synonym_embs ** 2).sum(axis=1) ** 0.5 * (source_emb ** 2).sum() ** 0.5 + 1e-9
        )
        return float(np.max(sims))
    except Exception:
        return 0.0


def score_column(source_column: str) -> list[dict]:
    """
    Scores a single source column name against every canonical field.
    Returns a list of {field_key, label, confidence, method} sorted
    descending by confidence.
    """
    source_norm = normalize(source_column)
    model = _get_embedding_model()
    use_semantic = model is not None

    results = []
    for field_key, meta in CANONICAL_FIELDS.items():
        synonyms = meta["synonyms"]
        fuzzy = _fuzzy_score(source_norm, synonyms)

        if use_semantic:
            semantic = _semantic_score(source_norm, synonyms, model)
            confidence = FUZZY_WEIGHT * fuzzy + SEMANTIC_WEIGHT * semantic
            method = "fuzzy+semantic"
        else:
            confidence = fuzzy
            method = "fuzzy"

        results.append({
            "field_key": field_key,
            "label": meta["label"],
            "confidence": round(confidence, 4),
            "method": method,
        })

    results.sort(key=lambda r: r["confidence"], reverse=True)
    return results


def is_semantic_available() -> bool:
    return _get_embedding_model() is not None