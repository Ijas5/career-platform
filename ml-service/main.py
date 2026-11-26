
import re
from typing import List

from fastapi import FastAPI
from pydantic import BaseModel, Field
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity


app = FastAPI(
    title="Career Platform ML Service",
    description="Resume and Job Description Matching API",
    version="1.0.0",
)


# Skills and their commonly used aliases
SKILL_ALIASES = {
    "javascript": ["javascript", "js"],
    "typescript": ["typescript"],
    "node.js": ["node.js", "nodejs"],
    "express.js": ["express.js", "express"],
    "react": ["react", "react.js"],
    "next.js": ["next.js", "nextjs"],
    "angular": ["angular"],
    "python": ["python"],
    "java": ["java"],
    "c++": ["c++"],
    "c#": ["c#"],
    "sql": ["sql"],
    "mongodb": ["mongodb"],
    "mysql": ["mysql"],
    "postgresql": ["postgresql", "postgres"],
    "redis": ["redis"],
    "html": ["html"],
    "css": ["css"],
    "tailwind css": ["tailwind css", "tailwind"],
    "bootstrap": ["bootstrap"],
    "docker": ["docker"],
    "kubernetes": ["kubernetes"],
    "aws": ["aws", "amazon web services"],
    "azure": ["azure"],
    "git": ["git"],
    "fastapi": ["fastapi"],
    "django": ["django"],
    "machine learning": ["machine learning"],
    "scikit-learn": ["scikit-learn", "sklearn"],
    "tensorflow": ["tensorflow"],
    "pytorch": ["pytorch"],
    "nlp": ["nlp", "natural language processing"],
    "rest api": ["rest api", "restful api"],
    "graphql": ["graphql"],
}


class MatchRequest(BaseModel):
    resume_text: str = Field(min_length=30, max_length=20000)
    job_description: str = Field(min_length=30, max_length=20000)


def extract_skills(text: str) -> set[str]:
    """Extract known skills from text using a skill dictionary."""

    text = text.lower()
    found_skills = set()

    for skill, aliases in SKILL_ALIASES.items():
        for alias in aliases:
            pattern = (
                r"(?<![a-z0-9])"
                + re.escape(alias)
                + r"(?![a-z0-9])"
            )

            if re.search(pattern, text):
                found_skills.add(skill)
                break

    return found_skills


def calculate_similarity(resume: str, job_description: str) -> float:
    """Calculate TF-IDF cosine similarity between two documents."""

    documents = [resume.lower(), job_description.lower()]

    vectorizer = TfidfVectorizer(
        stop_words="english",
        ngram_range=(1, 2),
        sublinear_tf=True,
    )

    vectors = vectorizer.fit_transform(documents)

    similarity = cosine_similarity(
        vectors[0:1],
        vectors[1:2],
    )[0][0]

    return float(similarity)


@app.get("/")
def home():
    return {
        "success": True,
        "service": "Career Platform ML Service",
        "version": "1.0.0",
    }


@app.get("/health")
def health():
    return {
        "success": True,
        "status": "healthy",
        "model": "TF-IDF + Cosine Similarity",
    }


@app.post("/api/ml/match")
def match_resume(request: MatchRequest):

    resume = request.resume_text
    job_description = request.job_description

    # 1. Calculate text similarity
    similarity = calculate_similarity(
        resume,
        job_description,
    )

    # 2. Extract technical skills
    resume_skills = extract_skills(resume)
    job_skills = extract_skills(job_description)

    # 3. Find matched and missing skills
    matched_skills = sorted(resume_skills & job_skills)
    missing_skills = sorted(job_skills - resume_skills)

    # 4. Calculate skill coverage
    skill_coverage = (
        len(matched_skills) / len(job_skills)
        if job_skills
        else None
    )

    # 5. Calculate overall matching score
    if skill_coverage is not None:
        matching_score = (
            similarity * 70
            + skill_coverage * 30
        )
    else:
        matching_score = similarity * 100

    # 6. Generate improvement suggestions
    suggestions: List[str] = []

    if missing_skills:
        suggestions.append(
            "Review the missing job skills and develop "
            "relevant experience where appropriate."
        )

    if similarity < 0.2:
        suggestions.append(
            "Improve alignment between your resume "
            "and the job description."
        )

    if not job_skills:
        suggestions.append(
            "No recognized technical skills were detected "
            "in the job description."
        )

    if not suggestions:
        suggestions.append(
            "Your resume has good keyword and skill alignment. "
            "Continue tailoring it to the job responsibilities."
        )

    return {
        "success": True,
        "matching_score": round(matching_score, 2),
        "text_similarity_score": round(similarity * 100, 2),
        "skill_coverage_score": (
            round(skill_coverage * 100, 2)
            if skill_coverage is not None
            else None
        ),
        "matched_skills": matched_skills,
        "missing_skills": missing_skills,
        "resume_skills": sorted(resume_skills),
        "job_skills": sorted(job_skills),
        "suggestions": suggestions,
    }
