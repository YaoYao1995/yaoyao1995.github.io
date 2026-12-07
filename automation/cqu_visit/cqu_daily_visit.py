"""One normal CQU homepage click, with durable at-most-once attempt protection."""
import argparse
import asyncio
import base64
import copy
import json
import os
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib import error, parse, request

TARGET = 'https://faculty.cqu.edu.cn/yaoyao/zh_CN/index.htm'
ENDPOINT = 'https://faculty.cqu.edu.cn/system/resource/tsites/praise.jsp'
REPO = 'YaoYao1995/yaoyao1995.github.io'
BRANCH = 'cqu-faculty-visit-state'
CST = timezone(timedelta(hours=8))
PARAMS = {'uid': '16146', 'homepageid': '28697', 'apptype': 'index', 'contentid': '0', 'pdtype': '0'}


class VisitError(RuntimeError):
    pass


def now():
    return datetime.now(timezone.utc)


def stamp(value):
    result = datetime.fromisoformat(value.replace('Z', '+00:00'))
    if result.tzinfo is None:
        raise ValueError('Timezone required')
    return result


def initial_state():
    return dict(schema=1, target=TARGET, status='idle', last_attempt_at=None,
                last_verified_at=None, last_verified_date=None, count=None)


def validate_state(state):
    try:
        if set(state) != set(initial_state()) or state['schema'] != 1 or state['target'] != TARGET:
            raise ValueError()
        if state['status'] not in ('idle', 'pending', 'verified'):
            raise ValueError()
        for name in ('last_attempt_at', 'last_verified_at'):
            if state[name] is not None and stamp(state[name]) > now() + timedelta(minutes=1):
                raise ValueError()
        if state['status'] != 'idle' and not state['last_attempt_at']:
            raise ValueError()
        if state['status'] == 'idle' and any(state[k] is not None for k in ('last_attempt_at', 'last_verified_at', 'last_verified_date', 'count')):
            raise ValueError()
        if state['last_verified_at']:
            if stamp(state['last_verified_at']).astimezone(CST).date().isoformat() != state['last_verified_date']:
                raise ValueError()
        elif state['last_verified_date'] is not None or state['status'] == 'verified':
            raise ValueError()
        if state['count'] is not None and (type(state['count']) is not int or state['count'] < 0):
            raise ValueError()
    except (ValueError, TypeError, KeyError, AttributeError):
        raise VisitError('Stored state is invalid; refusing to reset click history') from None
    return state


def skip_reason(state, current):
    validate_state(state)
    if state['last_verified_date'] == current.astimezone(CST).date().isoformat():
        return 'Already verified today; no browser visit or click needed.'
    if state['last_attempt_at']:
        # Pending is reserved before network submission. Two minutes cover that
        # bounded submission window when its outcome could not be determined.
        margin = timedelta(minutes=2) if state['status'] == 'pending' else timedelta()
        until = stamp(state['last_attempt_at']) + timedelta(hours=24) + margin
        if current < until:
            label = 'Previous attempt outcome is uncertain' if state['status'] == 'pending' else '24-hour site cooldown'
            return label + '; skip until ' + until.astimezone(CST).isoformat()
    return None


class NoRedirect(request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


class StateStore:
    def __init__(self):
        if os.environ.get('GITHUB_REPOSITORY') != REPO or not os.environ.get('GH_TOKEN'):
            raise VisitError('Expected repository and GH_TOKEN are required')
        self.sha = None
        self.state = None

    def api(self, path, method='GET', data=None, missing=False):
        payload = None if data is None else json.dumps(data).encode()
        req = request.Request('https://api.github.com/repos/' + REPO + path, payload, method=method,
                              headers={'Authorization': 'Bearer ' + os.environ['GH_TOKEN'],
                                       'Accept': 'application/vnd.github+json', 'Content-Type': 'application/json',
                                       'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'CQU-daily-visit'})
        try:
            with request.build_opener(NoRedirect).open(req, timeout=20) as response:
                return json.load(response)
        except error.HTTPError as exc:
            code = exc.code
            exc.close()
            if code == 404 and missing:
                return None
            raise VisitError('GitHub state request failed (HTTP ' + str(code) + '); no mutation retry') from None
        except (error.URLError, OSError, ValueError):
            raise VisitError('GitHub state request failed; no mutation retry') from None

    def initialize(self):
        ref = self.api('/git/ref/heads/' + BRANCH, missing=True)
        if ref is None:
            content = json.dumps(initial_state(), indent=2) + '\n'
            tree = self.api('/git/trees', 'POST', {'tree': [{'path': 'state.json', 'mode': '100644', 'type': 'blob', 'content': content}]})
            commit = self.api('/git/commits', 'POST', {'message': 'Initialize CQU visit state [skip ci]', 'tree': tree['sha'], 'parents': []})
            self.api('/git/refs', 'POST', {'ref': 'refs/heads/' + BRANCH, 'sha': commit['sha']})
        return self.load()

    def load(self):
        if self.api('/git/ref/heads/' + BRANCH, missing=True) is None:
            raise VisitError('State branch is missing; explicit one-time initialization is required. No click attempted.')
        item = self.api('/contents/state.json?ref=' + BRANCH)
        try:
            self.state = validate_state(json.loads(base64.b64decode(item['content'])))
            self.sha = item['sha']
        except (ValueError, KeyError, TypeError):
            raise VisitError('Cannot read durable state; refusing to reset click history') from None
        return self.state

    def save(self, state):
        validate_state(state)
        body = base64.b64encode((json.dumps(state, indent=2) + '\n').encode()).decode()
        result = self.api('/contents/state.json', 'PUT', {'message': 'Record CQU visit ' + state['status'] + ' [skip ci]',
                          'content': body, 'branch': BRANCH, 'sha': self.sha})
        self.sha = result['content']['sha']
        self.state = copy.deepcopy(state)


def parameters(req):
    return {k: values[0] for k, values in parse.parse_qs(req.post_data or '').items() if len(values) == 1}


def matches(req, action):
    values = parameters(req)
    return req.url == ENDPOINT and req.method == 'POST' and values.get('ac') == action and all(values.get(k) == v for k, v in PARAMS.items())


class ClickGate:
    def __init__(self, store, state, dry_run=False):
        self.store, self.state, self.dry_run = store, state, dry_run
        self.armed = self.claimed = self.sent = False
        self.failure = None

    async def handle(self, route):
        req = route.request
        if matches(req, 'getPraise'):
            await route.continue_()
            return
        if not matches(req, 'updatePraise') or self.dry_run or not self.armed or self.claimed:
            await route.abort()
            return
        self.claimed = True
        pending = dict(self.state, status='pending', last_attempt_at=now().isoformat())
        try:
            await asyncio.to_thread(self.store.save, pending)
            self.state = pending
            if now() - stamp(pending['last_attempt_at']) >= timedelta(minutes=2):
                raise VisitError('Submission window expired; retaining the pending cooldown')
            self.sent = True
            await route.continue_()
        except Exception:
            self.failure = 'Could not safely reserve or submit the click; no further click attempted.'
            await route.abort()


async def count_from(response):
    if response.status != 200:
        raise VisitError('The site count request failed')
    data = await response.json()
    value = data.get('praise') if isinstance(data, dict) else None
    if isinstance(value, str) and value.isdecimal():
        value = int(value)
    if type(value) is not int or value < 0:
        raise VisitError('The site did not return a valid server count')
    return value


def summary(message):
    print(message, flush=True)
    if os.environ.get('GITHUB_STEP_SUMMARY'):
        with Path(os.environ['GITHUB_STEP_SUMMARY']).open('a') as stream:
            stream.write('CQU faculty homepage: ' + message + '\n')


async def visit(dry_run=False):
    store = None if dry_run else StateStore()
    state = initial_state() if dry_run else await asyncio.to_thread(store.load)
    reason = skip_reason(state, now())
    if reason and not dry_run:
        summary(reason)
        return
    from playwright.async_api import async_playwright
    gate = ClickGate(store, state, dry_run)
    async with async_playwright() as pw:
        browser = await pw.chromium.launch()
        context = await browser.new_context(locale='zh-CN', timezone_id='Asia/Shanghai', service_workers='block')
        await context.route('**/system/resource/tsites/praise.jsp*', gate.handle)
        # No visitor context is opened until the persisted 24-hour cooldown has
        # expired. The normal UI writes its own cookie when clicked.
        page = await context.new_page()
        page.set_default_timeout(30000)
        try:
            async with page.expect_response(lambda r: matches(r.request, 'getPraise'), timeout=60000) as observed:
                await page.goto(TARGET, wait_until='domcontentloaded', timeout=60000)
            before = await count_from(await observed.value)
            await page.locator('#_parise_imgobj_u6').wait_for(state='visible')
            if dry_run:
                summary('Read-only cloud visit succeeded; server count=' + str(before) + '. No click or state write.')
                return
            if any(c['name'] == 'tsites_praise_16146' and c['value'] == '1' for c in await context.cookies(TARGET)):
                raise VisitError('Site reports an active visitor cooldown; no click attempted')
            gate.state = dict(state, count=before)
            gate.armed = True
            async with page.expect_response(lambda r: matches(r.request, 'updatePraise'), timeout=60000) as submitted:
                await page.locator('#_parise_imgobj_u6').click()
            response = await submitted.value
            if not 200 <= response.status < 300:
                raise VisitError('Click response was unsuccessful; pending cooldown retained')
            acknowledgement = await response.json()
            if acknowledgement is None or acknowledgement is False or (isinstance(acknowledgement, dict) and
                    (acknowledgement.get('error') or acknowledgement.get('success') is False)):
                raise VisitError('Click was not acknowledged; pending cooldown retained')
            async with page.expect_response(lambda r: matches(r.request, 'getPraise'), timeout=60000) as checked:
                await page.reload(wait_until='domcontentloaded', timeout=60000)
            after = await count_from(await checked.value)
            if after <= before or not gate.sent:
                raise VisitError('No independently observed count increase; pending cooldown retained')
            verified = now().isoformat()
            state = dict(gate.state, status='verified', last_attempt_at=verified, last_verified_at=verified,
                         last_verified_date=stamp(verified).astimezone(CST).date().isoformat(), count=after)
            await asyncio.to_thread(store.save, state)
            summary('One normal UI click acknowledged; server count ' + str(before) + ' → ' + str(after) +
                    '. Verified after reload. Today and the next 24 hours are protected from another attempt.')
        except Exception as exc:
            detail = str(exc) if isinstance(exc, VisitError) else type(exc).__name__
            if gate.claimed:
                detail += ' A reserved/submitted attempt may have succeeded; later runs must honor the stored cooldown.'
            else:
                detail += ' No like request was submitted; a later scheduled slot can retry.'
            raise VisitError(gate.failure or detail) from None
        finally:
            await context.close()
            await browser.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--dry-run', action='store_true')
    mode.add_argument('--initialize-state', action='store_true')
    args = parser.parse_args()
    try:
        if args.initialize_state:
            StateStore().initialize()
            summary('Durable state initialized or confirmed. No browser visit or click.')
        else:
            asyncio.run(asyncio.wait_for(visit(args.dry_run), timeout=240))
    except Exception as exc:
        summary(str(exc) if isinstance(exc, VisitError) else 'Run failed: ' + type(exc).__name__ + '; inspect stored state before another attempt.')
        raise SystemExit(1)
