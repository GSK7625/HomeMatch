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
assert.deepEqual(Array.from(selectedCatalogIds([1, 1, 2, 99], [{ id: 1 }, { id: 2 }])), [1, 2]);
assert.deepEqual(Array.from(selectedCatalogIds([], [{ id: 1 }])), []);

let auth;
let mounted = 0;
let redirects = [];
let effects = [];
function ProtectedChild() { mounted++; return React.createElement('p', null, 'protected'); }
const { RoleGuard } = load('features/auth/RoleGuard.tsx', {
  react: { ...React, useEffect: effect => effects.push(effect) },
  './AuthContext': { useAuth: () => auth },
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
  'next/link': ({ children, ...props }) => React.createElement('a', props, children),
  'next/navigation': { useSearchParams: () => new URLSearchParams() },
  '@/features/listings/search-params': { searchParamsFor },
  '@/lib/api-client': { getStoredToken: () => null },
  '@/features/auth/AuthContext': { useAuth: () => auth },
  '@/features/favorites/FavoritesContext': { useFavorites: () => ({ savedIds: new Set() }) },
  '@/features/listings/ListingCard': { ListingCard: () => null },
  '@/components/Toast': { useToast: () => ({ showToast() {} }) },
  '@/lib/utils': { cn: (...classes) => classes.filter(Boolean).join(' ') },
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
    fetchHealth: async () => null,
    listingsApi: { getPublicListings: async () => ({ isSuccess: true, data: [] }), searchListings: async () => ({ isSuccess: true, data: { items: [] } }) },
    catalogsApi: { getProvinces: async () => ({ isSuccess: true, data: [] }) },
  },
  '@/features/listings/ListingCard': { ListingCard: () => null },
  '@/lib/utils': { cn: (...classes) => classes.filter(Boolean).join(' '), getListingDetailPath, mapListingSummaryToCard: x => x, matchesLocationFilter: () => true },
});
const homeMarkup = renderToStaticMarkup(React.createElement(HomePage));
assert.ok(homeMarkup.includes('Từ khóa tìm kiếm') && homeMarkup.includes('Tỉnh / Thành phố'), 'home search bar keeps keyword and province');
assert.ok(!homeMarkup.includes('Loại phòng') && !homeMarkup.includes('Khoảng giá'), 'home search bar excludes room type and price range');

const { clusterListingsByZoom, buildClusterPopupHtml, shouldAutoFitMap } = load('features/listings/map-clustering.ts', {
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
      '@/components/Modal': { Modal: () => null },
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
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
