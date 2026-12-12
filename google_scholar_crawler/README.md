# Publication and citation refresh

The existing **Get Citation Data** workflow runs on GitHub-hosted runners. Its Monday target is 08:17 in Asia/Shanghai. Tuesday and Wednesday check the same ISO week and skip Scholar after a successful refresh. GitHub may delay scheduled jobs. One manual run on main with `metadata_only=false` fetches Scholar again. Set `metadata_only=true` to recheck publisher evidence without a Scholar request.

Both sites read the same public `google-scholar-stats/gs_data.json`. The profile citation total covers every Scholar work. Each accepted paper has its own Scholar count. Filtering the directory never changes the profile total. A provider error stops publication, leaving the last successful snapshot in place.

## Eligibility

- Start with the public Scholar profile. Exclude explicit preprint, patent, workshop, abstract-only and other non-regular entries before looking up a publisher. Revisit an entry when its Scholar metadata changes.
- Require matching normalized title and author, an eligible publication venue, a publication date and evidence of a regular paper. Reject ambiguous DOI matches. Use the publisher's title in its original language when supplied.
- Accept regular journal articles and full proceedings papers. Check both event and series names. AAAI and ICAPS use journal-style metadata. Springer book chapters need evidence of a known conference or a verified proceedings volume. The DOI-less ACML paper is documented with its PMLR link and pages in `main.py`.
- Treat one- or two-page records without stronger evidence as uncertain. The filter accepts page ranges of at least three pages. For journals, a publisher article number, electronic locator or explicit version-of-record link can support a pageless publication. Pageless proceedings require both an article number and a version of record.
- Metadata cannot always distinguish tracks. Review exclusions in `excluded_publications` by Scholar ID. Check the official proceedings before adding a volume or a DOI-less exception. Update `POLICY_VERSION` after changes to eligibility. Cached approvals expire after 90 days and are invalidated by title, venue or policy changes.
- Catalog additions are keyed by publisher URL. Existing records keep their original dates across count changes, duplicate Scholar IDs and rechecks. Only the latest five eligible updates can appear in News.

## Offline checks

From the repository root, run `python -m unittest discover -s google_scholar_crawler -p 'test_*.py'` with Python 3.12 and the provided requirements. To exercise the UI, build the site and run `node google_scholar_crawler/test_archive.cjs _site` with Playwright and Chrome. The UI tests route every request to local assets or synthetic snapshots.
