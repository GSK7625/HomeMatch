const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

function load(relativePath, mocks = {}, globals = {}) {
  const filename = path.join(__dirname, '../src', relativePath);
  const output = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React, esModuleInterop: true },
  }).outputText;
  const module = { exports: {} };
  vm.runInNewContext(output, { module, exports: module.exports, URLSearchParams, process: { env: {} }, ...globals, require: name => mocks[name] || require(name) }, { filename });
  return module.exports;
}

const { validateViewing, listingMoneyErrors, selectedCatalogIds } = load('features/listings/validation.ts');
const now = new Date('2026-12-03T09:00:00').getTime();
assert.match(validateViewing('abc123', '2026-12-04', '10:00', now), /điện thoại/);
assert.match(validateViewing('0912345678', '2020-01-01', '10:00', now), /5 phút/);
assert.match(validateViewing('0912345678', '2026-12-03', '09:05', now), /5 phút/);
assert.match(validateViewing('0912345678', '', '', now), /ngày và giờ/);
assert.equal(validateViewing('0912-345 678', '2026-12-03', '09:06', now), null);
assert.equal(validateViewing('+84912345678', '2026-12-03', '09:06', now), null);
assert.ok(listingMoneyErrors(0, -1).price);
assert.ok(listingMoneyErrors(-100, -1).deposit);
assert.ok(listingMoneyErrors(NaN, Infinity).price);
assert.equal(listingMoneyErrors(1, 0).price, '');
assert.equal(listingMoneyErrors(1, 0).deposit, '');
assert.ok(listingMoneyErrors(3000000.5, 0).price, 'fractional price must be rejected');
assert.ok(listingMoneyErrors(3000000, 0.5).deposit, 'fractional deposit must be rejected');
assert.ok(listingMoneyErrors(Number.MAX_SAFE_INTEGER + 1, 0).price, 'unsafe integer price must be rejected');
assert.equal(listingMoneyErrors(3000000, 0).price, '');
const listingModalsSource = fs.readFileSync(path.join(__dirname, '../src/features/listings/LandlordListingModals.tsx'), 'utf8');
const listingModalsAst = ts.createSourceFile('LandlordListingModals.tsx', listingModalsSource, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const moneyInputSteps = [];
function collectMoneyInputs(node) {
  if (ts.isJsxSelfClosingElement(node) && node.tagName.getText() === 'Input') {
    const attributes = new Map(node.attributes.properties.filter(ts.isJsxAttribute).map(attr => [attr.name.getText(), attr.initializer?.getText()]));
    if (/^\{(?:price|deposit)\}$/.test(attributes.get('value') ?? '')) {
      moneyInputSteps.push(attributes.get('step'));
    }
  }
  ts.forEachChild(node, collectMoneyInputs);
}
collectMoneyInputs(listingModalsAst);
assert.deepEqual(moneyInputSteps, ['{1}', '{1}', '{1}', '{1}'], 'create and edit listing money fields must use integer steps');
assert.deepEqual(Array.from(selectedCatalogIds([1, 1, 2, 99], [{ id: 1 }, { id: 2 }])), [1, 2]);
assert.deepEqual(Array.from(selectedCatalogIds([], [{ id: 1 }])), []);

let auth;
let mounted = 0;
let redirects = [];
let effects = [];
function ProtectedChild() { mounted++; return React.createElement('p', null, 'protected'); }
const mockCn = (...classes) => classes.filter(Boolean).join(' ');
const ButtonModule = load('components/Button.tsx', { '@/lib/utils': { cn: mockCn } });
const InputModule = load('components/Input.tsx', { '@/lib/utils': { cn: mockCn } });
const SelectModule = load('components/Select.tsx', { '@/lib/utils': { cn: mockCn }, '@/components/Input': InputModule });
const FeedbackStatesModule = load('components/FeedbackStates.tsx', { '@/lib/utils': { cn: mockCn }, '@/components/Button': ButtonModule });
{
  const effects = [];
  const refs = [];
  const listeners = new Map();
  const document = { body: { style: {} } };
  const opener = { focus() { document.activeElement = this; } };
  const closeButton = { focus: opener.focus, offsetParent: {} };
  const input = { focus: opener.focus, offsetParent: {} };
  const dialog = {
    querySelector: () => closeButton,
    querySelectorAll: () => [closeButton, input],
    contains: element => element === closeButton || element === input,
  };
  let effectIndex, refIndex, pendingFrame;
  const window = {
    requestAnimationFrame(callback) { pendingFrame = callback; return 1; },
    cancelAnimationFrame() { pendingFrame = undefined; },
    addEventListener(type, handler) { listeners.set(type, handler); },
    removeEventListener(type) { listeners.delete(type); },
  };
  const { Modal } = load('components/Modal.tsx', {
    react: {
      ...React,
      useState: () => [true, () => {}],
      useId: () => 'dialog',
      useRef(initial) {
        const index = refIndex++;
        return refs[index] ?? (refs[index] = { current: initial });
      },
      useEffect(callback, deps) {
        const index = effectIndex++;
        const previous = effects[index];
        if (previous && deps.every((value, i) => Object.is(value, previous.deps[i]))) return;
        previous?.cleanup?.();
        effects[index] = { deps, cleanup: callback() };
      },
    },
    'react-dom': { createPortal: element => element },
    '@/lib/utils': { cn: mockCn },
    '@/components/Button': ButtonModule,
  }, { document, window });
  function renderModal(isOpen, onClose) {
    effectIndex = 0;
    refIndex = 0;
    const modal = Modal({ isOpen, onClose, title: 'Test' });
    if (modal) modal.props.children.props.ref.current = dialog;
    const frame = pendingFrame;
    pendingFrame = undefined;
    frame?.();
  }
  const closed = [];
  opener.focus();
  renderModal(true, () => closed.push('first'));
  assert.equal(document.activeElement, closeButton);
  input.focus();
  renderModal(true, () => closed.push('latest'));
  assert.equal(document.activeElement, input, 'changing onClose while typing must preserve focus');
  listeners.get('keydown')({ key: 'Tab', preventDefault() {} });
  assert.equal(document.activeElement, closeButton, 'Tab on the last field must wrap inside the dialog');
  listeners.get('keydown')({ key: 'Escape', stopPropagation() {} });
  assert.deepEqual(closed, ['latest']);
  renderModal(false, () => {});
  assert.equal(document.activeElement, opener, 'closing the dialog restores the opener');
  console.log('PASS: modal focus persists across renders, traps Tab, and restores the opener');
}
const FilterPanelModule = load('features/listings/ListingsFilterPanel.tsx', {
  '@/components/Select': SelectModule,
  '@/components/Button': ButtonModule,
  '@/lib/utils': { cn: mockCn },
});

const { RoleGuard } = load('features/auth/RoleGuard.tsx', {
  react: { ...React, useEffect: effect => effects.push(effect) },
  './AuthContext': { useAuth: () => auth },
  '@/components/FeedbackStates': FeedbackStatesModule,
  'next/navigation': { usePathname: () => '/landlord/listings', useRouter: () => ({ replace(target) { redirects.push(target); } }) },
});
function render(role) {
  mounted = 0;
  effects = [];
  redirects = [];
  renderToStaticMarkup(React.createElement(RoleGuard, { role }, React.createElement(ProtectedChild)));
  if (auth.user) effects.forEach(effect => effect());
  return mounted;
}
for (const role of ['Guest', 'Tenant', 'Admin', 'Landlord']) {
  auth = { user: role === 'Guest' ? null : { accountId: role }, role, isLoading: true };
  assert.equal(render('Landlord'), 0, 'hydration must not mount requests');
  assert.equal(redirects.length, 0, 'hydration must not redirect a cached role');
  auth.isLoading = false;
  assert.equal(render('Landlord'), role === 'Landlord' ? 1 : 0);
  if (role === 'Admin') assert.deepEqual(redirects, ['/admin/dashboard']);
  if (role === 'Tenant') assert.deepEqual(redirects, ['/tenant/dashboard']);
  assert.equal(render('Tenant'), role === 'Tenant' ? 1 : 0);
  if (role === 'Admin') assert.deepEqual(redirects, ['/admin/dashboard']);
}
auth = { user: null, role: 'Guest', isLoading: false };
assert.equal(render('Landlord'), 0, 'logout must immediately hide protected children');
console.log('PASS: booking/money validation, amenity IDs, and hydration/role/logout mounting guards');

const { getListingDetailPath } = load('lib/utils.ts');
const { parseListingNumericId } = load('lib/api-client.ts', {
  '@/lib/billing-api': {},
});

assert.equal(parseListingNumericId('123'), 123);
assert.equal(parseListingNumericId('phong-tro-cau-giay-a8f2c1-123'), 123);
assert.equal(parseListingNumericId('phong-2-tang-45'), 45);
assert.equal(parseListingNumericId('sai-ten-co-so-8-123'), 123);
assert.equal(parseListingNumericId('lst-001'), 0);
assert.equal(parseListingNumericId('0'), 0);
assert.equal(parseListingNumericId('-123'), 0);
assert.equal(parseListingNumericId('phong-tro-0'), 0);
assert.equal(parseListingNumericId('phong-tro-a8f2c1'), 0);
assert.equal(parseListingNumericId('999999999999999999999'), 0);

assert.equal(getListingDetailPath(123, 'phong-tro-cau-giay-a8f2c1'), '/listings/phong-tro-cau-giay-a8f2c1-123');
assert.equal(getListingDetailPath(123, null), '/listings/123');
assert.equal(getListingDetailPath(123, 'bad/slug'), '/listings/123');
assert.equal(getListingDetailPath(123, 'bad?q=1'), '/listings/123');
assert.equal(getListingDetailPath(123, 'bad#hash'), '/listings/123');
assert.equal(getListingDetailPath(123, '..'), '/listings/123');
assert.equal(getListingDetailPath(0, 'phong-tro-a8f2c1'), '/listings');
assert.equal(getListingDetailPath('lst-001', 'phong-tro-a8f2c1'), '/listings');
assert.equal(getListingDetailPath('999999999999999999999', 'phong-tro-a8f2c1'), '/listings');

const { ListingCard } = load('features/listings/ListingCard.tsx', {
  'next/link': ({ children, ...props }) => React.createElement('a', props, children),
  '@/lib/compare-selection': { compareSelection: {} },
  '@/lib/api-client': { getStoredToken: () => null },
  '@/features/auth/AuthContext': { useAuth: () => auth },
  '@/components/Toast': { useToast: () => ({ showToast() {} }) },
  '@/lib/utils': { cn: (...classes) => classes.filter(Boolean).join(' '), getListingDetailPath },
});
const listing = { id: '1', slug: 'phong-tro-cau-giay-a8f2c1', title: 'Phòng kiểm thử', images: ['room.jpg'], price: 4500000, deposit: 0, address: 'Hà Nội', roomType: 'Studio', status: 'Còn trống' };
const grid = renderToStaticMarkup(React.createElement(ListingCard, { listing }));
const list = renderToStaticMarkup(React.createElement(ListingCard, { listing, variant: 'list', isFavorite: true }));
assert.ok(!grid.includes('sm:flex-row'), 'existing consumers default to grid');
assert.ok(grid.includes('href="/listings/phong-tro-cau-giay-a8f2c1-1"'), 'ListingCard uses canonical slug-ID URL');
assert.ok(list.includes('sm:flex-row') && list.includes('sm:w-64') && list.includes('sm:max-h-64'));
assert.ok(list.includes('fill-current') && list.includes('Phòng kiểm thử'));
console.log('PASS: default grid, bounded horizontal list, and favorite rendering');

const { searchParamsFor } = load('features/listings/search-params.ts');
const search = searchParamsFor({ keyword: 'phòng ban công', provinceCode: '01', wardCode: '00001', propertyType: 'APARTMENT', roomType: 'STUDIO', price: '3to5', amenityIds: [1, 2] });
assert.equal(search.get('keyword'), 'phòng ban công');
assert.equal(search.get('provinceCode'), '01');
assert.equal(search.get('wardCode'), '00001');
assert.equal(search.get('propertyType'), 'APARTMENT');
assert.equal(search.get('roomType'), 'STUDIO');
assert.equal(search.get('price'), '3to5');
assert.deepEqual(search.getAll('amenityIds'), ['1', '2']);
console.log('PASS: ordinary keyword and catalog filters preserve their query values');

const { default: ListingsPage } = load('app/listings/page.tsx', {
  'next/dynamic': () => () => null,
  '@/components/Modal': { useDialogFocus: () => ({ current: null }) },
  'next/link': ({ children, ...props }) => React.createElement('a', props, children),
  'next/navigation': { useSearchParams: () => new URLSearchParams() },
  '@/features/listings/search-params': { searchParamsFor },
  '@/lib/api-client': { getStoredToken: () => null },
  '@/features/auth/AuthContext': { useAuth: () => auth },
  '@/features/favorites/FavoritesContext': { useFavorites: () => ({ savedIds: new Set() }) },
  '@/components/Select': {
    Select: ({ label, children, id }) =>
      React.createElement('div', null, label ? React.createElement('label', { htmlFor: id }, label) : null, React.createElement('select', { id }, children)),
  },
  '@/features/listings/ListingCard': { ListingCard: () => null },
  '@/features/listings/ListingsFilterPanel': FilterPanelModule,
  '@/components/Button': ButtonModule,
  '@/components/Input': InputModule,
  '@/components/FeedbackStates': FeedbackStatesModule,
  '@/components/Toast': { useToast: () => ({ showToast() {} }) },
  '@/lib/utils': { cn: mockCn },
  '@/components/ListingsInteractiveMap': { ListingsInteractiveMap: () => null },
});
const results = renderToStaticMarkup(React.createElement(ListingsPage));
for (const label of ['Tỉnh / Thành phố', 'Phường / Xã', 'Loại bất động sản', 'Loại hình phòng', 'Khoảng giá thuê', 'Lọc nhanh:', 'Căn hộ 1B1B']) {
  assert.ok(results.includes(label), `listings control remains: ${label}`);
}
for (const guardedPage of [
  'app/landlord/listings/page.tsx',
  'app/landlord/properties/page.tsx',
  'app/landlord/utilities/page.tsx',
  'app/landlord/contracts/page.tsx',
  'app/landlord/viewings/page.tsx',
  'app/tenant/dashboard/page.tsx',
  'app/tenant/contracts/page.tsx',
  'app/tenant/viewings/page.tsx',
  'app/tenant/viewed-listings/page.tsx',
]) {
  const source = fs.readFileSync(path.join(__dirname, '../src', guardedPage), 'utf8');
  assert.ok(source.includes('<RoleGuard role='), `missing RoleGuard in ${guardedPage}`);
}
for (const consumer of [
  'components/Navbar.tsx',
  'components/BottomNav.tsx',
  'app/page.tsx',
  'app/listings/page.tsx',
  'app/listings/[id]/page.tsx',
  'app/tenant/favorites/page.tsx',
]) {
  const source = fs.readFileSync(path.join(__dirname, '../src', consumer), 'utf8');
  assert.ok(!source.includes('getSavedListings'), `unexpected direct getSavedListings call in ${consumer}`);
}
let savedCalls = 0;
let favEffects = [];
const { FavoritesProvider, useFavorites } = load('features/favorites/FavoritesContext.tsx', {
  react: {
    ...React,
    useEffect: effect => favEffects.push(effect),
    useRef: initial => ({ current: initial }),
    useState: initial => [initial, () => {}],
    useCallback: fn => fn,
    useMemo: fn => fn(),
  },
  '@/features/auth/AuthContext': { useAuth: () => auth },
  '@/lib/api-client': {
    getStoredToken: () => 'test-token',
    listingsApi: { getSavedListings: async () => { savedCalls++; return { isSuccess: true, data: [] }; } },
  },
});
auth = { user: { accountId: 't1' }, role: 'Tenant', isLoading: true };
favEffects = [];
renderToStaticMarkup(React.createElement(FavoritesProvider, null, React.createElement(() => { useFavorites(); return null; })));
favEffects.forEach(effect => effect());
assert.equal(savedCalls, 0, 'FavoritesProvider must wait for auth hydration');
auth = { user: { accountId: 't1' }, role: 'Tenant', isLoading: false };
favEffects = [];
renderToStaticMarkup(React.createElement(FavoritesProvider, null, React.createElement(() => { useFavorites(); return null; })));
favEffects.forEach(effect => effect());
assert.equal(savedCalls, 1, 'FavoritesProvider loads saved listings once for hydrated tenant');

const { default: HomePage } = load('app/page.tsx', {
  'next/link': ({ children, ...props }) => React.createElement('a', props, children),
  'next/navigation': { useRouter: () => ({ replace() {}, push() {} }) },
  '@/features/listings/search-params': { searchParamsFor },
  '@/features/auth/AuthContext': { useAuth: () => ({ user: null, role: 'Guest', isLoading: false }) },
  '@/features/favorites/FavoritesContext': { useFavorites: () => ({ savedIds: new Set() }) },
  '@/lib/api-client': {
    listingsApi: { getPublicListings: async () => ({ isSuccess: true, data: [] }), searchListings: async () => ({ isSuccess: true, data: { items: [] } }) },
    catalogsApi: { getProvinces: async () => ({ isSuccess: true, data: [] }) },
  },
  '@/components/Select': {
    Select: ({ label, children, id }) =>
      React.createElement('div', null, label ? React.createElement('label', { htmlFor: id }, label) : null, React.createElement('select', { id }, children)),
  },
  '@/components/FeedbackStates': FeedbackStatesModule,
  '@/features/listings/ListingCard': { ListingCard: () => null },
  '@/lib/utils': { cn: (...classes) => classes.filter(Boolean).join(' '), getListingDetailPath, mapListingSummaryToCard: x => x },
});
const homeMarkup = renderToStaticMarkup(React.createElement(HomePage));
assert.ok(homeMarkup.includes('Từ khóa tìm kiếm') && homeMarkup.includes('Tỉnh / Thành phố'), 'home search bar keeps keyword and province');
assert.ok(!homeMarkup.includes('Loại phòng') && !homeMarkup.includes('Khoảng giá'), 'home search bar excludes room type and price range');

const { clusterListingsByZoom, buildClusterPopupHtml, shouldAutoFitMap, findClusterForPopupSelection } = load('features/listings/map-clustering.ts', {
  '@/lib/utils': { getListingDetailPath },
});
const nearbyPins = [
  { ...listing, id: '10', slug: 'pin-10', latitude: 21.0285, longitude: 105.8542 },
  { ...listing, id: '11', slug: 'pin-11', latitude: 21.0286, longitude: 105.8543 },
  { ...listing, id: '12', slug: 'pin-12', latitude: 21.0800, longitude: 105.9000 },
];
const zoomedOutClusters = clusterListingsByZoom(nearbyPins, 12);
assert.equal(zoomedOutClusters.length, 2, 'nearby pins cluster together at low zoom');
assert.equal(zoomedOutClusters.find(c => c.items.length === 2).items.length, 2);
const sameBuildingPins = Array.from({ length: 12 }, (_, idx) => ({
  ...listing,
  id: String(20 + idx),
  slug: `phong-toa-nha-${idx + 1}`,
  title: `Phòng tòa nhà ${idx + 1}`,
  latitude: 21.0285,
  longitude: 105.8542,
}));
const sameBuildingClusters = clusterListingsByZoom(sameBuildingPins, 18);
assert.equal(sameBuildingClusters.length, 1, 'same-coordinate rooms stay grouped into a building cluster at max zoom');
assert.equal(sameBuildingClusters[0].hasGeographicSpread, false);
const clusterHtml = buildClusterPopupHtml(sameBuildingClusters[0].items);
for (let idx = 1; idx <= 12; idx++) {
  assert.ok(clusterHtml.includes(`/listings/phong-toa-nha-${idx}-${19 + idx}`), `cluster popup keeps canonical link for room #${idx}`);
}
assert.ok(!clusterHtml.includes('phòng khác tại vị trí này'), 'cluster popup does not hide rooms past 8');

assert.equal(shouldAutoFitMap({
  hasValidBounds: true,
  pinCount: 5,
  isLoading: false,
  hasUserInteracted: false,
  fitTriggerKey: 'filter-2',
  pinsFilterKey: 'filter-1',
  lastAppliedFitKey: 'filter-1',
}), false, 'stale pins from filter-1 must not auto-fit or consume filter-2');

assert.equal(shouldAutoFitMap({
  hasValidBounds: true,
  pinCount: 5,
  isLoading: false,
  hasUserInteracted: false,
  fitTriggerKey: 'filter-2',
  pinsFilterKey: 'filter-2',
  lastAppliedFitKey: 'filter-1',
}), true, 'fresh pins matching filter-2 must auto-fit cleanly');

assert.equal(shouldAutoFitMap({
  hasValidBounds: true,
  pinCount: 5,
  isLoading: false,
  hasUserInteracted: true,
  fitTriggerKey: 'filter-2',
  pinsFilterKey: 'filter-2',
  lastAppliedFitKey: 'filter-1',
}), false, 'user pan/zoom suppresses auto-fit for the active filter');

const matchedSingle = findClusterForPopupSelection(zoomedOutClusters, { type: 'single', listingId: '12' });
assert.equal(matchedSingle?.items[0].id, '12', 'single pin popup selection matches reloaded single pin');
const matchedInCluster = findClusterForPopupSelection(zoomedOutClusters, { type: 'single', listingId: '10' });
assert.ok(matchedInCluster && matchedInCluster.items.some(i => i.id === '10'), 'single pin selection resolves cluster fallback if grouped');
const matchedCluster = findClusterForPopupSelection(sameBuildingClusters, {
  type: 'cluster',
  clusterKey: 'stale-key',
  itemIds: ['21', '22'],
});
assert.equal(matchedCluster?.key, sameBuildingClusters[0].key, 'cluster popup selection matches overlapping listing IDs');

console.log('PASS: listings catalog controls, functional quick filters, portal RoleGuards, and shared FavoritesContext');

// ListingDetailPage unit tests (single fetch + history.replaceState + preview NETWORK_ERROR + 500 guard)
(async () => {
  const { isValidListingSlugSegment, mapPublicDetailToCard } = load('lib/utils.ts');
  let stateValues = [];
  let stateIndex = 0;
  let pendingEffects = [];
  let prevEffectDeps = [];
  let memoValues = [];
  let memoIndex = 0;
  let routeParamId = '123';
  let routerReplaceCalls = 0;
  const replaceStateCalls = [];
  let publicCalls = 0;
  let mineCalls = 0;
  let adminCalls = 0;
  let detailAuth = { user: null, role: 'Guest', isLoading: false };
  let publicResponder = async () => ({ isSuccess: false, status: 404 });
  let mineResponder = async () => ({ isSuccess: false, status: 404 });
  let adminResponder = async () => ({ isSuccess: false, status: 404 });

  const mockWindow = {
    location: { pathname: '/listings/123', search: '?tab=map', hash: '#photos' },
    history: {
      replaceState(state, title, url) {
        replaceStateCalls.push({ state, title, url });
        const [pathAndSearch, hashPart] = String(url).split('#');
        const [pathnamePart, searchPart] = pathAndSearch.split('?');
        mockWindow.location.pathname = pathnamePart;
        mockWindow.location.search = searchPart ? `?${searchPart}` : '';
        mockWindow.location.hash = hashPart ? `#${hashPart}` : '';
      },
    },
    scrollTo() {},
  };

  const fakeReact = {
    ...React,
    useState(initial) {
      const idx = stateIndex++;
      if (!(idx in stateValues)) {
        stateValues[idx] = typeof initial === 'function' ? initial() : initial;
      }
      return [
        stateValues[idx],
        (next) => {
          stateValues[idx] = typeof next === 'function' ? next(stateValues[idx]) : next;
        },
      ];
    },
    useMemo(factory) {
      const idx = memoIndex++;
      memoValues[idx] = factory();
      return memoValues[idx];
    },
    useEffect(effect, deps) {
      const idx = pendingEffects.length;
      pendingEffects.push({ effect, deps, idx });
    },
  };

  const { default: ListingDetailPage } = load(
    'app/listings/[id]/page.tsx',
    {
      react: fakeReact,
      'next/navigation': {
        useParams: () => ({ id: routeParamId }),
        useRouter: () => ({
          replace: () => { routerReplaceCalls++; },
          push: () => {},
        }),
      },
      'next/link': ({ children, ...props }) => React.createElement('a', props, children),
      '@/lib/compare-selection': { compareSelection: { has: () => false, add: () => ({ ok: true }) } },
      '@/lib/api-client': {
        parseListingNumericId,
        getStoredToken: () => (detailAuth.user ? 'token' : null),
        listingsApi: {
          getPublicListingById: async (id) => { publicCalls++; return publicResponder(id); },
          getMyListingById: async (id) => { mineCalls++; return mineResponder(id); },
        },
        adminListingsApi: {
          getReviewListing: async (id) => { adminCalls++; return adminResponder(id); },
        },
        propertiesApi: {},
        viewingsApi: {},
        reportsApi: {},
      },
      '@/features/listings/validation': { validateViewing },
      '@/features/auth/AuthContext': { useAuth: () => detailAuth },
      '@/features/favorites/FavoritesContext': { useFavorites: () => ({ savedIds: new Set() }) },
      '@/components/Toast': { useToast: () => ({ showToast() {} }) },
      '@/components/Badge': { Badge: ({ children, ...p }) => React.createElement('span', p, children) },
      '@/components/Button': ButtonModule,
      '@/components/FeedbackStates': FeedbackStatesModule,
      'next/dynamic': () => () => null,
      '@/features/listings/ListingDetailSidebar': { ListingDetailSidebar: () => null, ListingMobileCtaBar: () => null },
      '@/features/listings/ListingDetailModals': { ListingBookingModal: () => null, ListingReportModal: () => null },
      '@/components/MapLocationViewer': { MapLocationViewer: () => null },
      '@/features/listings/ListingMedia': { ListingMedia: () => null },
      '@/lib/utils': { cn: (...c) => c.filter(Boolean).join(' '), getListingDetailPath, isValidListingSlugSegment, mapPublicDetailToCard },
    },
    { window: mockWindow }
  );

  async function renderAndFlush() {
    stateIndex = 0;
    memoIndex = 0;
    pendingEffects = [];
    const html = renderToStaticMarkup(React.createElement(ListingDetailPage));
    const toRun = [];
    for (const item of pendingEffects) {
      const prev = prevEffectDeps[item.idx];
      const changed = !prev || !item.deps || item.deps.length !== prev.length || item.deps.some((d, i) => !Object.is(d, prev[i]));
      prevEffectDeps[item.idx] = item.deps;
      if (changed) toRun.push(item.effect);
    }
    for (const eff of toRun) eff();
    await new Promise((r) => setTimeout(r, 0));
    return html;
  }

  // Scenario 1: Legacy /listings/123?tab=map#photos normalizes via history.replaceState with single API call
  publicResponder = async (id) => ({
    isSuccess: true,
    status: 200,
    data: {
      id,
      roomId: 10,
      landlordId: 2,
      title: 'Phòng trọ Cầu Giấy',
      slug: 'phong-tro-cau-giay-a8f2c1',
      description: 'Mô tả',
      price: 3500000,
      depositAmount: 3500000,
      minLeaseMonths: 6,
      status: 'PUBLISHED',
      viewCount: 1,
      images: [],
      room: { id: 10, roomNumber: '101', floor: 1, areaSqm: 25, roomType: 'STUDIO', maxOccupants: 2, status: 'AVAILABLE', availableFrom: '2026-12-01', amenities: [] },
      property: { id: 1, name: 'Nhà A', propertyType: 'BOARDING_HOUSE', provinceCode: '01', provinceName: 'Hà Nội', wardCode: '001', wardName: 'Dịch Vọng', addressDetail: '12 Xuân Thủy' },
      tariffs: [],
    },
  });
  await renderAndFlush();
  await renderAndFlush(); // runs normalize effect after rawDetail settles
  assert.equal(publicCalls, 1, 'canonical URL normalization must not re-fetch public listing');
  assert.equal(routerReplaceCalls, 0, 'canonical URL normalization must use history.replaceState instead of router.replace');
  assert.equal(replaceStateCalls.length, 1);
  assert.equal(replaceStateCalls[0].url, '/listings/phong-tro-cau-giay-a8f2c1-123?tab=map#photos');

  // Scenario 1b: Old random-suffix URL /listings/hihi-9ae572-57 normalizes cleanly to /listings/hihi-57
  stateValues = [];
  prevEffectDeps = [];
  publicCalls = 0;
  replaceStateCalls.length = 0;
  routeParamId = 'hihi-9ae572-57';
  mockWindow.location = { pathname: '/listings/hihi-9ae572-57', search: '', hash: '' };
  publicResponder = async (id) => ({
    isSuccess: true,
    status: 200,
    data: {
      id,
      roomId: 57,
      landlordId: 2,
      title: 'hihi',
      slug: 'hihi',
      description: 'Mô tả',
      price: 3000000,
      depositAmount: 3000000,
      minLeaseMonths: 6,
      status: 'PUBLISHED',
      viewCount: 1,
      images: [],
      room: { id: 57, roomNumber: '101', floor: 1, areaSqm: 20, roomType: 'STUDIO', maxOccupants: 2, status: 'AVAILABLE', availableFrom: '2026-12-01', amenities: [] },
      property: { id: 1, name: 'Nhà A', propertyType: 'BOARDING_HOUSE', provinceCode: '01', provinceName: 'Hà Nội', wardCode: '001', wardName: 'Dịch Vọng', addressDetail: '12 Xuân Thủy' },
      tariffs: [],
    },
  });
  await renderAndFlush();
  await renderAndFlush();
  assert.equal(publicCalls, 1);
  assert.equal(replaceStateCalls.length, 1);
  assert.equal(replaceStateCalls[0].url, '/listings/hihi-57');

  // Scenario 2: Public 404 -> Landlord preview NETWORK_ERROR shows connection error + retry button (not 404)
  stateValues = [];
  prevEffectDeps = [];
  publicCalls = 0;
  mineCalls = 0;
  detailAuth = { user: { accountId: 'l1', email: 'l1@test.local' }, role: 'Landlord', isLoading: false };
  routeParamId = 'tin-nhap-99';
  mockWindow.location = { pathname: '/listings/tin-nhap-99', search: '', hash: '' };
  publicResponder = async () => ({ isSuccess: false, status: 404, error: { code: 'Listing.NotFound', message: 'Not found' } });
  mineResponder = async () => ({ isSuccess: false, error: { code: 'NETWORK_ERROR', message: 'Failed to fetch' } });
  await renderAndFlush();
  const networkErrorHtml = await renderAndFlush();
  assert.equal(publicCalls, 1);
  assert.equal(mineCalls, 1);
  assert.ok(networkErrorHtml.includes('Lỗi kết nối máy chủ'), 'preview NETWORK_ERROR must display connection error');
  assert.ok(networkErrorHtml.includes('Thử lại'), 'preview NETWORK_ERROR must expose retry button');
  assert.ok(!networkErrorHtml.includes('Không tìm thấy thông tin phòng'), 'preview NETWORK_ERROR must not masquerade as 404');

  // Scenario 3: Public 500 must never fallback to Landlord/Admin preview endpoints
  stateValues = [];
  prevEffectDeps = [];
  publicCalls = 0;
  mineCalls = 0;
  adminCalls = 0;
  publicResponder = async () => ({ isSuccess: false, status: 500, error: { code: 'HTTP_500', message: 'Server error' } });
  await renderAndFlush();
  const serverErrHtml = await renderAndFlush();
  assert.equal(publicCalls, 1);
  assert.equal(mineCalls, 0, 'non-404 public error must not fallback to landlord endpoint');
  assert.equal(adminCalls, 0, 'non-404 public error must not fallback to admin endpoint');
  assert.ok(serverErrHtml.includes('Thử lại'), 'server 500 error exposes retry button');

  console.log('PASS: ListingDetailPage single-fetch history.replaceState normalization and preview NETWORK_ERROR/500 handling');

  // FavoritesContext delayed GET response must preserve save/unsave mutations made while GET was in-flight
  {
    let favStateValues = [];
    let favStateIndex = 0;
    let favRefValues = [];
    let favRefIndex = 0;
    let favMemoValues = [];
    let favMemoIndex = 0;
    let favPendingEffects = [];
    let favPrevEffectDeps = [];
    const favListeners = new Map();
    const favWindow = {
      addEventListener: (name, fn) => {
        if (!favListeners.has(name)) favListeners.set(name, new Set());
        favListeners.get(name).add(fn);
      },
      removeEventListener: (name, fn) => {
        favListeners.get(name)?.delete(fn);
      },
      dispatchEvent: (evt) => {
        for (const fn of favListeners.get(evt.type) || []) fn(evt);
        return true;
      },
    };
    class MockCustomEvent {
      constructor(type, init = {}) {
        this.type = type;
        this.detail = init.detail;
      }
    }

    let resolveDelayedGet;
    const delayedGetPromise = new Promise((resolve) => {
      resolveDelayedGet = resolve;
    });

    const { FavoritesProvider: RaceFavoritesProvider, useFavorites: useRaceFavorites } = load(
      'features/favorites/FavoritesContext.tsx',
      {
        react: {
          ...React,
          useState: (initial) => {
            const idx = favStateIndex++;
            if (!(idx in favStateValues)) {
              favStateValues[idx] = typeof initial === 'function' ? initial() : initial;
            }
            return [
              favStateValues[idx],
              (next) => {
                favStateValues[idx] = typeof next === 'function' ? next(favStateValues[idx]) : next;
              },
            ];
          },
          useRef: (initial) => {
            const idx = favRefIndex++;
            if (!(idx in favRefValues)) favRefValues[idx] = { current: initial };
            return favRefValues[idx];
          },
          useEffect: (effect, deps) => {
            favPendingEffects.push({ idx: favPendingEffects.length, effect, deps });
          },
          useCallback: (fn) => fn,
          useMemo: (fn, deps) => {
            const idx = favMemoIndex++;
            const prev = favMemoValues[idx];
            const changed = !prev || !deps || deps.length !== prev.deps.length || deps.some((d, i) => !Object.is(d, prev.deps[i]));
            if (changed) favMemoValues[idx] = { value: fn(), deps };
            return favMemoValues[idx].value;
          },
        },
        '@/features/auth/AuthContext': {
          useAuth: () => ({ user: { accountId: 'tenant-race' }, role: 'Tenant', isLoading: false }),
        },
        '@/lib/api-client': {
          getStoredToken: () => 'token-race',
          listingsApi: { getSavedListings: () => delayedGetPromise },
        },
      },
      { window: favWindow, CustomEvent: MockCustomEvent }
    );

    let capturedFavCtx = null;
    function renderFav() {
      favStateIndex = 0;
      favRefIndex = 0;
      favMemoIndex = 0;
      favPendingEffects = [];
      renderToStaticMarkup(
        React.createElement(
          RaceFavoritesProvider,
          null,
          React.createElement(() => {
            capturedFavCtx = useRaceFavorites();
            return null;
          })
        )
      );
      const toRun = [];
      for (const item of favPendingEffects) {
        const prev = favPrevEffectDeps[item.idx];
        const changed = !prev || !item.deps || item.deps.length !== prev.length || item.deps.some((d, i) => !Object.is(d, prev[i]));
        favPrevEffectDeps[item.idx] = item.deps;
        if (changed) toRun.push(item.effect);
      }
      for (const eff of toRun) eff();
    }

    // 1. Mount triggers in-flight GET
    renderFav();
    // 2. User saves listing 42 and unsaves listing 10 while GET is still pending
    favWindow.dispatchEvent(new MockCustomEvent('homematch:favorites-updated', { detail: { id: '42', isFavorite: true } }));
    favWindow.dispatchEvent(new MockCustomEvent('homematch:favorites-updated', { detail: { id: '10', isFavorite: false } }));
    renderFav();
    assert.ok(capturedFavCtx.savedIds.has('42'), 'listing 42 saved optimistically while GET is in-flight');

    // 3. Delayed GET returns stale snapshot [10, 77] (without 42, still with 10)
    resolveDelayedGet({
      isSuccess: true,
      data: [
        { listingId: 10, createdAt: '2026-12-01T00:00:00Z', listing: { id: 10, title: 'Old 10', price: 3000000 } },
        { listingId: 77, createdAt: '2026-12-01T00:00:00Z', listing: { id: 77, title: 'Kept 77', price: 3200000 } },
      ],
    });
    await new Promise((r) => setTimeout(r, 0));
    renderFav();

    assert.ok(capturedFavCtx.savedIds.has('42'), 'delayed GET must not revert listing 42 saved during in-flight request');
    assert.ok(!capturedFavCtx.savedIds.has('10'), 'delayed GET must not resurrect listing 10 unsaved during in-flight request');
    assert.ok(capturedFavCtx.savedIds.has('77'), 'delayed GET keeps unaffected saved items like 77');
    assert.equal(capturedFavCtx.needsDetailSync, true, 'marks needsDetailSync when newly saved item lacks full detail DTO');
  }

  // ListingsInteractiveMap: isLoading change must not clear markers, and open popup persists across listings reload
  {
    let mapStateValues = [];
    let mapStateIndex = 0;
    let mapRefValues = [];
    let mapRefIndex = 0;
    let mapMemoValues = [];
    let mapMemoIndex = 0;
    let mapCallbackValues = [];
    let mapCallbackIndex = 0;
    let mapPendingEffects = [];
    let mapPrevEffectDeps = [];
    let clearLayersCount = 0;
    let createdMarkers = [];

    const mockMapInstance = {
      setView: () => mockMapInstance,
      on: () => mockMapInstance,
      getZoom: () => 13,
      getBounds: () => ({
        isValid: () => true,
        getSouth: () => 20.9,
        getNorth: () => 21.1,
        getWest: () => 105.7,
        getEast: () => 105.9,
      }),
      invalidateSize: () => {},
      fitBounds: () => {},
      stop: () => {},
      off: () => {},
      remove: () => {},
    };
    const mockLayerGroup = {
      addTo: () => mockLayerGroup,
      clearLayers: () => {
        clearLayersCount++;
        for (const m of createdMarkers) m.fire('popupclose');
      },
    };
    const mockLeaflet = {
      map: () => mockMapInstance,
      tileLayer: () => ({ addTo: () => ({}) }),
      layerGroup: () => mockLayerGroup,
      latLngBounds: (pts = []) => {
        const list = [...pts];
        return {
          extend: (p) => list.push(p),
          isValid: () => list.length > 0,
        };
      },
      divIcon: (opts) => opts,
      circle: () => ({ addTo: () => ({}) }),
      marker: (coords, opts) => {
        const handlers = new Map();
        const m = {
          coords,
          opts,
          popupOpenCount: 0,
          bindTooltip: () => m,
          bindPopup: () => m,
          addTo: () => m,
          on: (evt, fn) => {
            if (!handlers.has(evt)) handlers.set(evt, []);
            handlers.get(evt).push(fn);
            return m;
          },
          fire: (evt) => {
            for (const fn of handlers.get(evt) || []) fn();
          },
          openPopup: () => {
            m.popupOpenCount++;
            m.fire('popupopen');
          },
        };
        createdMarkers.push(m);
        return m;
      },
    };

    const { ListingsInteractiveMap } = load(
      'components/ListingsInteractiveMap.tsx',
      {
        react: {
          ...React,
          useState: (initial) => {
            const idx = mapStateIndex++;
            if (!(idx in mapStateValues)) mapStateValues[idx] = typeof initial === 'function' ? initial() : initial;
            return [
              mapStateValues[idx],
              (next) => {
                mapStateValues[idx] = typeof next === 'function' ? next(mapStateValues[idx]) : next;
              },
            ];
          },
          useRef: (initial) => {
            const idx = mapRefIndex++;
            if (!(idx in mapRefValues)) mapRefValues[idx] = { current: initial };
            return mapRefValues[idx];
          },
          useEffect: (effect, deps) => {
            mapPendingEffects.push({ idx: mapPendingEffects.length, effect, deps });
          },
          useCallback: (fn, deps) => {
            const idx = mapCallbackIndex++;
            const prev = mapCallbackValues[idx];
            const changed = !prev || !deps || deps.length !== prev.deps.length || deps.some((d, i) => !Object.is(d, prev.deps[i]));
            if (changed) mapCallbackValues[idx] = { fn, deps };
            return mapCallbackValues[idx].fn;
          },
        },
        leaflet: { __esModule: true, default: mockLeaflet },
        'leaflet/dist/leaflet.css': {},
        '@/components/map-styles.css': {},
        '@/features/listings/map-clustering': {
          buildClusterPopupHtml,
          clusterListingsByZoom,
          escapeMapHtml: (s) => s,
          findClusterForPopupSelection,
          formatShortPinPrice: (p) => `${p}`,
          shouldAutoFitMap,
        },
        '@/lib/utils': { getListingDetailPath },
        'lucide-react': new Proxy({}, { get: () => () => null }),
      },
      { window: { innerWidth: 1280 }, setTimeout: () => 0, clearTimeout: () => {} }
    );

    async function renderMap(props) {
      mapStateIndex = 0;
      mapRefIndex = 0;
      mapMemoIndex = 0;
      mapCallbackIndex = 0;
      mapPendingEffects = [];
      // Populate containerRef once so Hook 1 initializes Leaflet map
      if (mapRefValues[0] && !mapRefValues[0].current) {
        mapRefValues[0].current = {};
      }
      renderToStaticMarkup(React.createElement(ListingsInteractiveMap, props));
      if (mapRefValues[0] && !mapRefValues[0].current) {
        mapRefValues[0].current = {};
      }
      const toRun = [];
      for (const item of mapPendingEffects) {
        const prev = mapPrevEffectDeps[item.idx];
        const changed = !prev || !item.deps || item.deps.length !== prev.length || item.deps.some((d, i) => !Object.is(d, prev[i]));
        mapPrevEffectDeps[item.idx] = item.deps;
        if (changed) toRun.push(item.effect);
      }
      for (const eff of toRun) eff();
      await new Promise((r) => setTimeout(r, 0));
    }

    const pin10 = { ...listing, id: '10', slug: 'pin-10', title: 'Pin 10', latitude: 21.0285, longitude: 105.8542 };
    const pin12 = { ...listing, id: '12', slug: 'pin-12', title: 'Pin 12', latitude: 21.0800, longitude: 105.9000 };
    const initialListings = [pin10, pin12];

    // Mount + wait for async import('leaflet') + run Hook 2 after isMapReady flips true
    await renderMap({ listings: initialListings, isLoading: false, fitTriggerKey: 'k1', pinsFilterKey: 'k1' });
    await renderMap({ listings: initialListings, isLoading: false, fitTriggerKey: 'k1', pinsFilterKey: 'k1' });
    assert.equal(clearLayersCount, 1, 'initial marker build clears layers once');
    assert.equal(createdMarkers.length, 2);

    // User opens popup on pin 10
    const pin10Marker = createdMarkers[0];
    pin10Marker.openPopup();

    // Toggling isLoading -> true with same listings must NOT clear/rebuild markers
    await renderMap({ listings: initialListings, isLoading: true, fitTriggerKey: 'k1', pinsFilterKey: 'k1' });
    assert.equal(clearLayersCount, 1, 'toggling isLoading must not rebuild markers or close active popup');

    // New listings arrive (e.g. after autoPan bounds reload): marker for pin 10 must re-open its popup
    createdMarkers = [];
    const reloadedListings = [{ ...pin10 }, { ...pin12 }];
    await renderMap({ listings: reloadedListings, isLoading: false, fitTriggerKey: 'k1', pinsFilterKey: 'k1' });
    assert.equal(clearLayersCount, 2, 'new listings batch rebuilds markers');
    assert.equal(createdMarkers[0].popupOpenCount, 1, 'selected pin popup re-opens automatically after pin reload');

    // User explicitly closes popup -> subsequent reload must not re-open it
    createdMarkers[0].fire('popupclose');
    createdMarkers = [];
    await renderMap({ listings: [{ ...pin10 }, { ...pin12 }], isLoading: false, fitTriggerKey: 'k1', pinsFilterKey: 'k1' });
    assert.equal(createdMarkers[0].popupOpenCount, 0, 'closed popup stays closed across subsequent reloads');
  }

  console.log('PASS: FavoritesContext delayed GET race, map popup preservation, and integer money validation');
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
