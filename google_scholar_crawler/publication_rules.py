"""Eligibility rules for the public archive, independent of citation totals."""
from datetime import date
from html import unescape
import re
import unicodedata

# Invalidate old approvals on any material change to the checks below.
POLICY_VERSION = 2

# Only abbreviate known journal titles, never substrings of a different venue.
JOURNALS = {
    "IEEE Transactions on Image Processing": "IEEE TIP",
    "IEEE Transactions on Knowledge and Data Engineering": "IEEE TKDE",
    "IEEE Transactions on Geoscience and Remote Sensing": "IEEE TGRS",
    "IEEE Transactions on Pattern Analysis and Machine Intelligence": "IEEE TPAMI",
    "IEEE Robotics and Automation Letters": "IEEE RA-L",
    "Journal of Computational Physics": "J. Comput. Phys.",
    "Physica A: Statistical Mechanics and its Applications": "Physica A",
}
# These series deposit conference papers as journal articles, with volume,
# issue and ISSN. A similarly named journal should never inherit this rule.
SERIAL_PROCEEDINGS = {
    "Proceedings of the AAAI Conference on Artificial Intelligence": "AAAI",
    "Proceedings of the International Conference on Automated Planning and Scheduling": "ICAPS",
    "Advances in Neural Information Processing Systems": "NeurIPS",
}
# Abbreviation and classification are separate. Unfamiliar regular proceedings
# retain the publisher's full name until a reliable abbreviation is known.
CONFERENCE_NAMES = {
    "aaai conference on artificial intelligence": "AAAI",
    "conference on automated planning and scheduling": "ICAPS",
    "international conference on robotics and automation": "ICRA",
    "international conference on acoustics, speech and signal processing": "ICASSP",
    "international conference on multimedia and expo": "ICME",
    "ieee conference on artificial intelligence (cai)": "IEEE CAI",
    "asian conference on machine learning": "ACML",
    "international conference on web services": "ICWS",
    "international conference on neural information processing": "ICONIP",
    "conference on neural information processing systems": "NeurIPS",
    "international conference on machine learning": "ICML",
    "conference on computer vision and pattern recognition": "CVPR",
    "international conference on computer vision": "ICCV",
    "european conference on computer vision": "ECCV",
    "international joint conference on artificial intelligence": "IJCAI",
    "international conference on knowledge discovery and data mining": "KDD",
    "international conference on learning representations": "ICLR",
}
# Verified main proceedings volumes whose Crossref chapter records only
# contain a book title. Do not treat arbitrary book chapters as conferences.
PROCEEDINGS_VOLUMES = {
    "10.1007/978-3-031-30108-7": ("Neural Information Processing", "ICONIP"),
    "10.1007/978-3-319-94289-6": ("Web Services – ICWS 2018", "ICWS"),
}


def normalize(value):
    text = unicodedata.normalize("NFKD", re.sub("<[^>]+>", "", value)).casefold()
    return "".join(c for c in text if c.isalnum())


def has_han(text):
    return any("CJK UNIFIED IDEOGRAPH" in unicodedata.name(c, "") for c in text)


def author_name(author):
    family = (author.get("family") or "").strip()
    given = (author.get("given") or "").strip()
    if not family and not given:
        return (author.get("name") or "").strip()
    if has_han(family) and (not given or has_han(given)):
        return family + given
    return (given + " " + family).strip()


def matches_profile(author):
    orcid = (author.get("ORCID") or "").rstrip("/").split("/")[-1]
    if orcid:
        return orcid == "0000-0001-9887-4301"
    names = normalize(author.get("family") or ""), normalize(author.get("given") or "")
    return names in (("yao", "yao"), ("姚", "瑶")) or author.get("name") == "姚瑶"


def short_venue(venue):
    for name, short in {**JOURNALS, **SERIAL_PROCEEDINGS}.items():
        if normalize(name) == normalize(venue):
            return short
    for name, short in CONFERENCE_NAMES.items():
        if name in venue.casefold():
            return short
    return venue


def strings(value):
    """Crossref fields may contain multiple language variants."""
    if isinstance(value, str):
        value = [value]
    return [unescape(re.sub("<[^>]+>", "", s)).strip()
            for s in value or [] if isinstance(s, str) and s.strip()]


# Only inspect publication labels and provenance, not a paper's abstract or
# references. 'Abstract reasoning' and 'workshop scheduling' can be topics.
LABELS = (
    ("patent", r"\bpatents?\b|专利"),
    ("workshop", r"\bwork[\s-]?shops?\b|\b(?:cvpr|iccv|eccv|icra|aaai|icml|neurips)w\b"
                 r"|研讨班|专题研讨会|工作坊|研讨会论文集"),
    ("preprint", r"\b(?:arxiv|biorxiv|medrxiv|techrxiv|chemrxiv|eartharxiv|ssrn|pre[\s-]?prints?"
                 r"|research\s*square|egusphere|authorea|osf\.io|zenodo|figshare)\b|预印[本版]"),
    ("abstract-only", r"\babstracts?\b|\b(?:egu|agu)\s*(?:\d{2,4}|general assembly|fall meeting)\b"
                      r"|会议摘要|摘要集|扩展摘要|仅摘要"),
    ("non-regular", r"\b(?:companion|posters?|demos?|demonstrations?|tutorials?|keynotes?|editorials?"
                    r"|corrigend[au]m?|errat(?:a|um)|retract(?:ed|ion)|withdrawn|corrections?|preface"
                    r"|front matter|back matter|doctoral consortium|doctoral symposium|position papers?"
                    r"|short papers?|late[\s-]breaking|work[s]? in progress|extended summaries"
                    r"|accepted manuscript|in press|forthcoming|to appear|unpublished|under review"
                    r"|supplementary (?:material|data)|suppl(?:ement)?|non[\s-]?archival|brief communications?"
                    r"|discussion papers?|book reviews?|letters? to the editor|invited (?:talk|lecture)s?"
                    r"|data sets?|datasets?|dissertations?|thesis)\b"
                    r"|短文集|短论文|海报|墙报|壁报|大会报告|勘误|撤稿|待发表|待刊|录用稿|学位论文"),
)
MARKERS = [(reason, re.compile(pattern, re.I)) for reason, pattern in LABELS]
TITLE_LABEL = re.compile(
    r"\b(?:extended abstract|conference abstract|meeting abstract|abstract only|workshop paper|"
    r"poster presentation|short paper|demo paper|companion proceedings|paper withdrawn)\b|"
    r"^(?:\[|\()?((?:extended |meeting |conference |poster )?abstract|preprint|poster|workshop"
    r"|demo|short paper|editorial|correction|erratum|withdrawn|retraction|corrigendum|tutorial)"
    r"(?:\b\s*[:\]\)]|\s+(?:of|to|for|on)\b)|"
    r"[\[(：:–—-]\s*(?:an? |the )?(?:extended |meeting |conference |poster )?"
    r"(?:abstract|preprint|poster|demo|workshop(?: paper)?|short paper|editorial|corrigendum|withdrawn)"
    r"\s*[\])]?\s*$|^(?:勘误|撤稿|会议摘要|扩展摘要|预印本)|[（(【](?:摘要|短论文|海报|预印本)[）)】]", re.I)
REPOSITORY_DOI = re.compile(
    r"^10\.(?:48550/arxiv\.|2139/ssrn[./]|1101/|21203/rs\.|5194/egusphere|20944/preprints"
    r"|36227/techrxiv|5281/zenodo|6084/m9\.figshare|31219/osf\.io|13140/rg\.)", re.I)


def exclusion(title, *labels):
    metadata = " ".join(str(v) for v in labels if v)
    metadata = re.sub(r"[\u2010-\u2015_\u00ad]", "-", unicodedata.normalize("NFKC", metadata))
    for reason, regex in MARKERS:
        if regex.search(metadata):
            return reason
    if TITLE_LABEL.search(title) or re.search(r"\b(?:arxiv|biorxiv|medrxiv):\s*\d", title, re.I):
        return "non-regular"
    return None


def publication_date(record, today):
    # A future print issue does not preclude an already published online article.
    for field in ("published", "published-online", "published-print"):
        parts = (record.get(field) or {}).get("date-parts") or []
        if not parts or not parts[0]:
            continue
        try:
            when = date(*(parts[0] + [1, 1])[:3])
        except (ValueError, TypeError):
            continue
        if 1900 <= when.year and when <= today:
            return field, parts[0]
    return None


def classify(record, venue, doi):
    kind = record.get("type")
    event = (record.get("event") or {}).get("name") or ""
    for name, short in SERIAL_PROCEEDINGS.items():
        if kind in ("journal-article", "proceedings-article") and normalize(name) == normalize(venue):
            return "conference", short
    if kind == "journal-article":
        if event or re.search(r"\b(?:conference|symposium|congress|annual meeting)\b|会议论文集", venue, re.I):
            return None
        return "journal", short_venue(venue)
    if kind == "proceedings-article":
        if event or re.search(r"\b(?:proceedings|conference|symposium|congress|annual meeting)\b|会议|论文集", venue, re.I):
            return "conference", short_venue(venue)
    if kind == "book-chapter":
        volume = PROCEEDINGS_VOLUMES.get(doi.casefold().rsplit("_", 1)[0])
        if volume and normalize(volume[0]) == normalize(venue):
            return "conference", volume[1]
        if re.search(r"\b(?:conference|symposium|congress)\b", venue, re.I) and short_venue(venue) != venue:
            return "conference", short_venue(venue)
    return None


def full_record(record, kind):
    """Positive evidence beyond a registered DOI. A tiny page span is ambiguous."""
    pages = str(record.get("page") or "").strip()
    span = re.fullmatch(r"([A-Za-z]*)(\d+)\s*[-‐‑–—]+\s*([A-Za-z]*)(\d+)", pages)
    if span:
        if span[3] and span[1] != span[3]:
            return None
        if int(span[4]) - int(span[2]) + 1 < 3:
            return None
        return {"pages": pages}
    number = str(record.get("article-number") or "").strip()
    vor = any(link.get("content-version") == "vor" for link in record.get("link") or [])
    if kind == "journal" and not number and re.fullmatch(r"e\d{3,}", pages, re.I):
        number = pages
    if number and re.search(r"\d", number) and (kind == "journal" or vor):
        return {"article_number": number}
    if vor and not pages and kind == "journal":
        return {"version": "vor"}
    return None


def assess(title, record, today):
    """Return one verified publisher item or the specific reason for exclusion."""
    titles = strings(record.get("title"))
    originals = strings(record.get("original-title"))
    venues = strings(record.get("container-title"))
    target = normalize(title)
    if not titles or not target:
        return None, "unverified"
    clean = next((t for t in titles + originals if normalize(t) == target), None)
    if not clean:
        return None, "unverified"
    authors = record.get("author") or []
    if not any(matches_profile(a) for a in authors):
        return None, "author-mismatch"
    if (record.get("language") or "").lower().split("-")[0] == "zh" and not has_han(clean):
        clean = next((v for v in titles + originals if has_han(v)), clean)
    doi = (record.get("DOI") or "").strip()
    event = record.get("event") or {}
    labels = venues + strings(record.get("short-container-title")) + strings(record.get("subtitle"))
    labels += [event.get("name"), event.get("acronym"), record.get("subtype"), record.get("sub-type"),
               record.get("group-title"), record.get("article-type"), record.get("type"),
               record.get("issue"), record.get("article-number")]
    blocked = exclusion(clean, *labels) or exclusion(title)
    for address in (record.get("URL"), ((record.get("resource") or {}).get("primary") or {}).get("URL")):
        if address and re.search(r"^https?://(?:[\w.-]+\.)?(?:arxiv\.org|biorxiv\.org|medrxiv\.org|"
                                 r"ssrn\.com|researchsquare\.com|techrxiv\.org|osf\.io|zenodo\.org)(?:/|$)", address, re.I):
            return None, "preprint"
    if blocked:
        return None, blocked
    if REPOSITORY_DOI.search(doi) or record.get("type") == "posted-content":
        return None, "preprint"
    if not venues or not re.fullmatch(r"10\.\d{4,9}/[^\s<>\"?#]+", doi, re.I):
        return None, "unverified"
    if record.get("update-to") or record.get("is-retracted") or any(u.get("type") in ("retraction", "withdrawal")
                                     for u in record.get("updated-by") or []):
        return None, "non-regular"
    venue = next((v for v in venues if has_han(v)), venues[-1]) if has_han(clean) else venues[-1]
    classification = classify(record, venue, doi)
    if not classification:
        return None, "unverified-type"
    kind, short = classification
    published = publication_date(record, today)
    if not published:
        return None, "unpublished"
    evidence = full_record(record, kind)
    if not evidence:
        return None, "insufficient-publication-evidence"
    field, parts = published
    evidence.update(record_type=record["type"], date_field=field, date_parts=parts)
    return dict(title=clean, venue=venue, venue_short=short, year=parts[0], url="https://doi.org/" + doi,
                kind=kind, authors=", ".join(author_name(a) for a in authors),
                source="Crossref publisher metadata", evidence=evidence), None
