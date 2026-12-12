"""Offline tests for formal versions, refresh behavior and catalog provenance."""
from datetime import date
from unittest import TestCase
from unittest.mock import patch

if __package__:
    from . import main, publication_rules as rules
else:
    import main
    import publication_rules as rules


TITLE = "Flood prediction in complex networks"
TODAY = date(2026, 12, 13)


def record(**fields):
    return {
        "DOI": "10.1234/sample", "title": [TITLE], "author": [{"family": "Yao", "given": "Yao"}],
        "container-title": ["Journal of Hydrology"], "type": "journal-article",
        "page": "101-115", "published": {"date-parts": [[2026, 7, 4]]},
        **fields,
    }


def scholar(title=TITLE, citation="Journal of Hydrology", count=12):
    return {"bib": {"title": title, "citation": citation}, "num_citations": count}


class Eligibility(TestCase):
    def test_regular_publications_and_kind_are_based_on_official_venue(self):
        cases = [
            ("IEEE Robotics and Automation Letters", "journal-article", "journal", "IEEE RA-L"),
            ("Proceedings of the National Academy of Sciences", "journal-article", "journal",
             "Proceedings of the National Academy of Sciences"),
            ("Water Research X", "journal-article", "journal", "Water Research X"),
            ("International Journal of Machine Learning", "journal-article", "journal",
             "International Journal of Machine Learning"),
            ("Proceedings of the AAAI Conference on Artificial Intelligence", "journal-article",
             "conference", "AAAI"),
            ("Proceedings of the International Conference on Automated Planning and Scheduling",
             "journal-article", "conference", "ICAPS"),
            ("2025 IEEE International Conference on Robotics and Automation (ICRA)",
             "proceedings-article", "conference", "ICRA"),
            ("International Conference on Urban Resilience", "proceedings-article",
             "conference", "International Conference on Urban Resilience"),
        ]
        for venue, kind, expected, short in cases:
            with self.subTest(venue=venue):
                item, why = rules.assess(TITLE, record(**{"container-title": [venue], "type": kind}), TODAY)
                self.assertIsNone(why)
                self.assertEqual((item["kind"], item["venue_short"]), (expected, short))

    def test_reject_workshops_companions_abstracts_and_nonregular_items_with_dois(self):
        # These are intentionally plausible DOI records with authors, a date and pages.
        for venue in [
            "AAAI Conference on Artificial Intelligence Workshops",
            "Proceedings of the IEEE/CVF Conference on Computer Vision and Pattern Recognition Workshops",
            "International Conference on Machine Learning Companion Proceedings",
            "NeurIPS Workshop on Hydrology", "Proceedings of CVPRW",
            "Proceedings of the AAAI Conference on Artificial Intelligence — Student Abstracts",
            "Proceedings of the ACM Conference, Short Papers", "EGU26",
            "Annual Meeting Abstracts", "Conference on Hydrology (Poster Session)",
            "AGU Fall Meeting", "Proceedings of the ACM Conference Demo Track",
            "Proceedings of the ACM Conference on Water, Doctoral Consortium",
            "ACM Conference Tutorials", "AAAI Conference: Late-Breaking Results",
            "研讨会论文集", "会议摘要集", "墙报", "预印本", "SSRN Electronic Journal",
            "arXiv", "bioRxiv", "medRxiv", "Research Square", "TechRxiv",
        ]:
            with self.subTest(venue=venue):
                paper = record(**{"container-title": [venue], "type": "proceedings-article",
                                  "event": {"name": "International Conference on Water"}})
                self.assertIsNone(rules.assess(TITLE, paper, TODAY)[0])

    def test_reject_indirect_signals_even_if_other_fields_look_regular(self):
        for override in [
            {"event": {"name": "Workshop on urban floods"}},
            {"event": {"acronym": "ICCVW"}}, {"issue": "Suppl 1"},
            {"subtitle": ["Extended Abstract"]}, {"subtype": "meeting-abstract"},
            {"article-type": "Editorial"}, {"type": "posted-content"}, {"type": "dataset"},
            {"type": "peer-review"}, {"type": "report"}, {"type": "book-chapter"},
            {"type": "dissertation"}, {"DOI": "10.48550/arXiv.2601.12345"},
            {"DOI": "10.5194/egusphere-egu26-21913"}, {"DOI": "10.1101/2025.01.02.1234"},
            {"DOI": "10.2139/ssrn.1234"}, {"DOI": "10.5281/zenodo.1234"},
            {"DOI": "10.1234/"}, {"DOI": "doi-not-registered"},
            {"resource": {"primary": {"URL": "https://arxiv.org/abs/2201.12345"}}},
            {"is-retracted": True}, {"updated-by": [{"type": "retraction"}]},
            {"update-to": [{"type": "correction"}]}, {"author": [{"family": "Yao",
                "given": "Yao", "ORCID": "https://orcid.org/0000-0000-0000-0000"}]},
        ]:
            with self.subTest(override=override):
                self.assertIsNone(rules.assess(TITLE, record(**override), TODAY)[0])

    def test_title_notices_do_not_confuse_abstract_text_or_references(self):
        for t in ["Correction to: A study", "A study (extended abstract)", "A study [Poster]",
                  "A study — Workshop paper", "Editorial: Foreword", "撤稿：测试", "A study (Demo)"]:
            with self.subTest(title=t):
                self.assertIsNone(rules.assess(t, record(title=[t]), TODAY)[0])
        article = "Abstract reasoning and workshop scheduling"
        self.assertIsNotNone(rules.assess(article, record(
            title=[article], abstract="Presented at a workshop",
            reference=[{"unstructured": "arXiv preprint"}]), TODAY)[0])

    def test_lookalike_title_is_not_a_match(self):
        text = TITLE * 3
        self.assertIsNone(rules.assess(text + " I", record(title=[text + " II"]), TODAY)[0])

    def test_only_published_records_and_positive_publication_evidence(self):
        for fields in [
            {"page": "1-2"}, {"page": "21"}, {"page": "1–1"}, {"page": "ii–iii"},
            {"page": "8-3"}, {"page": None}, {"page": "", "abstract": "Only an abstract."},
            {"page": "", "link": [{"content-version": "am"}]},
            {"published": {"date-parts": [[2026, 12, 14]]}},
            {"published": {"date-parts": [[2027]]}}, {"published": {"date-parts": [[2026, 13]]}},
            {"published": None, "accepted": {"date-parts": [[2025]]}},
        ]:
            with self.subTest(fields=fields):
                self.assertIsNone(rules.assess(TITLE, record(**fields), TODAY)[0])
        for fields in [
            {"page": "e202503"}, {"page": "S30–S38"},
            {"page": "", "article-number": "123456"},
            {"page": "", "link": [{"content-version": "vor"}]},
            {"published": {"date-parts": [[2027]]},
             "published-online": {"date-parts": [[2026, 12, 1]]}},
        ]:
            with self.subTest(fields=fields):
                item, reason = rules.assess(TITLE, record(**fields), TODAY)
                self.assertIsNone(reason)
                self.assertEqual(item["year"], 2026)
                self.assertTrue(item["evidence"])

    def test_only_verified_proceedings_chapters(self):
        chapter = record(**{"type": "book-chapter", "container-title": [
            "Lecture Notes in Computer Science", "Neural Information Processing"]})
        self.assertIsNone(rules.assess(TITLE, chapter, TODAY)[0])
        chapter["DOI"] = "10.1007/978-3-031-30108-7_28"
        self.assertEqual(rules.assess(TITLE, chapter, TODAY)[0]["venue_short"], "ICONIP")
        chapter["event"] = {"name": "ICONIP Workshops"}
        self.assertIsNone(rules.assess(TITLE, chapter, TODAY)[0])


class PublicationSync(TestCase):
    def refresh(self, entries, prior=None, options=None):
        obj = {"publications": entries, "citedby": 1234}
        result = {"message": {"items": [record()] if options is None else options}}
        with patch.object(main, "get_json", return_value=result) as lookup, patch.object(main.time, "sleep"):
            main.enrich(obj, prior)
        main.track_catalog_additions(obj, prior or {}, "2026-12-13T00:00:00+08:00")
        self.assertEqual(len(entries), len(obj["verified_publications"]) + len(obj["excluded_publications"]))
        self.assertEqual(obj["citedby"], 1234)
        return obj, lookup.call_count

    def test_rejected_entries_never_populate_the_archive_or_news(self):
        entries = {str(n): scholar(citation=value) for n, value in enumerate([
            "arXiv preprint arXiv:1234.56789", "EGU26 , 2026", "SIGIR 2023 Workshop on eCommerce",
            "US Patent App. 18/123", "CVPR Workshops", "ICML Extended Abstract", "预印本", "仅摘要"])}
        obj, calls = self.refresh(entries)
        self.assertEqual(calls, 0)
        self.assertFalse(obj["verified_publications"])
        self.assertFalse(obj["catalog_first_seen"])

    def test_cache_migration_new_paper_and_updated_citations(self):
        previous = {"verified_publications": {"one": {"url": "https://doi.org/10.1234/sample",
                    "scholar_title": TITLE, "title": TITLE, "kind": "conference"}}}
        current, calls = self.refresh({"one": scholar()}, previous)
        self.assertEqual(calls, 1)
        item = current["verified_publications"]["one"]
        self.assertEqual(item["kind"], "journal")
        self.assertNotIn("catalog_added_at", item)
        next_week, calls = self.refresh({"one": scholar(count=55)}, current)
        self.assertEqual(calls, 0)
        self.assertEqual(next_week["verified_publications"]["one"]["citations"], 55)
        self.assertEqual(next_week["catalog_first_seen"], current["catalog_first_seen"])
        # A cached full entry can never bypass a subsequent workshop or preprint marker.
        removed, calls = self.refresh({"one": scholar(citation="ICML Workshop")}, next_week)
        self.assertEqual(calls, 0)
        self.assertFalse(removed["verified_publications"])
        self.assertEqual(removed["excluded_publications"][0]["reason"], "workshop")

    def test_later_formal_version_announced_once_and_duplicates_collapsed(self):
        old, _ = self.refresh({"x": scholar(citation="arXiv preprint")})
        items = {"x": scholar(count=2), "y": scholar(count=9)}
        first, _ = self.refresh(items, old)
        self.assertEqual(list(first["verified_publications"]), ["y"])
        self.assertEqual(first["excluded_publications"][0]["reason"], "duplicate")
        self.assertEqual(first["verified_publications"]["y"]["citations"], 9)
        self.assertIn("catalog_added_at", first["verified_publications"]["y"])
        later, _ = self.refresh({"z": scholar(count=11)}, first)
        self.assertEqual(first["catalog_first_seen"], later["catalog_first_seen"])

    def test_expired_approval_is_rechecked_without_resetting_the_added_date(self):
        first, _ = self.refresh({"x": scholar()})
        paper = first["verified_publications"]["x"]
        paper["checked_on"] = "2020-01-01"
        approved, calls = self.refresh({"x": scholar()}, first)
        self.assertEqual(calls, 1)
        self.assertEqual(approved["catalog_first_seen"], first["catalog_first_seen"])
        blocked, calls = self.refresh({"x": scholar()}, first, options=[record(subtype="meeting-abstract")])
        self.assertEqual(calls, 1)
        self.assertFalse(blocked["verified_publications"])

    def test_ambiguous_distinct_dois_are_held_back(self):
        obj, _ = self.refresh({"x": scholar()}, options=[record(), record(DOI="10.1234/other")])
        self.assertFalse(obj["verified_publications"])
        self.assertEqual(obj["excluded_publications"][0]["reason"], "ambiguous-publisher-records")
