"""ML Stylometry & Authorship Attribution Engine."""

from __future__ import annotations

import math
import re
from collections import Counter
from typing import Any

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics.pairwise import cosine_similarity
from sklearn.pipeline import FeatureUnion

# Top English function words for Burrows' Delta authorship attribution
FUNCTION_WORDS = [
    "the", "and", "to", "of", "a", "in", "is", "it", "you", "that",
    "for", "on", "with", "as", "are", "be", "this", "have", "from", "or",
    "by", "not", "but", "all", "your", "we", "will", "can", "if", "via",
    "only", "do", "no", "my", "our", "they", "been", "has", "at", "an",
    "please", "kindly", "actually", "check", "must", "once", "before", "after",
]

UK_SPELLINGS = {
    "organisation", "organisations", "realised", "realise", "behaviour",
    "colour", "favour", "honour", "centre", "defence", "licence", "analyse",
    "weaponised", "deserialisation", "optimised", "cheers",
}
US_SPELLINGS = {
    "organization", "organizations", "realized", "realize", "behavior",
    "color", "favor", "honor", "center", "defense", "license", "analyze",
    "weaponized", "deserialization", "optimized", "normalized", "folks",
}
SOUTH_ASIA_MARKERS = ("kindly", "timepass", "100 percent", "same on", "test it out", "actually")
EAST_EUROPE_MARKERS = ("--", "cis ", "strictly business", "header", "affiliates", "audit log")


def extract_linguistic_profile(text: str) -> dict[str, Any]:
    """Extract quantitative stylometric & psycholinguistic metrics from text."""
    clean = text.strip()
    if not clean:
        return {"word_count": 0, "char_count": 0, "features": {}}

    words = re.findall(r"[A-Za-z0-9']+", clean)
    lower_words = [w.lower() for w in words]
    sentences = [s.strip() for s in re.split(r"[.!?]+", clean) if s.strip()]

    word_count = len(words)
    char_count = len(clean)
    unique_words = len(set(lower_words))
    freq = Counter(lower_words)
    hapax = sum(1 for _, c in freq.items() if c == 1)

    ttr = unique_words / max(1, word_count)
    hapax_ratio = hapax / max(1, word_count)
    avg_word_len = sum(len(w) for w in words) / max(1, word_count)
    avg_sent_len = word_count / max(1, len(sentences))

    punct_counts = {
        "exclamation": clean.count("!"),
        "question": clean.count("?"),
        "semicolon": clean.count(";"),
        "colon": clean.count(":"),
        "double_hyphen": clean.count("--"),
        "ellipsis": clean.count("..."),
        "comma": clean.count(","),
    }

    uppercase_chars = sum(1 for c in clean if c.isupper())
    digit_chars = sum(1 for c in clean if c.isdigit())
    leet_tokens = sum(1 for w in lower_words if re.search(r"[a-z]+[0-9]+[a-z]*|[0-9]+[a-z]+", w))

    uk_hits = sorted(w for w in set(lower_words) if w in UK_SPELLINGS)
    us_hits = sorted(w for w in set(lower_words) if w in US_SPELLINGS)
    lower_text = clean.lower()
    sa_hits = [m for m in SOUTH_ASIA_MARKERS if m in lower_text]
    ee_hits = [m for m in EAST_EUROPE_MARKERS if m in lower_text]

    fn_vec = [freq[fw] / max(1, word_count) for fw in FUNCTION_WORDS]

    dialect_hints: list[str] = []
    if uk_hits:
        dialect_hints.append(f"Commonwealth/UK orthography ({', '.join(uk_hits[:4])})")
    if us_hits:
        dialect_hints.append(f"North American/US orthography ({', '.join(us_hits[:4])})")
    if sa_hits:
        dialect_hints.append(f"South Asian discourse markers ({', '.join(sa_hits[:3])})")
    if ee_hits:
        dialect_hints.append(f"Eastern European / RaaS phrasing ({', '.join(ee_hits[:3])})")
    if punct_counts["double_hyphen"] > 0:
        dialect_hints.append("Uses ASCII double-hyphen '--' as clause dash")
    if leet_tokens > 0:
        dialect_hints.append(f"Contains {leet_tokens} alphanumeric/leet tokens")

    return {
        "word_count": word_count,
        "char_count": char_count,
        "sentence_count": len(sentences),
        "type_token_ratio": round(ttr, 4),
        "hapax_legomena_ratio": round(hapax_ratio, 4),
        "avg_word_length": round(avg_word_len, 2),
        "avg_sentence_length": round(avg_sent_len, 2),
        "uppercase_ratio": round(uppercase_chars / max(1, char_count), 4),
        "digit_ratio": round(digit_chars / max(1, char_count), 4),
        "punctuation_profile": punct_counts,
        "uk_markers": uk_hits,
        "us_markers": us_hits,
        "dialect_hints": dialect_hints,
        "function_word_vector": fn_vec,
    }


def _burrows_delta(vec_a: list[float], vec_b: list[float], all_vecs: list[list[float]]) -> float:
    """Compute Burrows' Delta distance (standardized Manhattan distance on function words)."""
    arr = np.array(all_vecs, dtype=float)
    stds = np.std(arr, axis=0)
    stds[stds < 1e-6] = 1.0
    z_a = np.array(vec_a, dtype=float) / stds
    z_b = np.array(vec_b, dtype=float) / stds
    return float(np.mean(np.abs(z_a - z_b)))


def attribute_text_to_actors(query_text: str, actors: list[dict[str, Any]]) -> dict[str, Any]:
    """Train TF-IDF + LogisticRegression + Cosine + Burrows' Delta ensemble on corpus and attribute query_text."""
    clean_query = query_text.strip()
    query_profile = extract_linguistic_profile(clean_query)
    if len(clean_query) < 20 or query_profile["word_count"] < 5:
        return {
            "analyzed": False,
            "reason": "Text too short for reliable ML stylometry (need at least 5 words).",
            "query_profile": query_profile,
            "candidates": [],
        }

    docs: list[str] = []
    labels: list[str] = []
    actor_map: dict[str, dict[str, Any]] = {}
    actor_combined_texts: dict[str, str] = {}

    for actor in actors:
        samples = [s.strip() for s in actor.get("writing_samples", []) if s and len(s.strip()) > 15]
        if not samples:
            continue
        aid = actor["id"]
        actor_map[aid] = actor
        actor_combined_texts[aid] = " ".join(samples)
        for s in samples:
            docs.append(s)
            labels.append(aid)

    if len(set(labels)) < 2:
        return {
            "analyzed": False,
            "reason": "Need at least 2 threat actors with writing samples in corpus.",
            "query_profile": query_profile,
            "candidates": [],
        }

    vectorizer = FeatureUnion(
        [
            ("char_wb", TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), max_features=4500, sublinear_tf=True)),
            ("word", TfidfVectorizer(analyzer="word", ngram_range=(1, 2), max_features=3000, sublinear_tf=True)),
        ]
    )
    X_train = vectorizer.fit_transform(docs)
    X_query = vectorizer.transform([clean_query])

    clf = LogisticRegression(C=3.0, max_iter=1000, class_weight="balanced")
    clf.fit(X_train, labels)
    probs = clf.predict_proba(X_query)[0]
    class_names = list(clf.classes_)

    # Per-actor centroid cosine similarity
    actor_ids = list(actor_combined_texts.keys())
    actor_vecs = vectorizer.transform([actor_combined_texts[aid] for aid in actor_ids])
    cos_sims = cosine_similarity(X_query, actor_vecs)[0]
    cos_map = {aid: float(sim) for aid, sim in zip(actor_ids, cos_sims)}

    # Burrows' Delta on function words
    actor_fn_vecs = {
        aid: extract_linguistic_profile(actor_combined_texts[aid])["function_word_vector"]
        for aid in actor_ids
    }
    all_fn_vecs = list(actor_fn_vecs.values()) + [query_profile["function_word_vector"]]

    # Extract shared informative tokens for explainability
    query_tokens = set(re.findall(r"\b[a-z]{3,16}\b", clean_query.lower()))

    candidates: list[dict[str, Any]] = []
    prob_map = {cls: float(p) for cls, p in zip(class_names, probs)}

    for aid in actor_ids:
        actor = actor_map[aid]
        ml_prob = prob_map.get(aid, 0.0)
        cos_sim = max(0.0, cos_map.get(aid, 0.0))
        b_delta = _burrows_delta(query_profile["function_word_vector"], actor_fn_vecs[aid], all_fn_vecs)
        delta_sim = math.exp(-0.55 * b_delta)

        # Ensemble score (0..100)
        combined_score = (0.50 * ml_prob + 0.32 * cos_sim + 0.18 * delta_sim) * 100.0

        actor_tokens = set(re.findall(r"\b[a-z]{3,16}\b", actor_combined_texts[aid].lower()))
        shared_terms = sorted(
            t for t in (query_tokens & actor_tokens)
            if t not in FUNCTION_WORDS and len(t) >= 4
        )[:10]

        actor_prof = extract_linguistic_profile(actor_combined_texts[aid])
        matching_markers: list[str] = []
        if query_profile["uk_markers"] and actor_prof["uk_markers"]:
            matching_markers.append("Shared UK/Commonwealth spelling")
        if query_profile["us_markers"] and actor_prof["us_markers"]:
            matching_markers.append("Shared US spelling")
        if query_profile["punctuation_profile"]["double_hyphen"] > 0 and actor_prof["punctuation_profile"]["double_hyphen"] > 0:
            matching_markers.append("Shared '--' dash formatting")

        candidates.append(
            {
                "actor_id": aid,
                "primary_alias": actor["primary_alias"],
                "ml_probability": round(ml_prob * 100, 2),
                "tfidf_cosine_similarity": round(cos_sim * 100, 2),
                "burrows_delta_distance": round(b_delta, 3),
                "stylometry_score": round(min(99.5, combined_score), 2),
                "shared_distinctive_terms": shared_terms,
                "matching_markers": matching_markers,
            }
        )

    candidates.sort(key=lambda c: c["stylometry_score"], reverse=True)
    # Strip heavy vector from returned query_profile
    returned_profile = {k: v for k, v in query_profile.items() if k != "function_word_vector"}

    return {
        "analyzed": True,
        "model": "Ensemble(CharNGram[3-5]+WordNGram[1-2] TF-IDF + LogisticRegression + BurrowsDelta)",
        "corpus_size_samples": len(docs),
        "corpus_actors": len(actor_ids),
        "query_profile": returned_profile,
        "candidates": candidates,
    }


def compare_two_texts(text_a: str, text_b: str) -> dict[str, Any]:
    """Direct pairwise authorship verification between two writing samples."""
    prof_a = extract_linguistic_profile(text_a)
    prof_b = extract_linguistic_profile(text_b)
    if prof_a["word_count"] < 4 or prof_b["word_count"] < 4:
        return {"compared": False, "reason": "Both texts must have at least 4 words."}

    vec = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 4), use_idf=False, norm="l2")
    mat = vec.fit_transform([text_a, text_b])
    char_cos = float(cosine_similarity(mat[0:1], mat[1:2])[0][0])

    wvec = TfidfVectorizer(analyzer="word", ngram_range=(1, 2), use_idf=False, norm="l2")
    wmat = wvec.fit_transform([text_a, text_b])
    word_cos = float(cosine_similarity(wmat[0:1], wmat[1:2])[0][0])

    fn_a = np.array(prof_a["function_word_vector"], dtype=float)
    fn_b = np.array(prof_b["function_word_vector"], dtype=float)
    fn_norm = np.linalg.norm(fn_a) * np.linalg.norm(fn_b)
    fn_cos = float(np.dot(fn_a, fn_b) / fn_norm) if fn_norm > 0 else 0.0

    # Structural & dialect style similarity
    avg_len_diff = abs(prof_a["avg_word_length"] - prof_b["avg_word_length"])
    structural_sim = math.exp(-0.25 * avg_len_diff)
    uk_agree = 1.0 if (prof_a["uk_markers"] and prof_b["uk_markers"]) else 0.0
    us_agree = 1.0 if (prof_a["us_markers"] and prof_b["us_markers"]) else 0.0
    dialect_bonus = 0.12 * max(uk_agree, us_agree)

    overall = (
        0.38 * char_cos + 0.22 * word_cos + 0.22 * fn_cos + 0.18 * structural_sim + dialect_bonus
    ) * 100.0
    verdict = (
        "HIGH PROBABILITY SAME AUTHOR"
        if overall >= 58
        else "MODERATE / POSSIBLE SHARED AUTHOR"
        if overall >= 36
        else "UNLIKELY SAME AUTHOR"
    )

    return {
        "compared": True,
        "overall_similarity_score": round(min(99.5, overall), 2),
        "verdict": verdict,
        "char_ngram_cosine": round(char_cos * 100, 2),
        "word_ngram_cosine": round(word_cos * 100, 2),
        "burrows_delta": round(1.0 - fn_cos, 3),
        "profile_a": {k: v for k, v in prof_a.items() if k != "function_word_vector"},
        "profile_b": {k: v for k, v in prof_b.items() if k != "function_word_vector"},
    }
