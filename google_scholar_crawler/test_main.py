"""Offline regression checks for the citation refresh HTTP/validation boundary."""
import copy
from contextlib import ExitStack, chdir, redirect_stdout
from datetime import datetime, timezone
import io
import json
from pathlib import Path
import re
from tempfile import TemporaryDirectory
import traceback
import unittest
from unittest.mock import Mock, mock_open, patch
import urllib.error
import urllib.request


if __package__:
    from . import main
else:
    import main
SCHOLAR_ID = "hNO0NdEAAAAJ"
URL = "https://scholar.google.com/citations?user=" + SCHOLAR_ID


def profile_html(*, more=False, publication_id=None):
    pid = publication_id or SCHOLAR_ID + ":paper001"
    metrics = "".join(
        '<td class="gsc_rsb_std">' + value + "</td>"
        for value in ("1,234", "987", "12", "10", "18", "15")
    )
    return """<html><body>
      <div id="gsc_prf_in">Yao Yao</div>
      <table id="gsc_rsb_st"><tr>{metrics}</tr></table>
      <table><tbody id="gsc_a_b"><tr class="gsc_a_tr">
        <td class="gsc_a_t">
          <a class="gsc_a_at" href="/citations?view_op=view_citation&amp;citation_for_view={pid}">Flood forecasting</a>
          <div class="gs_gray">Yao Yao, A Researcher</div>
          <div class="gs_gray">Journal of Hydrology, 2026</div>
        </td>
        <td class="gsc_a_c"><a class="gsc_a_ac" href="/scholar?cites=12345">42</a></td>
        <td class="gsc_a_y"><span>2026</span></td>
      </tr></tbody></table>
      <button id="gsc_bpf_more" {disabled}>Show more</button>
    </body></html>""".format(metrics=metrics, pid=pid, disabled="" if more else "disabled")


def opener_for(html):
    def opener(request, timeout):
        response = io.BytesIO(html if isinstance(html, bytes) else html.encode("utf-8"))
        response.status = 200
        return response
    return Mock(side_effect=opener)


def profile_page(start, count, *, more=False):
    html = profile_html(more=more)
    row = re.search(r'<tr class="gsc_a_tr">.*?</tr>', html, re.S).group()
    rows = "".join(row.replace("paper001", "paper" + str(start + index).zfill(4))
                   for index in range(count))
    return html.replace(row, rows)


def page_sequence_opener(pages):
    remaining = iter(pages)

    def opener(request, timeout):
        response = io.BytesIO(next(remaining).encode("utf-8"))
        response.status = 200
        return response
    return Mock(side_effect=opener)


def requested_offsets(opener):
    return [int(urllib.parse.parse_qs(urllib.parse.urlparse(call.args[0].full_url).query)["cstart"][0])
            for call in opener.call_args_list]


class ScholarValidationTests(unittest.TestCase):
    def test_complete_profile_has_six_metrics_and_expected_publication_identity(self):
        parsed = main.parse_page(profile_html(), SCHOLAR_ID)
        self.assertEqual(parsed["name"], "Yao Yao")
        self.assertEqual(parsed["metrics"], dict(
            citedby=1234, citedby5y=987, hindex=12, hindex5y=10,
            i10index=18, i10index5y=15,
        ))
        self.assertFalse(parsed["has_more"])
        pub = parsed["publications"][SCHOLAR_ID + ":paper001"]
        self.assertEqual(pub["author_pub_id"], SCHOLAR_ID + ":paper001")
        self.assertEqual(pub["bib"]["title"], "Flood forecasting")
        self.assertEqual(pub["num_citations"], 42)
        self.assertEqual(pub["cites_id"], ["12345"])

    def test_successful_fetch_preserves_input_snapshot(self):
        previous = {"updated": "2026-10-29T00:00:00Z", "citedby": 1200,
                    "publications": {SCHOLAR_ID + ":paper001": {"num_citations": 40}}}
        before = copy.deepcopy(previous)
        result = main.fetch_scholar(SCHOLAR_ID, previous,
                                    opener=opener_for(profile_html()), sleeper=Mock())
        self.assertEqual(result["scholar_id"], SCHOLAR_ID)
        self.assertEqual(result["citedby"], 1234)
        self.assertEqual(previous, before)
        self.assertNotEqual(result["updated"], previous["updated"])

    def test_http_200_challenge_is_rejected(self):
        challenge = '<html><form action="/sorry/index"><div id="recaptcha"></div></form></html>'
        with self.assertRaisesRegex(main.ScholarFetchError, "access challenge"):
            main.fetch_scholar(SCHOLAR_ID, opener=opener_for(challenge), sleeper=Mock())

    def test_http_403_is_not_retried_or_allowed_to_mutate_previous_snapshot(self):
        previous = {"updated": "2026-10-29T00:00:00Z", "citedby": 546,
                    "publications": {SCHOLAR_ID + ":paper001": {"bib": {"title": "Old title"}}}}
        before = copy.deepcopy(previous)
        opener = Mock(side_effect=urllib.error.HTTPError(URL, 403, "Forbidden", {}, None))
        sleeper = Mock()
        with self.assertRaisesRegex(main.ScholarFetchError, "HTTP 403"):
            main.fetch_scholar(SCHOLAR_ID, previous, opener=opener, sleeper=sleeper)
        opener.assert_called_once()
        sleeper.assert_not_called()
        self.assertEqual(previous, before)

    def test_foreign_publication_id_is_rejected(self):
        with self.assertRaisesRegex(main.ScholarFetchError, "foreign"):
            main.parse_page(profile_html(publication_id="someoneElse:paper001"), SCHOLAR_ID)

    def test_truncated_page_cannot_be_published_as_complete(self):
        with self.assertRaisesRegex(main.ScholarFetchError, "Truncated Scholar page"):
            main.fetch_scholar(SCHOLAR_ID, opener=opener_for(profile_html(more=True)), sleeper=Mock())

    def test_html_bytes_allow_windows_1252_titles(self):
        html = profile_html().replace("<html>", '<html><head><meta charset="windows-1252"></head>')
        html = html.replace("Flood forecasting", "Flood–risk forecasting")
        body = html.encode("windows-1252")
        received = main._profile_html(URL, opener_for(body), Mock())
        self.assertIsInstance(received, bytes)
        parsed = main.parse_page(received, SCHOLAR_ID)
        self.assertEqual(parsed["publications"][SCHOLAR_ID + ":paper001"]["bib"]["title"],
                         "Flood–risk forecasting")


class ScholarPaginationTests(unittest.TestCase):
    def test_complete_profiles_across_page_boundaries(self):
        for total in (100, 101, 200, 201, 300, 1000):
            with self.subTest(total=total):
                offsets = list(range(0, total, 100))
                pages = [profile_page(start, min(100, total - start), more=start + 100 < total)
                         for start in offsets]
                opener = page_sequence_opener(pages)
                result = main.fetch_scholar(SCHOLAR_ID, opener=opener, sleeper=Mock())
                self.assertEqual(len(result["publications"]), total)
                self.assertEqual(result["scholar_id"], SCHOLAR_ID)
                self.assertEqual(requested_offsets(opener), offsets)
                self.assertIn(SCHOLAR_ID + ":paper" + str(total - 1).zfill(4),
                              result["publications"])

    def test_unfinished_last_allowed_page_never_publishes_a_partial_archive(self):
        pages = [profile_page(start, 100, more=True) for start in range(0, 1000, 100)]
        opener = page_sequence_opener(pages)
        with self.assertRaisesRegex(main.ScholarFetchError, "page limit"):
            main.fetch_scholar(SCHOLAR_ID, opener=opener, sleeper=Mock())
        self.assertEqual(requested_offsets(opener), list(range(0, 1000, 100)))

    def test_exact_page_totals_allow_an_explicit_empty_terminal_page(self):
        for total in (100, 200):
            with self.subTest(total=total):
                pages = [profile_page(start, 100, more=True) for start in range(0, total, 100)]
                pages.append(profile_page(total, 0))
                opener = page_sequence_opener(pages)
                result = main.fetch_scholar(SCHOLAR_ID, opener=opener, sleeper=Mock())
                self.assertEqual(len(result["publications"]), total)
                self.assertEqual(requested_offsets(opener), list(range(0, total + 1, 100)))

    def test_first_page_must_not_be_empty(self):
        opener = page_sequence_opener([profile_page(0, 0)])
        with self.assertRaises(main.ScholarFetchError):
            main.fetch_scholar(SCHOLAR_ID, opener=opener, sleeper=Mock())
        self.assertEqual(requested_offsets(opener), [0])

    def test_empty_later_page_with_more_enabled_is_rejected(self):
        opener = page_sequence_opener([profile_page(0, 100, more=True),
                                       profile_page(100, 0, more=True)])
        with self.assertRaises(main.ScholarFetchError):
            main.fetch_scholar(SCHOLAR_ID, opener=opener, sleeper=Mock())
        self.assertEqual(requested_offsets(opener), [0, 100])

    def test_empty_terminal_page_cannot_hide_a_missing_previous_tail(self):
        previous = {"updated": "2026-10-29T00:00:00Z", "citedby": 546,
                    "publications": {
                        SCHOLAR_ID + ":paper" + str(index).zfill(4): {
                            "bib": {"title": "Previous publication"}, "num_citations": 1,
                        } for index in range(201)
                    }}
        before = copy.deepcopy(previous)
        opener = page_sequence_opener([profile_page(0, 100, more=True),
                                       profile_page(100, 100, more=True),
                                       profile_page(200, 0)])
        with self.assertRaises(main.ScholarFetchError):
            main.fetch_scholar(SCHOLAR_ID, previous, opener=opener, sleeper=Mock())
        self.assertEqual(requested_offsets(opener), [0, 100, 200])
        self.assertEqual(previous, before)

    def test_repeated_second_page_ids_are_rejected(self):
        opener = page_sequence_opener([profile_page(0, 100, more=True), profile_page(0, 100)])
        with self.assertRaisesRegex(main.ScholarFetchError, "Repeated Scholar pagination"):
            main.fetch_scholar(SCHOLAR_ID, opener=opener, sleeper=Mock())
        self.assertEqual(requested_offsets(opener), [0, 100])


class SerpApiTransportTests(unittest.TestCase):
    secret = "offline-test-secret-never-log"

    def test_scholar_request_maps_author_and_page_offset_to_fixed_api_endpoint(self):
        for start in (0, 100):
            with self.subTest(start=start):
                response = opener_for(profile_html())(None, 20)
                request = urllib.request.Request(URL + "&cstart=" + str(start))
                with patch.dict(main.os.environ, {"SERPAPI_KEY": self.secret}), \
                     patch.object(main.urllib.request, "urlopen", return_value=response) as opener:
                    with main._serpapi_open(request, timeout=17) as opened:
                        self.assertIn(b"Flood forecasting", opened.read())
                self.assertTrue(response.closed)
                args, kwargs = opener.call_args
                target = urllib.parse.urlparse(args[0].full_url)
                self.assertEqual((target.scheme, target.netloc, target.path),
                                 ("https", "serpapi.com", "/search"))
                self.assertEqual(urllib.parse.parse_qs(target.query), {
                    "engine": ["google_scholar_author"], "author_id": [SCHOLAR_ID],
                    "hl": ["en"], "num": ["100"], "start": [str(start)],
                    "output": ["html"], "api_key": [self.secret],
                })
                self.assertEqual(kwargs["timeout"], 60)

    def test_invalid_key_http_error_never_exposes_authenticated_url(self):
        sensitive_url = "https://serpapi.com/search?api_key=" + self.secret
        error_body = io.BytesIO(b'{"error":"invalid key"}')
        original = urllib.error.HTTPError(sensitive_url, 401, sensitive_url, {}, error_body)
        with patch.dict(main.os.environ, {"SERPAPI_KEY": self.secret}), \
             patch.object(main.urllib.request, "urlopen", side_effect=original):
            with self.assertRaises(main.ScholarFetchError) as caught:
                main._profile_html(URL, main._serpapi_open, Mock())
        output = "".join(traceback.format_exception(caught.exception))
        self.assertNotIn(self.secret, output)
        self.assertNotIn("api_key=", output)
        self.assertIn("HTTP 401", output)
        self.assertTrue(error_body.closed)

    def test_network_error_is_sanitized_before_retry_failure(self):
        original = urllib.error.URLError("failed: https://serpapi.com/search?api_key=" + self.secret)
        sleeper = Mock()
        with patch.dict(main.os.environ, {"SERPAPI_KEY": self.secret}), \
             patch.object(main.urllib.request, "urlopen", side_effect=original) as opener:
            with self.assertRaises(main.ScholarFetchError) as caught:
                main._profile_html(URL, main._serpapi_open, sleeper)
        output = "".join(traceback.format_exception(caught.exception))
        self.assertNotIn(self.secret, output)
        self.assertNotIn("api_key=", output)
        self.assertEqual(opener.call_count, 3)
        self.assertEqual(sleeper.call_count, 2)

    def test_json_error_with_http_200_cannot_pass_profile_validation(self):
        response = opener_for('{"error":"provider did not retrieve a profile"}')(None, 20)
        with patch.dict(main.os.environ, {"SERPAPI_KEY": self.secret}), \
             patch.object(main.urllib.request, "urlopen", return_value=response):
            with self.assertRaisesRegex(main.ScholarFetchError, "Incomplete Scholar profile"):
                main.fetch_scholar(SCHOLAR_ID, opener=main._serpapi_open, sleeper=Mock())


class MainRoutingTests(unittest.TestCase):
    def run_refresh(self, *, key=None, metadata_only=False):
        previous = {
            "scholar_id": SCHOLAR_ID, "citedby": 546,
            "updated": "2026-10-29T00:00:00Z", "catalog_schema": 1,
            "publications": {SCHOLAR_ID + ":paper001": {
                "bib": {"title": "Flood forecasting"}, "num_citations": 42,
            }},
            "verified_publications": {SCHOLAR_ID + ":paper001": {"title": "Flood forecasting"}},
            "citation_provenance": {"upstream": "Google Scholar", "transport": "previous"},
        }
        env = {"GITHUB_REPOSITORY": "owner/site", "GOOGLE_SCHOLAR_ID": SCHOLAR_ID,
               "GITHUB_EVENT_NAME": "workflow_dispatch", "GITHUB_EVENT_PATH": "offline-event.json"}
        if key is not None:
            env["SERPAPI_KEY"] = key
        event = json.dumps({"inputs": {"metadata_only": str(metadata_only).lower()}})
        with ExitStack() as stack:
            stack.enter_context(patch.dict(main.os.environ, env, clear=True))
            stack.enter_context(patch("builtins.open", mock_open(read_data=event)))
            stack.enter_context(patch.object(main, "get_json", return_value=previous))
            fetch = stack.enter_context(patch.object(main, "fetch_scholar", return_value=copy.deepcopy(previous)))
            stack.enter_context(patch.object(main, "enrich"))
            stack.enter_context(patch("shutil.rmtree"))
            stack.enter_context(patch("os.makedirs"))
            stack.enter_context(patch("signal.signal"))
            stack.enter_context(patch("signal.alarm"))
            writes = stack.enter_context(patch("pathlib.Path.write_text"))
            stack.enter_context(patch("pathlib.Path.replace"))
            main.main()
        snapshot = json.loads(writes.call_args_list[0].args[0])
        return previous, fetch, snapshot

    def test_no_key_preserves_direct_transport(self):
        previous, fetch, snapshot = self.run_refresh()
        self.assertIs(fetch.call_args.kwargs["opener"], urllib.request.urlopen)
        self.assertEqual(snapshot["citation_provenance"]["transport"], "direct")
        self.assertEqual(snapshot["citation_provenance"]["upstream"], "Google Scholar")
        self.assertEqual(previous["updated"], "2026-10-29T00:00:00Z")

    def test_key_selects_serpapi_without_publishing_credentials(self):
        previous, fetch, snapshot = self.run_refresh(key="test-private-key")
        self.assertIs(fetch.call_args.kwargs["opener"], main._serpapi_open)
        self.assertEqual(snapshot["citation_provenance"]["transport"], "SerpApi")
        self.assertEqual(snapshot["citation_provenance"]["retrieved_at"], snapshot["updated"])
        self.assertNotIn("test-private-key", json.dumps(snapshot))
        self.assertEqual(previous["citation_provenance"]["transport"], "previous")

    def test_metadata_only_never_refetches_or_claims_new_scholar_update(self):
        previous, fetch, snapshot = self.run_refresh(key="test-private-key", metadata_only=True)
        fetch.assert_not_called()
        self.assertEqual(snapshot["updated"], previous["updated"])
        self.assertEqual(snapshot["citation_provenance"], previous["citation_provenance"])
        self.assertIn("catalog_updated", snapshot)


class OriginalLanguageTests(unittest.TestCase):
    def setUp(self):
        self.title = "城市洪涝风险评估与排水管网更新"
        self.record = {
            "title": ["Urban drainage renewal", self.title],
            "container-title": ["水利学报", "Journal of Hydraulic Engineering"],
            "type": "journal-article", "DOI": "10.1234/example", "page": "102-117",
            "published": {"date-parts": [[2025, 1, 1]]},
            "author": [{"family": "姚", "given": "瑶"}, {"name": "李明"}],
        }

    def test_original_language_and_name_order_survive_bilingual_metadata(self):
        item = main.candidate(self.title, self.record)
        self.assertEqual(item["title"], self.title)
        self.assertEqual(item["venue"], "水利学报")
        self.assertEqual(item["venue_short"], "水利学报")
        self.assertEqual(item["authors"], "姚瑶, 李明")

    def test_chinese_original_with_english_scholar_alias(self):
        self.record.update({"language": "zh-CN", "title": ["Urban drainage renewal"],
                            "original-title": [self.title]})
        for scholar_title in (self.title, "Urban drainage renewal"):
            item = main.candidate(scholar_title, self.record)
            self.assertEqual((item["title"], item["venue"]), (self.title, "水利学报"))
        self.record["container-title"] = ["中文预印本", "Sample archive"]
        self.assertIsNone(main.candidate(self.title, self.record))

    def test_reject_unrelated_and_empty_normalized_titles(self):
        self.record["title"] = [self.title]
        self.assertIsNone(main.candidate("城市洪涝风险评估与供应链韧性", self.record))
        self.record["title"] = ["AI 与城市应急管理"]
        self.assertIsNone(main.candidate("AI 与城市治理", self.record))
        self.record["title"] = ["..."]
        self.assertIsNone(main.candidate("---", self.record))

    def test_profile_identity_still_required_and_english_metadata_unchanged(self):
        self.record["author"] = [{"family": "姚", "given": "遥"}]
        self.assertIsNone(main.candidate(self.title, self.record))
        self.record["author"] = [{"given": "Yao", "family": "Yao"}]
        item = main.candidate("Urban drainage renewal", self.record)
        self.assertEqual(item["title"], "Urban drainage renewal")
        self.assertEqual(item["authors"], "Yao Yao")
        self.assertEqual(item["venue"], "Journal of Hydraulic Engineering")
        self.assertEqual(main.short_venue("Journal of Hydrology"), "Journal of Hydrology")

    def test_incorrect_historical_chinese_match_is_rechecked(self):
        prior = {"verified_publications": {"s:new": {"scholar_title": self.title,
                  "title": "另一篇论文", "url": "https://example.org/wrong"}}}
        current = {"publications": {"s:new": {"bib": {"title": self.title}}}}
        with patch.object(main, "get_json", return_value={"message": {"items": [self.record]}}), \
             patch.object(main.time, "sleep"):
            main.enrich(current, prior)
        self.assertEqual(current["verified_publications"]["s:new"]["title"], self.title)


class CatalogNewsTests(unittest.TestCase):
    def test_migration_does_not_announce_the_existing_catalog_as_new(self):
        article = {"url": "https://doi.org/10.1234/Article", "year": 2022}
        old = {"verified_publications": {"original": article}}
        current = {"verified_publications": {"merged-id": {
            "url": "https://doi.org/10.1234/article/", "year": 2022}}}
        main.track_catalog_additions(current, old, "2026-12-10T00:00:00+00:00")
        self.assertNotIn("catalog_added_at", current["verified_publications"]["merged-id"])
        self.assertNotIn("catalog_first_seen", old)

    def test_newly_verified_paper_keeps_its_year_and_first_seen_date(self):
        article = {"url": "https://doi.org/10.1234/backfill", "year": 2023}
        first = {"verified_publications": {"id": dict(article)}}
        stamp = "2026-12-11T19:01:00+00:00"
        main.track_catalog_additions(first, {"verified_publications": {}}, stamp)
        self.assertEqual(first["verified_publications"]["id"]["catalog_added_at"], stamp)
        self.assertEqual(first["verified_publications"]["id"]["year"], 2023)
        # A missing week, a merged Scholar ID, or a changed count must not re-announce the paper.
        missing = {"verified_publications": {}}
        main.track_catalog_additions(missing, first, "2026-12-17T00:00:00+00:00")
        later = {"verified_publications": {"merged": dict(article, citations=2)}}
        main.track_catalog_additions(later, missing, "2027-01-01T00:00:00+00:00")
        self.assertEqual(later["verified_publications"]["merged"]["catalog_added_at"], stamp)

    def test_new_scholar_paper_is_verified_before_joining_news(self):
        previous = {"verified_publications": {}}
        title = "Urban flood forecasting from sparse observations"
        pub = {"bib": {"title": title}, "num_citations": 7}
        current = {"publications": {"scholar:new": pub, "scholar:unverified": {
            "bib": {"title": "Unrelated preprint"}, "num_citations": 1}}}
        record = {"DOI": "10.1234/forecast", "title": [title], "article-number": "125481",
                  "container-title": ["Journal of Hydrology"], "type": "journal-article",
                  "published": {"date-parts": [[2025, 12, 6]]},
                  "author": [{"given": "Yao", "family": "Yao"}]}
        with patch.object(main, "get_json", return_value={"message": {"items": [record]}}), \
             patch.object(main.time, "sleep"):
            main.enrich(current, previous)
        main.track_catalog_additions(current, previous, "2026-12-12T08:00:00+00:00")
        self.assertEqual(list(current["verified_publications"]), ["scholar:new"])
        verified = current["verified_publications"]["scholar:new"]
        self.assertEqual(verified["url"], "https://doi.org/10.1234/forecast")
        self.assertEqual(verified["year"], 2025)
        self.assertEqual(verified["citations"], 7)
        self.assertIn("catalog_added_at", verified)


class ArchiveGrowthTests(unittest.TestCase):
    """Exercise real parsing, enrichment and file output with no network or API key."""

    @staticmethod
    def year_for(number):
        return 2026 if number < 28 else 2027 if number < 128 else 2028

    def refresh(self, previous, total, stamp, *, fail_metadata=False):
        # The baseline contains 17 formal papers and 11 unverified records.
        # All subsequent additions are formal papers, 100 per year.
        pages = []
        for start in range(0, total, 100):
            end = min(start + 100, total)
            page = profile_page(start, end - start, more=end < total)
            numbers = iter(range(start, end))

            def fill_row(match):
                n = next(numbers)
                return (match.group().replace("Flood forecasting", f"Archive test {n}")
                        .replace("2026", str(self.year_for(n))))

            page = re.sub(r'<tr class="gsc_a_tr">.*?</tr>', fill_row, page, flags=re.S)
            pages.append(page.replace("1,234", str(1000 + total)))
        opener = page_sequence_opener(pages)

        def metadata(url):
            if url.endswith("/gs_data.json"):
                return copy.deepcopy(previous)
            if fail_metadata:
                raise TimeoutError("Offline metadata outage")
            title = urllib.parse.parse_qs(urllib.parse.urlparse(url).query)["query.title"][0]
            n = int(title.split()[-1])
            record = {"title": [title], "DOI": f"10.1234/test-{n}", "page": "100-108",
                      "published": {"date-parts": [[self.year_for(n), 1, 1]]},
                      "author": [{"family": "Yao", "given": "Yao"}],
                      "type": "journal-article" if n % 2 else "proceedings-article",
                      "container-title": ["Journal of Hydrology" if n % 2 else "AAAI Conference"]}
            return {"message": {"items": [] if 17 <= n < 28 else [record]}}

        env = {"GITHUB_REPOSITORY": "test/site", "GOOGLE_SCHOLAR_ID": SCHOLAR_ID,
               "GITHUB_EVENT_NAME": "schedule", "SERPAPI_KEY": "offline-only"}
        with TemporaryDirectory() as tmp, chdir(tmp), redirect_stdout(io.StringIO()), \
             patch.dict(main.os.environ, env, clear=True), \
             patch.object(main, "_serpapi_open", opener), \
             patch.object(main, "get_json", side_effect=metadata) as lookup, \
             patch.object(main.time, "sleep"), patch("signal.signal"), patch("signal.alarm"), \
             patch.object(main, "datetime", wraps=datetime) as clock:
            clock.now.return_value = datetime.fromisoformat(stamp)
            if fail_metadata:
                with self.assertRaisesRegex(RuntimeError, "Metadata unavailable"):
                    main.main()
                self.assertFalse(Path("results/gs_data.json").exists())
                return
            main.main()
            snapshot = json.loads(Path("results/gs_data.json").read_text())
            badge = json.loads(Path("results/gs_data_shieldsio.json").read_text())
        self.assertEqual(requested_offsets(opener), list(range(0, total, 100)))
        self.assertEqual(len(snapshot["publications"]), total)
        self.assertEqual(snapshot["citedby"], 1000 + total)
        self.assertEqual(badge["message"], str(1000 + total))
        # Only still-current approvals are cached. The next year requires a new check.
        reusable = sum(0 <= (datetime.fromisoformat(stamp).date() -
                             datetime.fromisoformat(p["checked_on"]).date()).days < 90
                       for p in previous.get("verified_publications", {}).values())
        self.assertEqual(lookup.call_count, 1 + total - reusable)
        self.assertNotIn("offline-only", json.dumps(snapshot))
        return snapshot

    def test_rollover_additions_rechecks_and_failed_week(self):
        seed = {"scholar_id": SCHOLAR_ID, "citedby": 42, "publications": {
            SCHOLAR_ID + ":paper0000": {"bib": {"title": "Archive test 0"}, "num_citations": 42}
        }}
        baseline = self.refresh(seed, 28, "2026-12-28T00:17:00+00:00")
        self.assertEqual(len(baseline["verified_publications"]), 17)
        # Migrate historical papers with unknown first-seen times.
        baseline.pop("catalog_first_seen")
        for paper in baseline["verified_publications"].values():
            paper.pop("catalog_added_at")
        first = "2027-01-04T00:17:00+00:00"
        for added in (20, 21, 50, 100):
            with self.subTest(new_papers=added):
                snapshot = self.refresh(baseline, 28 + added, first)
                papers = list(snapshot["verified_publications"].values())
                self.assertEqual(len(papers), 17 + added)
                self.assertEqual(len({p["url"] for p in papers}), len(papers))
                self.assertEqual(sum(p["year"] == 2027 for p in papers), added)
                self.assertTrue(all(p.get("catalog_added_at") ==
                                    (first if p["year"] == 2027 else None) for p in papers))
        again = self.refresh(snapshot, 128, "2027-01-11T00:17:00+00:00")
        self.assertEqual(again["catalog_first_seen"], snapshot["catalog_first_seen"])
        self.refresh(again, 129, "2028-01-03T00:17:00+00:00", fail_metadata=True)
        later = self.refresh(again, 228, "2028-01-04T00:17:00+00:00")
        papers = list(later["verified_publications"].values())
        self.assertEqual(len(papers), 217)
        self.assertEqual(sum(p["year"] == 2028 for p in papers), 100)
        self.assertEqual(sum(p.get("catalog_added_at") == first for p in papers), 100)


class CurrentWeekTests(unittest.TestCase):
    def test_china_monday_boundary_starts_new_week_at_sunday_1600_utc(self):
        now = datetime(2026, 11, 1, 16, 0, tzinfo=timezone.utc)
        self.assertFalse(main.current_week("2026-11-01T15:59:59Z", now))
        self.assertTrue(main.current_week("2026-11-01T16:00:00Z", now))

    def test_current_week_snapshot_skips_but_future_timestamp_does_not(self):
        now = datetime(2026, 11, 3, 0, 17, tzinfo=timezone.utc)
        self.assertTrue(main.current_week("2026-11-02T00:17:00Z", now))
        self.assertFalse(main.current_week("2026-11-03T00:18:00Z", now))
        self.assertFalse(main.current_week("not-a-timestamp", now))


if __name__ == "__main__":
    unittest.main()
