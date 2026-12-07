import asyncio
import base64
import copy
import json
import os
import unittest
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock, patch
from urllib.parse import urlencode

import cqu_daily_visit as app

PAST = datetime(2026, 1, 2, 16, 0, tzinfo=timezone.utc)


def verified(at=PAST):
    return dict(app.initial_state(), status='verified', last_attempt_at=at.isoformat(),
                last_verified_at=at.isoformat(), last_verified_date=at.astimezone(app.CST).date().isoformat(), count=34)


def route(action='updatePraise'):
    req = SimpleNamespace(url=app.ENDPOINT, method='POST', post_data=urlencode(dict(app.PARAMS, ac=action)))
    return SimpleNamespace(request=req, continue_=AsyncMock(), abort=AsyncMock())


class PolicyTests(unittest.TestCase):
    def test_initialize_creates_isolated_root_commit_and_reads_it_back(self):
        content = base64.b64encode(json.dumps(app.initial_state()).encode()).decode()
        with patch.dict(os.environ, {'GITHUB_REPOSITORY': app.REPO, 'GH_TOKEN': 'test'}):
            store = app.StateStore()
            store.api = Mock(side_effect=[None, {'sha': 'tree'}, {'sha': 'commit'}, {'ref': app.BRANCH},
                                          {'ref': app.BRANCH}, {'sha': 'blob', 'content': content}])
            self.assertEqual(store.initialize(), app.initial_state())
            calls = store.api.call_args_list
            self.assertEqual(calls[1].args[:2], ('/git/trees', 'POST'))
            self.assertEqual(calls[1].args[2]['tree'][0]['path'], 'state.json')
            self.assertEqual(calls[2].args[2]['parents'], [])
            self.assertEqual(calls[3].args[2]['ref'], 'refs/heads/' + app.BRANCH)
            self.assertEqual(store.sha, 'blob')

    def test_initialize_existing_branch_preserves_history_without_writes(self):
        history = verified()
        content = base64.b64encode(json.dumps(history).encode()).decode()
        with patch.dict(os.environ, {'GITHUB_REPOSITORY': app.REPO, 'GH_TOKEN': 'test'}):
            store = app.StateStore()
            store.api = Mock(side_effect=[{'ref': app.BRANCH}, {'ref': app.BRANCH}, {'sha': 'blob', 'content': content}])
            self.assertEqual(store.initialize(), history)
            self.assertTrue(all(len(call.args) == 1 for call in store.api.call_args_list))

    def test_same_china_day_skips_and_24_hour_boundary_allows(self):
        state = verified()
        self.assertIn('Already verified', app.skip_reason(state, PAST + timedelta(hours=1)))
        self.assertIsNone(app.skip_reason(state, PAST + timedelta(hours=24)))

    def test_new_china_day_does_not_reset_24_hour_limit(self):
        start = PAST - timedelta(minutes=1)
        self.assertIn('24-hour', app.skip_reason(verified(start), start + timedelta(minutes=2)))

    def test_uncertain_submission_gets_a_conservative_margin(self):
        state = dict(app.initial_state(), status='pending', last_attempt_at=PAST.isoformat(), count=33)
        before = copy.deepcopy(state)
        self.assertIn('uncertain', app.skip_reason(state, PAST + timedelta(hours=24, seconds=30)))
        self.assertIsNone(app.skip_reason(state, PAST + timedelta(hours=24, minutes=2)))
        self.assertEqual(state, before)

    def test_corrupt_state_and_future_timestamp_fail_closed(self):
        cases = [{}, dict(app.initial_state(), target='https://example.com'),
                 dict(app.initial_state(), status='verified'),
                 dict(app.initial_state(), last_attempt_at=(app.now() + timedelta(days=1)).isoformat())]
        for state in cases:
            with self.subTest(state=state), self.assertRaises(app.VisitError):
                app.validate_state(state)

    def test_existing_branch_missing_state_never_bootstraps(self):
        with patch.dict(os.environ, {'GITHUB_REPOSITORY': app.REPO, 'GH_TOKEN': 'test'}):
            store = app.StateStore()
            store.api = Mock(side_effect=[{'ref': app.BRANCH}, app.VisitError('HTTP 404')])
            with self.assertRaises(app.VisitError):
                store.load()
            self.assertEqual(store.api.call_count, 2)
            self.assertTrue(all(call.args[1:] == () for call in store.api.call_args_list))

    def test_missing_branch_requires_explicit_initialization(self):
        with patch.dict(os.environ, {'GITHUB_REPOSITORY': app.REPO, 'GH_TOKEN': 'test'}):
            store = app.StateStore()
            store.api = Mock(return_value=None)
            with self.assertRaisesRegex(app.VisitError, 'initialization'):
                store.load()
            store.api.assert_called_once()

    def test_state_save_conflict_is_not_retried(self):
        with patch.dict(os.environ, {'GITHUB_REPOSITORY': app.REPO, 'GH_TOKEN': 'test'}):
            store = app.StateStore()
            store.sha, store.state = 'old-sha', app.initial_state()
            store.api = Mock(side_effect=app.VisitError('HTTP 409'))
            with self.assertRaises(app.VisitError):
                store.save(dict(store.state, status='pending', last_attempt_at=PAST.isoformat(), count=33))
            store.api.assert_called_once()
            self.assertEqual(store.sha, 'old-sha')


class SubmissionTests(unittest.IsolatedAsyncioTestCase):
    async def test_save_precedes_network_and_second_post_is_aborted(self):
        events = []
        store = SimpleNamespace(save=Mock(side_effect=lambda state: events.append('save')))
        gate = app.ClickGate(store, app.initial_state())
        gate.armed = True
        first = route()
        first.continue_.side_effect = lambda: events.append('post')
        await gate.handle(first)
        second = route()
        await gate.handle(second)
        self.assertEqual(events, ['save', 'post'])
        self.assertEqual(gate.state['status'], 'pending')
        self.assertTrue(gate.sent)
        second.abort.assert_awaited_once()
        second.continue_.assert_not_awaited()

    async def test_state_write_failure_prevents_submission(self):
        store = SimpleNamespace(save=Mock(side_effect=app.VisitError('state unavailable')))
        gate = app.ClickGate(store, app.initial_state())
        gate.armed = True
        incoming = route()
        await gate.handle(incoming)
        incoming.abort.assert_awaited_once()
        incoming.continue_.assert_not_awaited()
        self.assertFalse(gate.sent)

    async def test_uncertain_network_failure_keeps_pending(self):
        gate = app.ClickGate(SimpleNamespace(save=Mock()), app.initial_state())
        gate.armed = True
        incoming = route()
        incoming.continue_.side_effect = OSError('connection lost')
        await gate.handle(incoming)
        self.assertEqual(gate.state['status'], 'pending')
        self.assertIn('uncertain', app.skip_reason(gate.state, app.now() + timedelta(hours=1)))

    async def test_dry_run_and_foreign_targets_never_submit(self):
        for dry, foreign in [(True, False), (False, True)]:
            gate = app.ClickGate(SimpleNamespace(save=Mock()), app.initial_state(), dry)
            gate.armed = True
            incoming = route()
            if foreign:
                incoming.request.post_data = incoming.request.post_data.replace('uid=16146', 'uid=99999')
            await gate.handle(incoming)
            incoming.continue_.assert_not_awaited()
            gate.store.save.assert_not_called()

    async def test_read_count_request_does_not_reserve_or_submit_like(self):
        gate = app.ClickGate(SimpleNamespace(save=Mock()), app.initial_state())
        incoming = route('getPraise')
        await gate.handle(incoming)
        incoming.continue_.assert_awaited_once()
        gate.store.save.assert_not_called()
        self.assertFalse(gate.claimed)

    async def test_server_count_requires_valid_response(self):
        self.assertEqual(await app.count_from(SimpleNamespace(status=200, json=AsyncMock(return_value={'praise': '33'}))), 33)
        for status, payload in [(403, {}), (200, {'praise': True}), (200, {'error': 'blocked'}), (200, {'praise': -1})]:
            with self.subTest(payload=payload), self.assertRaises(app.VisitError):
                await app.count_from(SimpleNamespace(status=status, json=AsyncMock(return_value=payload)))


if __name__ == '__main__':
    unittest.main()
