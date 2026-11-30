"""Generates area landing pages, legal pages and sitemap.xml.
Run:  python3 scripts/build_pages.py   (from the repo root). Edit AREAS / legal text below, then re-run."""
import html, json, os, re, datetime, urllib.parse
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = 'https://mechanixpro.in'
def ld_tag(obj):
    return '<script type="application/ld+json">' + json.dumps(obj, ensure_ascii=False) + '</script>'
def crumbs(*items):
    """BreadcrumbList for an inner page: items are (name, path) pairs, Home first."""
    return ld_tag({"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [{"@type": "ListItem", "position": i + 1, "name": n, "item": SITE + pth} for i, (n, pth) in enumerate((("Home", "/"),) + items)]})


TODAY = os.environ.get('BUILD_DATE') or datetime.date.today().isoformat()  # BUILD_DATE=YYYY-MM-DD pins the date (dateModified, sitemap lastmod) for a repeatable build

DIWALI_LAST_DAY = '2026-11-08'  # the festive banner is built into pages only up to this date (India date); assets/js/diwali.js hides it on the same day for pages cached earlier
DIWALI_BAR = '''<div class="diwali-bar" data-diwali-bar role="region" aria-label="Diwali"><a href="/offers/diwali-ready/"><span class="db-spark" aria-hidden="true">&#10024;</span><b>Diwali special.</b> <span data-diwali-line>Get your bike checked at your door before the festive rides. Quote first, open 24/7.</span><u> See how &rarr;</u></a><button type="button" class="db-x" aria-label="Close the Diwali banner">&times;</button></div>
'''
NAV = (DIWALI_BAR if TODAY <= DIWALI_LAST_DAY else '') + '''<a class="skip" href="#main">Skip to content</a>
<header class="top"><div class="wrap bar">
  <a class="brand" href="/" aria-label="Mechanix Pro home"><img src="/assets/img/logo.svg" alt="" width="26" height="27"><span>Mechanix Pro</span></a>
  <nav class="links" aria-label="Main"><a href="/services/">Services and prices</a><a href="/help/">How it works</a><a href="/help/#areas">Areas</a><a href="/help/#faq">FAQ</a><a href="/track/">Track booking</a></nav>
  <a class="call-top" href="#" data-call>Call us</a>
  <a class="pill bike-only" href="/book/">Book online</a><a class="pill car-only" href="/car-service-bangalore/">Book online</a>
  <details class="menu"><summary aria-label="Menu"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></summary>
    <div class="menu-panel"><a href="/services/">Services and prices</a><a href="/help/">How it works</a><a href="/roadside/">Roadside help</a><a href="/coming-soon/">Coming soon</a><a href="/fleet/">Fleets and delivery riders</a><a href="/major-bike-repair-pickup-and-drop-bangalore/">Major repairs with pickup and drop</a><a href="/join/">Join as a garage or mechanic</a><a href="/garage-partners/">Partner your garage</a><a href="/two-wheeler-service-at-home-bangalore/">Two wheeler service at home</a><a href="/scooty-repair-at-home-bangalore/">Scooty repair at home</a><a href="/ev-and-petrol-bike-care-bangalore/">EV and petrol bike care</a><a href="/verified-bike-garages-bangalore/">Verified garages</a><a href="/digital-service-records/">Digital service records</a><a href="/doorstep-bike-and-car-repair-near-me/">Doorstep bike and car repair</a><a href="/car-service-bangalore/">Car service</a><a href="/blog/">Blog</a><a href="/partners/axlio/">Car parts and service: Axlio</a><a href="/societies/">Apartments and offices</a><a href="/help/#areas">Areas</a><a href="/help/#faq">FAQ</a><a href="/track/">Track your booking</a><a href="/contact/">Contact</a><a href="#" data-call>Call us</a></div></details>
</div></header>
'''
FOOTER = '''<footer class="foot">
  <div class="wrap">
    <div class="foot-top">
      <a class="brand" href="/" aria-label="Mechanix Pro home"><img src="/assets/img/logo.svg" alt="" width="26" height="27"><span>Mechanix Pro</span></a>
      <p>Your roadside first responders. Doorstep bike service and breakdown help in Bengaluru.</p>
      <p><a class="inl" href="#" data-call><span data-phone>+91 83106 21498</span></a> · <a class="inl" href="mailto:hello@mechanixpro.in">hello@mechanixpro.in</a></p>
    </div>
    <div class="foot-cols">
      <div><b>Areas</b>{area_links}<a href="/areas/">All Bengaluru PIN codes</a></div>
      <div><b>Company</b><a href="/services/">Services and prices</a><a href="/rate-card/">Rate card</a><a href="/help/">How it works</a><a href="/our-process/">How we keep your bike safe</a><a href="/about/">About us</a><a href="/pro-check/">Pro Check 20</a><a href="/app/">Mechanix Pro on your phone</a><a href="/roadside/">Roadside help</a><a href="/fleet/">Fleets and delivery riders</a><a href="/societies/">Apartments and offices</a><a href="/track/">Track your booking</a><a href="https://www.instagram.com/themechanixpro/" rel="me noopener" target="_blank">Instagram</a><a href="/contact/">Contact</a><a href="/terms/">Terms</a><a href="/privacy/">Privacy</a><a href="/refund-policy/">Refund policy</a><a href="/terms/#credits">Credits</a></div>
    </div>
    <p class="tiny">© 2026 Mechanix Pro. All rights reserved.</p><p class="tiny">Mechanix Pro is a brand of {company_name}, {company_addr}. GSTIN {company_gstin}</p><p class="tiny">Website developed by <a href="https://ziyam.me" target="_blank" rel="noopener" class="inl">ziyam.me</a></p><p class="tiny">Brand and model names belong to their owners and are used only to show which bikes we service. Mechanix Pro is an independent service and is not affiliated with or endorsed by them.</p>
  </div>
</footer>
'''
HEAD = '''<!doctype html>
<html lang="en-IN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{title}</title>
<meta name="description" content="{desc}">
<link rel="canonical" href="{url}">
<meta name="theme-color" content="#0B1220">
<meta property="og:title" content="{title}"><meta property="og:description" content="{desc}"><meta property="og:url" content="{url}"><meta property="og:image" content="{site}/assets/img/og.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="Mechanix Pro: doorstep bike service in Bengaluru. Small confirmation fee, itemised quote before work. Open 24/7."><meta property="og:type" content="website"><meta property="og:site_name" content="Mechanix Pro"><meta property="og:locale" content="en_IN"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="{site}/assets/img/og.png">
<link rel="icon" href="/assets/img/favicon-32.png" sizes="32x32"><link rel="icon" href="/assets/img/logo.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/assets/img/apple-touch-icon.png"><link rel="manifest" href="/manifest.webmanifest">
<link rel="stylesheet" href="/assets/css/style.css">
<link rel="stylesheet" href="/assets/css/site.css">
{schema}
<script src="/assets/js/config.js" defer></script>
<script src="/assets/js/tags.js" defer></script>
<script src="/assets/js/adref.js" defer></script>
{scripts}
</head>
<body class="{body}">
{nav}<main id="main" class="{main}">
'''
FOOT = '''</main>
{footer}{extra}{dock}<script src="/assets/js/pincodes.js" defer></script><script src="/assets/js/pins-live.js" defer></script><script src="/assets/js/pingeo.js" defer></script><script src="/assets/js/pinmap.js" defer></script><script src="/assets/js/pincheck.js" defer></script><script src="/assets/js/waitlist.js" defer></script><script src="/assets/js/motion.js" defer></script><script src="/assets/js/stories.js" defer></script><script src="/assets/js/watch.js" defer></script><script src="/assets/js/perf.js" defer></script><script src="/assets/js/rider-tools.js" defer></script><script src="/assets/js/install.js" defer></script><script src="/assets/js/diwali.js" defer></script><script src="/assets/js/reveal.js" defer></script><script src="/assets/js/media.js" defer></script><script src="/assets/js/apollo.js" defer></script></body>
</html>
'''
LEGAL_JS = '<script src="/assets/js/page.js" defer></script>'
CHAT_JS = '<script src="/assets/js/chatstart.js" defer></script>'
APP_JS = '<script src="/assets/js/pincodes.js" defer></script>\n<script src="/assets/js/pingeo.js" defer></script>\n<script src="/assets/js/pins-live.js" defer></script>\n<script src="/assets/js/bikes.js" defer></script>\n<script src="/assets/js/model-photos.js" defer></script>\n<script src="/assets/js/logic.js" defer></script>\n<script src="/assets/js/gmaps.js" defer></script>\n<script src="/assets/js/app.js" defer></script>'
FLOAT = ''  # the old floating WhatsApp button and Quote/Call/WhatsApp bar are replaced by the phone-only DOCK that every page gets from foot()

AREAS = [
  ('hsr-layout', 'HSR Layout', '560102', 'Sectors 1 to 7, Agara, Parangi Palya and Somasundarapalya', 'Short hops to Koramangala and the Outer Ring Road add up: stop-start traffic wears brakes, clutch plates and chains faster than highway riding.'),
  ('koramangala', 'Koramangala', '560034, 560095, 560047', 'all 8 blocks, Ejipura and Viveknagar', 'Dense traffic around Sony World, Forum and the 80 Feet Road means a lot of idling, which is hard on engine oil and air filters.'),
  ('btm-layout', 'BTM Layout', '560076, 560029', 'BTM 1st and 2nd Stage, Madiwala and N.S. Palya', 'Daily commutes through Silk Board junction mean long idle times and heavy brake use — exactly what a regular service protects.'),
  ('bellandur', 'Bellandur', '560103', 'Kadubeesanahalli, Green Glen Layout, Devarabisanahalli and the ORR tech parks', 'Office commutes on the Outer Ring Road and Sarjapur Road are tough on chains, tyres and brakes; we can service your bike while you work.'),
  ('electronic-city', 'Electronic City', '560100', 'Phase 1 and Phase 2, Neeladri Nagar, Hosa Road and Konappana Agrahara', 'Long rides on Hosur Road and the elevated expressway mean more kilometres per month, so oil and chain care matter more.'),
  ('marathahalli', 'Marathahalli', '560037', 'Munnekollal, Kundalahalli, AECS Layout and Doddanekundi', 'Heavy traffic on the ORR and Varthur Road means frequent braking and overheating risk in summer.'),
('indiranagar', 'Indiranagar', '560038', 'HAL 2nd Stage, 100 Feet Road, CMH Road, Defence Colony and Kodihalli', 'Busy 100 Feet Road and CMH Road mean slow traffic and a lot of braking, and many homes have little parking, so servicing at your door saves a trip.'),
  ('whitefield', 'Whitefield', '560066', 'ITPL, Hope Farm, Kadugodi, Varthur Road and Brookefield', 'Long commutes along Whitefield Main Road and Varthur Road put extra kilometres on chains, tyres and brakes.'),
  ('jp-nagar', 'JP Nagar', '560078', 'JP Nagar 1st to 9th Phase, Puttenahalli and Sarakki', 'Daily rides towards Bannerghatta Road and the Outer Ring Road mean steady stop-start traffic, which wears brake pads and clutch plates.'),
  ('jayanagar', 'Jayanagar', '560011, 560041', 'Jayanagar 1st to 9th Block, Tilak Nagar and Siddapura', 'Busy market streets and narrow lanes mean frequent braking and slow riding, which is hard on clutches and brakes.'),
  ('hebbal', 'Hebbal', '560024', 'Hebbal, Kempapura, Sanjay Nagar and the Bellary Road stretch', 'Heavy flow around the Hebbal flyover and the Outer Ring Road keeps engines idling and brakes working hard.'),
  ('yelahanka', 'Yelahanka', '560063', 'Yelahanka New Town, Attur Layout, Jakkur and Kogilu', 'Longer rides along Bellary Road add kilometres quickly, so oil changes and chain care come round sooner.'),
  ('banashankari', 'Banashankari', '560050, 560085', 'Banashankari 2nd and 3rd Stage, Kathriguppe and Girinagar', 'Busy junctions along Kanakapura Road and the Outer Ring Road mean frequent braking and idling.'),
  ('rajajinagar', 'Rajajinagar', '560010', 'Rajajinagar 1st to 6th Block, Mahalakshmi Layout, Basaveshwaranagar and Industrial Town', 'Dense traffic around Rajajinagar and Chord Road keeps engines idling and brakes working hard.'),
  ('basavanagudi', 'Basavanagudi', '560004', 'Basavanagudi, Hanumanthanagar, Gavipuram and Bull Temple Road', 'Narrow lanes and constant stop-start riding around Gandhi Bazaar and Bull Temple Road wear clutches and brake pads.'),
  ('malleshwaram', 'Malleshwaram', '560003', 'Malleshwaram, Sampige Road, 8th Cross and Margosa Road', 'Crowded market streets and one-way lanes mean low-speed riding and constant braking.'),
  ('kengeri', 'Kengeri', '560060', 'Kengeri Satellite Town, Kumbalgodu and the Mysore Road stretch', 'Daily rides along Mysore Road add kilometres quickly, so chain and tyre care come round sooner.'),
  ('hoodi', 'Hoodi', '560048', 'Hoodi, Brookefield, Garudachar Palya and ITPL Main Road', 'Long jams on ITPL Main Road and Whitefield Road mean heavy clutch and brake use.'),
  ('rt-nagar', 'RT Nagar', '560032', 'RT Nagar, Ganga Nagar, Dinnur and Mathikere', 'Short, crowded rides around Hebbal and Mekhri Circle mean frequent braking and starts.'),
  ('cv-raman-nagar', 'CV Raman Nagar', '560093', 'CV Raman Nagar, Kaggadasapura, Byrasandra and Baiyappanahalli', 'Office commutes towards Indiranagar and Old Madras Road keep the bike in stop-start traffic.'),
  ('domlur', 'Domlur', '560071', 'Domlur, Kodihalli and the Old Airport Road side', 'Heavy flow on Old Airport Road and the Domlur flyover means frequent braking and idling.'),
  ('yeshwanthpur', 'Yeshwanthpur', '560022', 'Yeshwanthpur, Mathikere, Goraguntepalya and the Tumkur Road side', 'Heavy vehicles and traffic around Tumkur Road and the Yeshwanthpur circle are hard on brakes and tyres.'),
  ('jalahalli', 'Jalahalli', '560013, 560014, 560015', 'Jalahalli, Jalahalli East, Jalahalli West and the Tumkur Road side', 'Long rides on Tumkur Road and the Outer Ring Road add kilometres, and heavy-vehicle traffic wears brakes and tyres.'),
  ('begur', 'Begur', '560068', 'Begur, Hongasandra, Bommanahalli and the Hosur Road side', 'Hosur Road commutes mean steady traffic and hard braking at busy junctions like Silk Board and Bommanahalli.'),
  ('banaswadi', 'Banaswadi', '560043', 'Banaswadi, Kacharakanahalli and the Outer Ring Road and Hennur Road side', 'Daily rides along the Outer Ring Road and Hennur Road mean long jams, so brakes and clutches wear faster.'),
  ('vijayanagar', 'Vijayanagar', '560040', 'Vijayanagar, Hosahalli, Attiguppe and the Magadi Road side', 'Busy Magadi Road and Chord Road mean heavy braking and slow riding.'),
  ('nagarbhavi', 'Nagarbhavi', '560072', 'Nagarbhavi, Chandra Layout, Mudalapalya and Jnanabharathi', 'Rides along Nagarbhavi Main Road and Mysore Road towards the Outer Ring Road mean heavy traffic through the day.'),
  ('carmelaram', 'Carmelaram', '560035', 'Carmelaram, Doddakannelli, Kasavanahalli and the Sarjapur Road side', 'Long jams on Sarjapur Road and the Outer Ring Road mean a lot of idling and hard braking, so brakes, clutch and oil wear out sooner.'),
  ('jp-nagar-8th-9th-phase', 'JP Nagar 8th and 9th Phase', '560062', 'JP Nagar 8th and 9th Phase, Konanakunte, Doddakallasandra and the Kanakapura Road side', 'Daily rides along Kanakapura Road and the Bannerghatta Road link mean steady stop-start traffic, which is hard on brakes, clutch and chains.'),
  ('wilson-garden', 'Wilson Garden', '560027', 'Wilson Garden, Shanthinagar, Sampangiramnagar and the Lalbagh Road side', 'Crowded old-city streets and the traffic around Lalbagh Road and the Shanthinagar bus stand mean slow riding and constant braking.'),
  ('hal-kodihalli', 'HAL and Kodihalli', '560017', 'HAL, Kodihalli, Vimanapura and the Old Airport Road side', 'Heavy flow on Old Airport Road and around the HAL gates keeps engines idling, which is hard on brakes, clutch and oil.'),
  ('varthur', 'Varthur and Gunjur', '560087', 'Varthur, Gunjur, Muthusandra and the Varthur Road side', 'Daily rides on Varthur Road and towards the Outer Ring Road mean long jams, so brakes, chains and tyres need attention sooner.'),
  ('rayasandra', 'Rayasandra and Bommasandra', '560099', 'Rayasandra, Bommasandra, Chandapura, Huskur and Muthanallur', 'Long commutes on Hosur Road and the Chandapura stretch add kilometres quickly, so oil changes and chain care come round sooner.'),
  ('jigani', 'Jigani', '560105', 'Jigani, Hulimangala, Haragadde, Hennagara and the Anekal Road side', 'Longer rides along Bannerghatta Road and Hosur Road add kilometres quickly, so chain, tyre and oil care come round sooner.'),
]
PRICES = [(k, v['name']) for k, v in json.load(open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'src', 'site.json'), encoding='utf-8'))['services'].items()]

AREA_LINKS = ''.join(f'<a href="/bike-service-{slug}/">{name}</a>' for slug, name, *_ in AREAS[:10])
ALL_AREA_LINKS = ''.join(f'<a href="/bike-service-{slug}/">{name}</a>' for slug, name, *_ in AREAS)
_WA_I = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 12a8.5 8.5 0 0 1-12.6 7.4L3 21l1.6-5.2A8.5 8.5 0 1 1 21 12z"/></svg>'
_PH_I = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/></svg>'
TABBAR = ('<nav class="tabbar" aria-label="App menu">'
  '<a href="/" data-tab="home"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/></svg>Home</a>'
  '<a href="/services/" data-tab="services"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.7 6.3a4 4 0 0 0-5 5L3 18l3 3 6.7-6.7a4 4 0 0 0 5-5l-2.5 2.5-2.2-.5-.5-2.2z"/></svg>Services</a>'
  '<a class="tb-book" href="/book/" data-tab="book"><span class="tb-ic"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></span>Book</a>'
  '<a href="/track/" data-tab="track"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s7-6.2 7-11a7 7 0 0 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>Track</a>'
  '<a href="#" data-wa="general" data-tab="chat"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.8 7L4 20l1.1-4.6A8 8 0 1 1 21 12z"/></svg>Chat</a>'
  '</nav><link rel="stylesheet" href="/assets/css/tabbar.css"><link rel="stylesheet" href="/assets/css/slot-popup.css"><script src="/assets/js/tabbar.js" defer></script><script src="/assets/js/slot-popup.js" defer></script>\n')
DOCK = '<nav class="dock" aria-label="Message or call Mechanix Pro"><a class="btn btn-wa" href="#" data-wa="general"{wa_text}>' + _WA_I + 'WhatsApp</a><a class="btn btn-call" href="#" data-call>' + _PH_I + 'Call</a></nav>\n'
# Home: the Bike / Car switch also decides which WhatsApp message the bar sends (the other button is hidden by CSS).
BIKE_WA = 'Hi Mechanix Pro, I need a service for my bike in Bengaluru.\nBike model: \nArea: '
CAR_WA = 'Hi Mechanix Pro, I need a car service in Bangalore.\nCar make and model: \nArea: '
def _wa_attr(t): return f' data-wa-text="{html.escape(t, quote=True).replace(chr(10), "&#10;")}"'
DOCK_HOME = ('<nav class="dock" aria-label="Message or call Mechanix Pro"><a class="btn btn-wa bike-only" href="#" data-wa="general"' + _wa_attr(BIKE_WA) + '>' + _WA_I + 'WhatsApp</a>'
             '<a class="btn btn-wa car-only" href="#" data-wa="general"' + _wa_attr(CAR_WA) + '>' + _WA_I + 'WhatsApp</a><a class="btn btn-call" href="#" data-call>' + _PH_I + 'Call</a></nav>\n')
def foot(extra='', dock=True, dock_text=None, dock_home=False, tabbar=None):
    """Footer and scripts. The phone-only WhatsApp and Call bar is on every page unless dock=False (booking, payment, tracking, rating, warranty, unsubscribe: one-task pages)."""
    _dk = (DOCK_HOME if dock_home else DOCK.format(wa_text=_wa_attr(dock_text) if dock_text else '')) if dock else ''
    _dk += TABBAR if (dock if tabbar is None else tabbar) else ''
    return FOOT.format(dock=_dk, footer=FOOTER.format(area_links=AREA_LINKS, company_name=COMPANY['legalName'], company_addr=', '.join(COMPANY['addressLines']) + f", {COMPANY['city']} {COMPANY['pincode']}", company_gstin=COMPANY['gstin']), extra=extra)

COMPANY = json.load(open(os.path.join(ROOT, 'src', 'company.json'), encoding='utf-8'))
_ADDR = ', '.join(COMPANY['addressLines']) + f", {COMPANY['city']}, {COMPANY['state']} {COMPANY['pincode']}"
_UPDATED = datetime.date.fromisoformat(COMPANY['updated']).strftime('%-d %B %Y')
_PRIVACY_UPDATED = datetime.date.fromisoformat(COMPANY.get('privacyUpdated', COMPANY['updated'])).strftime('%-d %B %Y')
def company_fill(s):
    """Replaces the fill-in-the-blank placeholders in the legal text with the company record in src/company.json."""
    return (s.replace('[Name], [Registered business name], [address]', f"Grievance Officer, {COMPANY['legalName']}, {_ADDR}")
             .replace('[Registered business name], [registered address], Bengaluru, Karnataka', f"{COMPANY['legalName']}, {_ADDR}")
             .replace('[Registered business name]', COMPANY['legalName']).replace('[registered address]', _ADDR)
             .replace('[GSTIN]', COMPANY['gstin']).replace('[pdate]', _PRIVACY_UPDATED).replace('[date]', _UPDATED))

SITE_DATA = json.load(open(os.path.join(ROOT, 'src', 'site.json'), encoding='utf-8'))
# One business entity for every page: the home page defines it in full (src/home.jsonld), every other page points to it by @id.
BUSINESS_ID = SITE + '/#business'
PROVIDER = {"@id": BUSINESS_ID}  # a reference only: the full business node is on the home page
WEBSITE_ID = SITE + '/#website'
CATALOG_ID = SITE + '/services/#catalog'
def price_spec(price):
    """Prices on the site are before 18% GST, so the structured data says the price excludes tax."""
    return {"@type": "PriceSpecification", "price": str(int(price)), "priceCurrency": "INR", "valueAddedTaxIncluded": False}
def offers(keys):
    """Offer list for structured data, prices from src/site.json (before GST)."""
    return [{"@type": "Offer", "name": SITE_DATA['services'][k]['name'], "price": str(int(SITE_DATA['services'][k]['price'])), "priceCurrency": "INR", "priceSpecification": price_spec(SITE_DATA['services'][k]['price'])} for k in keys if k in SITE_DATA['services']]
def service_node(name, url, service_type, price_keys=(), **extra):
    """A Service that points to the one business node by @id."""
    d = {"@type": "Service", "name": name, "serviceType": service_type, "url": url, "provider": {"@id": BUSINESS_ID}, "areaServed": {"@type": "City", "name": "Bengaluru"}}
    if price_keys: d["offers"] = offers(price_keys)
    d.update(extra); return d
def page_ld(*nodes):
    return ''.join(ld_tag({"@context": "https://schema.org", **n}) for n in nodes)
ARTICLE_PUBLISHER = {"@type": "Organization", "@id": BUSINESS_ID, "name": "Mechanix Pro", "logo": {"@type": "ImageObject", "url": SITE + "/assets/img/icon-512.png"}}
# Dates a page or video was first published on the site: the date of the git commit that added the file (the earliest it could have been live). Not a modified date.
GUIDE_PUBLISHED = {'how-often-to-service-your-bike': '2026-10-16', 'doorstep-bike-service-vs-garage': '2026-10-16'}
WORKSHOP_VIDEO_PUBLISHED = '2026-11-05'
def _inr(n): return 'Free' if n == 0 else '₹' + format(int(n), ',')
def _price(key):
    d = SITE_DATA['services'].get(key)
    return d['price'] if d else SITE_DATA['addons'][key]
def _confirm_tiers():
    """The confirmation-fee tiers, read from the one place the booking flow keeps them (DEFAULTS in assets/js/book-pay.js, mirrored by supabase/functions/_shared/confirm-fee.ts)."""
    bp = open(os.path.join(ROOT, 'assets', 'js', 'book-pay.js'), encoding='utf-8').read()
    fm = re.search(r'DEFAULTS = \{ confirm_std: (\d+), confirm_mid: (\d+), confirm_big: (\d+), confirm_car: (\d+) \}', bp)
    return dict(zip(('std', 'mid', 'big', 'car'), map(int, fm.groups())))
CONFIRM_TIERS = _confirm_tiers()
VISIT_CHARGE = f"₹{SITE_DATA['visitCharge']}"   # the doorstep visiting charge, from src/site.json (not the confirmation fee)
CONFIRM_RANGE = f"₹{min(CONFIRM_TIERS.values())} to ₹{max(CONFIRM_TIERS.values())}"
CONFIRM_RULE = f"a small confirmation fee, {CONFIRM_RANGE} depending on your vehicle's engine size, shown before you pay and adjusted in your final bill"
CONFIRM_TIERS_TEXT = f"₹{CONFIRM_TIERS['std']} up to 149cc, ₹{CONFIRM_TIERS['mid']} for 150 to 250cc, ₹{CONFIRM_TIERS['big']} for 251cc and above and for cars"
def _write_confirm_rule_into_app_js():
    """app.js (the older builder) shows the confirmation-fee sentence too. It is written between markers from the same tiers, so there is no third copy."""
    f = os.path.join(ROOT, 'assets', 'js', 'app.js'); t = open(f, encoding='utf-8').read()
    t2 = re.sub(r"(/\* confirm-rule:start[^\n]*\*/\n  var CONFIRM_RULE = )[^\n]*;(\n  /\* confirm-rule:end \*/)", lambda m: m.group(1) + json.dumps(CONFIRM_RULE, ensure_ascii=False) + ';' + m.group(2), t)
    if t2 != t: open(f, 'w', encoding='utf-8').write(t2)
_write_confirm_rule_into_app_js()
_PIN_N = len(json.load(open(os.path.join(ROOT, 'src', 'pincodes.json'), encoding='utf-8'))['pins'])
def tok(s):
    """Fills {{price:id}} (a span the browser can refresh), {{text:id}}, {{fee:bigbike}}, {{confirmrule}}, {{confirmrange}}, {{confirmtiers}}, {{days}} and {{includes_li:id}} from src/site.json."""
    def rep(m):
        kind, key = m.group(1), m.group(2)
        if kind == 'price': return f'<span data-price="{key}">{_inr(_price(key))}</span>'
        if kind == 'text': return _inr(_price(key))
        if kind == 'carprice': return _inr(SITE_DATA['carPrices'][key])
        if kind == 'num': return str(int(_price(key)))
        fee = SITE_DATA['advance'] if key == 'advance' else SITE_DATA['newCustomerFee'] if key == 'newfee' else SITE_DATA['bigBike']
        if kind == 'fee': return f'<span data-fee="{key}">{_inr(fee)}</span>'
        if kind == 'feetext': return _inr(fee)
        if kind == 'includes_li': return ''.join(f'<li>{html.escape(x)}</li>' for x in SITE_DATA['services'][key]['includes'])
        return m.group(0)
    s = re.sub(r'\{\{(price|text|num|fee|feetext|includes_li|carprice):([a-z0-9]+)\}\}', rep, s)
    return s.replace('{{confirmrule}}', CONFIRM_RULE).replace('{{confirmrange}}', CONFIRM_RANGE).replace('{{confirmtiers}}', CONFIRM_TIERS_TEXT).replace('{{visitcharge}}', VISIT_CHARGE).replace('{{days}}', str(SITE_DATA['warrantyDays'])).replace('{{pincount}}', str(_PIN_N)).replace('{{vidcode}}', VID_CODE)
def faq_from_html(src):
    """(question, answer) pairs read from the visible <details><summary>Q</summary><p>A</p></details> blocks of a source page, as plain text with price tokens turned into text tokens. The FAQPage JSON-LD of / and /help/ is built from this, so it always equals the visible FAQ."""
    plain = lambda s: re.sub(r'\{\{price:(\w+)\}\}', r'{{text:\1}}', re.sub(r'\{\{fee:(\w+)\}\}', r'{{feetext:\1}}', re.sub(r'<[^>]+>', '', s))).strip()
    return [(plain(q), plain(a)) for q, a in re.findall(r'<details><summary>(.*?)</summary><p>(.*?)</p></details>', src, re.S)]
def faq_ld(pairs):
    return {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in pairs]}
def _unesc(x): return html.unescape(x)
def fit_title(t, limit=60):
    """Search results cut titles at about 60 characters. Try shorter wordings that keep the area or model and the brand."""
    t = _unesc(t)
    if len(t) <= limit: return t
    main, _, brand = t.partition(' | ')
    tries = [main.replace(' in Bengaluru', ', Bengaluru') + ' | ' + brand if brand else None,
             main.replace(' Service at Home in Bengaluru', ' Home Service, Bengaluru') + ' | ' + brand if brand else None,
             main.replace(' Service at Home in Bengaluru', ' Service Bengaluru') + ' | ' + brand if brand else None,
             main.replace(' in Bengaluru', ', Bengaluru'), main.replace(' Service at Home in Bengaluru', ' Service, Bengaluru'), main]
    tries += [main.replace(' Service at Home in Bengaluru', ' Service in Bengaluru'), main.replace(' Service at Home in Bengaluru', ' Service'), main.replace('Doorstep Bike Service in ', 'Bike Service in ').replace(' in Bengaluru', ', Bengaluru')]
    for c in tries:
        if c and len(c) <= limit: return c
    return t[:limit - 1].rsplit(' ', 1)[0] + '…'
def fit_desc(d, limit=158):
    """Keep whole sentences that fit in about 158 characters, so the snippet is not cut mid-sentence."""
    d = _unesc(d)
    if len(d) <= limit: return d
    out = ''
    for sent in re.split(r'(?<=[.!?])\s+', d):
        nxt = (out + ' ' + sent).strip()
        if len(nxt) > limit: break
        out = nxt
    return out if len(out) >= 70 else d[:limit - 1].rsplit(' ', 1)[0].rstrip(',;:') + '…'
def seo_fit(page):
    def one(pat, fn):
        nonlocal page
        page = re.sub(pat, lambda m: m.group(1) + html.escape(fn(m.group(2)), quote=True) + m.group(3), page)
    one(r'(<title>)(.*?)(</title>)', fit_title)
    one(r'(<meta property="og:title" content=")(.*?)(")', fit_title)
    one(r'(<meta name="description" content=")(.*?)(")', fit_desc)
    one(r'(<meta property="og:description" content=")(.*?)(")', fit_desc)
    if 'class="breadcrumb"' in page and 'BreadcrumbList' not in page:
        m = re.search(r'<p class="breadcrumb">(.*?)</p>', page, re.S); can = re.search(r'rel="canonical" href="(.*?)"', page)
        if m and can:
            parts = [x for x in re.split(r'\s*› \s*|\s*&rsaquo;\s*', m.group(1)) if x.strip()]
            items = []
            for i, x in enumerate(parts, 1):
                a = re.search(r'<a href="(.*?)"[^>]*>(.*?)</a>', x, re.S)
                if a: items.append({"@type": "ListItem", "position": i, "name": html.unescape(re.sub('<[^>]+>', '', a.group(2))), "item": SITE + html.unescape(a.group(1)) if a.group(1).startswith('/') else html.unescape(a.group(1))})
                else: items.append({"@type": "ListItem", "position": i, "name": html.unescape(re.sub('<[^>]+>', '', x)).strip(), "item": can.group(1)})
            ld = '<script type="application/ld+json">' + json.dumps({"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": items}, ensure_ascii=False) + '</script>'
            page = page.replace('</head>', ld + '</head>', 1)
    if 'application/ld+json' not in page and 'noindex' not in page:   # every indexable page carries some structured data; this is the plain fallback
        t = re.search(r'<title>(.*?)</title>', page, re.S); can = re.search(r'rel="canonical" href="(.*?)"', page); dsc = re.search(r'<meta name="description" content="(.*?)"', page)
        if t and can:
            wp = {"@context": "https://schema.org", "@type": "WebPage", "name": html.unescape(t.group(1)).strip(), "url": html.unescape(can.group(1)), "isPartOf": {"@type": "WebSite", "url": SITE + '/', "name": "Mechanix Pro"}, "publisher": {"@id": BUSINESS_ID}}
            if dsc: wp["description"] = html.unescape(dsc.group(1)).strip()
            page = page.replace('</head>', '<script type="application/ld+json">' + json.dumps(wp, ensure_ascii=False) + '</script></head>', 1)
    return page
OG_BY_PAGE = {'services/index.html': 'services', 'roadside/index.html': 'roadside', 'join/index.html': 'join', 'partners/axlio/index.html': 'axlio', 'offers/diwali-ready/index.html': 'diwali', 'areas/index.html': 'areas', 'help/index.html': 'how'}
# ---- Page shape: every inner page gets the same two-tone layout. A navy stage (breadcrumb, H1, lead, actions) and a light sheet with the rest. Text, links and structured data are not touched; only wrappers and classes are added. ----
_VOID = {'img', 'br', 'input', 'hr', 'source', 'link', 'meta', 'wbr', 'area', 'col'}
_TAG = re.compile(r'<(/?)([a-zA-Z][a-zA-Z0-9]*)\b([^>]*?)(/?)>')
def top_nodes(s):
    """Splits an HTML fragment into its top-level elements: a list of (tag, attributes, source)."""
    nodes, depth, start, i = [], 0, 0, 0
    cur = None
    while True:
        m = _TAG.search(s, i)
        if not m: break
        close, name, attrs, selfc = m.group(1), m.group(2).lower(), m.group(3), m.group(4)
        i = m.end()
        if name in ('script', 'style') and not close:
            e = s.find('</' + name, i); e = s.find('>', e) + 1 if e != -1 else len(s)
            if depth == 0: nodes.append((name, attrs, s[m.start():e]))
            i = e; continue
        if name in _VOID or selfc:
            if depth == 0: nodes.append((name, attrs, m.group(0)))
            continue
        if close:
            depth -= 1
            if depth == 0: nodes.append((cur[0], cur[1], s[start:m.end()]))
        else:
            if depth == 0: start, cur = m.start(), (name, attrs)
            depth += 1
    return nodes
BIKE_ART_PAGES = ('two-wheeler-service-at-home-bangalore', 'scooty-repair-at-home-bangalore', 'ev-and-petrol-bike-care-bangalore', 'major-bike-repair-pickup-and-drop-bangalore')
# Header picture panel on the navy stage (owner's garage renders, assets/img/hero). Single-task and legal pages (book, pay, track, rate, warranty, job, unsubscribe, help-desk, terms, privacy, refund) are not listed, so they stay plain.
STAGE_PICS = {
    'bike': ('hero-bike', 'A Mechanix Pro garage with the sign on the wall, a motorcycle on a stand and a smiling mechanic holding a spanner'),
    'car': ('hero-car', 'A Mechanix Pro garage with a car on the lift, its bonnet open, and a mechanic checking it on a tablet'),
    'ev': ('ev-care', 'A Mechanix Pro mechanic checks an electric scooter with a diagnostic device while its rider watches'),
    'monsoon': ('monsoon-check', 'A mechanic in a rain jacket kneeling beside a motorcycle on a rainy Bengaluru street at night'),
    'parts': ('parts-counter', 'A parts counter with shelves of oil and filters, where a staff member in a navy uniform hands over a part'),
    'garage': ('garage-front', 'A Mechanix Pro garage front with the signboard, parked bikes and scooters, and a mechanic at the entrance'),
    'road': ('roadside-night', 'A Mechanix Pro mechanic kneeling beside a scooter on a Bengaluru street at night while the rider waits'),
}
PIC_BIKE_FIRST = ('bike-service-', 'bike-service/', 'offers/', 'guides/', 'blog/')
PIC_BIKE_PAGES = BIKE_ART_PAGES + ('verified-bike-garages-bangalore', 'digital-service-records', 'doorstep-bike-and-car-repair-near-me', 'join', 'garage-partners', 'services', 'areas', 'help', 'fleet', 'societies', 'rate-card', 'blog', 'guides')
def pic_for(path):
    top = path.split('/')[0]
    if top in ('verified-bike-garages-bangalore', 'join', 'garage-partners'): return 'garage'
    if top == 'car-service-bangalore': return 'car'
    if top == 'roadside': return 'road'
    if path.startswith(('offers/ev-check', 'ev-and-petrol-bike-care-bangalore')): return 'ev'
    if path.startswith('offers/monsoon-check'): return 'monsoon'
    if path.startswith('partners/axlio'): return 'parts'
    if path.startswith(PIC_BIKE_FIRST) or top in PIC_BIKE_PAGES: return 'bike'
    return None
def stage_pic(key, first):
    stem, alt = STAGE_PICS[key]
    return (f'<figure class="stage-pic pic-{key}"><img src="/assets/img/hero/{stem}-700.webp" srcset="/assets/img/hero/{stem}-700.webp 700w, /assets/img/hero/{stem}-1200.webp 1200w" '
            f'sizes="(min-width:960px) 64vw, calc(100vw - 40px)" width="1200" height="594" alt="{alt}" loading="eager" fetchpriority="high" decoding="async"></figure>')
PAGES_CSS = '<link rel="stylesheet" href="/assets/css/pages.css">\n'
def _add_class(tag_src, cls):
    return re.sub(r'class="([^"]*)"', lambda m: f'class="{m.group(1)} {cls}"', tag_src, count=1) if 'class="' in tag_src else tag_src.replace('>', f' class="{cls}">', 1)
def shape(page, path=''):
    m = re.search(r'<main id="main" class="([^"]*)">(.*?)</main>', page, re.S)
    if not m: return page
    cls, inner = m.group(1), m.group(2).strip()
    art = re.fullmatch(r'<article class="page"[^>]*>(.*)</article>', inner, re.S)
    if art: inner = art.group(1).strip()
    nodes = top_nodes(inner)
    if not nodes: return page
    pic = pic_for(path)
    has_art = bool(pic)
    first = nodes[0]
    if first[0] == 'section' and re.search(r'class="(page-head|hero|soon-hero)[ "]', first[1]):
        hero = re.sub(r'^<section([^>]*)>', lambda mm: '<section' + _add_class(mm.group(1) + '>', 'stage' + (' has-pic' if has_art else ''))[:-1] + '>', first[2], count=1)
        if has_art:
            hero = re.sub(r'<figure class="pg-fig">.*?</figure>', '', hero, flags=re.S)
            hero = hero[:hero.rindex('</section>')] + stage_pic(pic, True) + '</section>'
        new = hero + '\n<div class="sheet">' + ''.join(n[2] for n in nodes[1:]) + '</div>'
        main_cls = cls
    elif cls.split()[:1] in (['page'], []) and ((first[0] == 'p' and 'breadcrumb' in first[1]) or first[0] == 'h1'):
        hero, held, i, ps, done = [], [], 0, 0, False
        while i < len(nodes) and not done:
            t, a, src = nodes[i]
            if t == 'h1' or (t == 'p' and 'breadcrumb' in a):
                hero.append(src); i += 1
            elif t == 'p' and hero and ps < 3:
                hero.append(src); i += 1; ps += 1; done = 'class="btn' in src  # the lead, then at most one row of actions
            elif t == 'figure' and i + 1 < len(nodes) and nodes[i + 1][0] == 'p' and 'class="btn' in nodes[i + 1][2]:
                held.append(src); i += 1
            else: break
        strip = lambda x: re.sub(r'\sstyle="[^"]*"', '', x)
        hero = [strip(h) for h in hero]
        hero = [h.replace('<p>', '<p class="actions">', 1) if h.startswith('<p>') and 'class="btn' in h else h for h in hero]
        crumb = [h for h in hero if h.startswith('<p class="breadcrumb')]; rest_h = [h for h in hero if h not in crumb]
        new = ('<section class="page-head stage' + (' has-pic' if has_art else '') + '"><div class="wrap">' + ''.join(crumb + rest_h) + '</div>' + (stage_pic(pic, True) if has_art else '') + '</section>\n'
               '<div class="sheet"><div class="wrap prose">' + ''.join(held) + ''.join(n[2] for n in nodes[i:]) + '</div></div>')
        main_cls = 'pg'
    else:
        return page
    out = page[:m.start()] + f'<main id="main" class="{main_cls}">\n' + new + '\n</main>' + page[m.end():]
    if has_art and 'assets/css/pages.css' not in out: out = out.replace('</head>', PAGES_CSS + '</head>', 1)
    return out

# ---- Short muted loops (assets/video, posters in assets/img/hero) and body pictures. The loops are played by assets/js/hero-video.js, which write() adds to any page that has one. ----
def vid(name, label, caption):
    return (f'<figure class="vid"><video class="hm-v" autoplay muted loop playsinline preload="metadata" poster="/assets/img/hero/{name}-poster.webp" width="1280" height="572" aria-label="{html.escape(label)}">'
            f'<source src="/assets/video/{name}.mp4" type="video/mp4"></video><figcaption>{html.escape(caption)}</figcaption></figure>')
def body_pic(stem, alt):
    return (f'<figure class="bodypic"><img src="/assets/img/hero/{stem}-700.webp" srcset="/assets/img/hero/{stem}-700.webp 700w, /assets/img/hero/{stem}-1200.webp 1200w" sizes="(min-width:960px) 880px, calc(100vw - 40px)" '
            f'width="1200" height="594" loading="lazy" decoding="async" alt="{html.escape(alt)}"></figure>')
VID_GARAGE = vid('garage', 'A garage owner in a Mechanix Pro polo shirt smiling and talking to the camera in his workshop.', 'A partner workshop')   # Indian-faces version (owner clip, 2026-11-07)
# The fleet video (assets/video/fleet.mp4) has a visible vertical seam in the footage itself, so it is not shown until a clean re-export is supplied.
VID_HEADS = {'societies': body_pic('society-day', 'Two Mechanix Pro mechanics service motorcycles in an apartment parking area while residents of different ages chat nearby') + vid('societies', 'Two mechanics service motorcycles in apartment parking while residents chat nearby.', 'A service day in apartment parking')}
VID_CODE = vid('code-handover', 'A customer shows a one-time code on her phone to the mechanic, who gives a thumbs up.', 'Show the code on your phone to the mechanic when they arrive.')   # Indian-faces version
HERO_VIDEO_TAG = '<script src="/assets/js/hero-video.js" defer></script>'
# Mechu appears on the home, model, area, car, services, help and workshop pages. Never on the single-task pages (book, pay, track, job, rate, warranty, unsubscribe).
MECHU_PAGE = re.compile(r'^(index\.html|bike-service-[a-z0-9-]+/index\.html|bike-service/[a-z0-9-]+/index\.html|car-service-bangalore/index\.html|services/index\.html|help/index\.html|workshop/index\.html)$')
MECHU_TAG = '<script src="/assets/js/mechu.js" defer></script>'
def write(path, content):
    full = os.path.join(ROOT, path); os.makedirs(os.path.dirname(full), exist_ok=True)
    if path in OG_BY_PAGE and path.endswith('.html'):
        # a card of its own for the link preview on WhatsApp, Instagram and search (the structured-data image stays the shared one)
        content = content.replace('<meta property="og:image" content="' + SITE + '/assets/img/og.png">', '<meta property="og:image" content="' + SITE + '/assets/img/og/' + OG_BY_PAGE[path] + '.jpg">').replace('<meta name="twitter:image" content="' + SITE + '/assets/img/og.png">', '<meta name="twitter:image" content="' + SITE + '/assets/img/og/' + OG_BY_PAGE[path] + '.jpg">')
    content = content.replace('{{vidcode}}', VID_CODE) if path.endswith('.html') else content
    if path.endswith('.html') and 'class="hm-v"' in content and 'hero-video.js' not in content and '</body>' in content:
        content = content.replace('</body>', HERO_VIDEO_TAG + '</body>', 1)
    if path.endswith('.html') and MECHU_PAGE.match(path) and '</body>' in content:
        content = content.replace('</body>', MECHU_TAG + '</body>', 1)   # Mechu, the virtual assistant button (see the Mechu section near the end)
    out = seo_fit(tok(shape(content, path))) if path.endswith('.html') else content
    if path.startswith('bike-service/') and path.endswith('.html'):
        # model pages: the visible breadcrumb is a labelled <nav> that matches their BreadcrumbList (same class, so the styling is unchanged)
        out = re.sub(r'<p class="breadcrumb">(.*?)</p>', r'<nav class="breadcrumb" aria-label="Breadcrumb">\1</nav>', out, count=1, flags=re.S)
    open(full, 'w', encoding='utf-8').write(out)

_pc = json.load(open(os.path.join(ROOT, 'src', 'model-photos.json'), encoding='utf-8'))
POPULAR = ''.join(f'<a href="/bike-service/{k}/">{html.escape(_pc[k]["brand"] + " " + _pc[k]["model"])}</a>' for k in ['honda-activa-6g', 'honda-dio', 'tvs-jupiter', 'hero-splendor-plus', 'bajaj-pulsar-ns160', 'royal-enfield-classic-350', 'ola-electric-s1-pro'] if k in _pc)
GUIDES = [
  ('how-often-to-service-your-bike', 'How often to service your bike'),
  ('doorstep-bike-service-vs-garage', 'Doorstep service or garage: which is better'),
]
GUIDES_TITLE = dict(GUIDES)
GUIDE_LINKS = ' · '.join(f'<a href="/guides/{g}/">{html.escape(t)}</a>' for g, t in GUIDES)
TODAY_NICE = datetime.date.fromisoformat(TODAY).strftime('%-d %B %Y')
def _std_answer():
    g = SITE_DATA['services']['general']
    groups = [re.sub(r'^[A-Z]\.\s*', '', x).replace('&', 'and').lower() for x in g['includes'] if re.match(r'^[A-Z]\.\s', x)]
    n = sum(1 for x in g['includes'] if re.match(r'^\d+\.', x))
    return (f"The {g['name']} ({{{{text:general}}}} for bikes up to 149cc, excluding GST) covers {n} checkpoints across " + ', '.join(groups[:-1]) + f' and {groups[-1]}'
            + '. It includes an engine oil level and condition check, air filter cleaning, spark plug cleaning, brake cleaning and adjustment, clutch and chain adjustment, chain lubrication, and tyre, battery and light checks. Parts and oil above standard grade are quoted first.')
STD_ANSWER = _std_answer()
SAFE_ANSWER = ('Yes. Every visit is done by a Mechanix Pro-certified mechanic: before going live, each mechanic is called and visited by our team, has documents and tools checked, is trained on how we work and completes trial jobs. '
               'You get an itemised quote on WhatsApp before any work, the bike leaves only after you share a one-time code, and every job has a GST invoice and a {{days}}-day service warranty.')
ROAD_ANSWER = ('Yes. A roadside emergency visit ({{text:sos}}, excluding GST) covers breakdown diagnosis, puncture help, battery jump-start, starting problems, fuel-related help, minor on-the-spot repairs and emergency towing support if required. '
               'A puncture at your doorstep is {{text:puncture}}. Send your live location on WhatsApp and we send the nearest available mechanic; no major repair starts without your approval.')
TRUST_LIST = ('<ul class="tick" style="margin:18px 0"><li>{{pincount}} Bengaluru PIN codes served</li><li>Quote first, work after your OK</li>'
              '<li>{{days}}-day service warranty and a GST invoice</li><li>OTP-safe bike handover</li></ul>')
_ADDON_NAMES = {'wash': 'Foam wash', 'chain': 'Chain clean and lube', 'brake': 'Brake tuning', 'tyre': 'Tyre and puncture check', 'battery': 'Battery health test'}
FIX_LIST = ('<ul>' + ''.join(f'<li><b>{html.escape(SITE_DATA["services"][k]["name"])}</b> from {{{{text:{k}}}}}</li>' for k in ('basic', 'general', 'full', 'repair', 'puncture', 'sos') if k in SITE_DATA['services'])
            + ''.join(f'<li>{n}: {_inr(SITE_DATA["addons"][k])}</li>' for k, n in _ADDON_NAMES.items() if k in SITE_DATA['addons'])
            + '<li>Brakes, clutch, chain, battery and starting problems, engine noise or heating, and electric scooters (problem check)</li></ul><p class="tiny muted">Prices are before GST. Work beyond the package is quoted first.</p>')
urls = [('/', '1.0')]
for slug, name, pins, locs, why in AREAS:
    url = f'{SITE}/bike-service-{slug}/'
    title = f'Doorstep Bike Service in {name}, Bengaluru | Mechanix Pro'
    desc = f'Doorstep bike and scooter service in {name} ({pins}) from {{{{text:basic}}}}. Mechanix Pro-certified mechanics, OEM and aftermarket parts, {{{{days}}}}-day warranty. Quote on WhatsApp first.'
    book = f'/book/?area={urllib.parse.quote(name)}'
    faq = [
      (f'Do you come to my home in {name}?', f'Yes. Our mechanics cover {locs} (PIN codes {pins}). We service your bike at home, in your office or society parking, or at the roadside. We take requests 24/7, and you get your quote on WhatsApp before any work starts.'),
      (f'How much is a bike service in {name}?', 'Basic service from {{text:basic}}, Standard from {{text:general}}, Full from {{text:full}} for bikes up to 149cc; 150 to 250cc and 251 to 500cc bikes have their own prices, excluding GST. To hold your slot you pay {{confirmrule}}. Your exact quote comes on WhatsApp, and parts only after your approval.'),
      ('How long does a doorstep service take?', 'Scheduled services are done in the slot you choose, and a basic service can be done in as fast as 2 hours once the mechanic arrives. The time depends on the package and on what the mechanic finds. For a breakdown, send your location on WhatsApp and we send the nearest available mechanic; arrival depends on traffic and location.'),
      ('What is included in a Standard service?', STD_ANSWER),
      ('Is doorstep bike service safe?', SAFE_ANSWER),
      (f'Do you help with breakdowns in {name}?', ROAD_ANSWER),
    ]
    schema = ld_tag({
      "@context": "https://schema.org", "@type": "Service", "name": f"Doorstep bike service in {name}, Bengaluru", "serviceType": "Doorstep bike and scooter service", "url": url,
      "provider": PROVIDER, "areaServed": {"@type": "Place", "name": f"{name}, Bengaluru", "address": {"@type": "PostalAddress", "addressLocality": "Bengaluru", "addressRegion": "Karnataka", "postalCode": pins.split(',')[0].strip(), "addressCountry": "IN"}},
      "offers": offers(('basic', 'general', 'full', 'repair', 'puncture', 'sos'))}) + '\n' + ld_tag({
      "@context": "https://schema.org", "@type": "WebPage", "url": url, "name": title, "isPartOf": {"@id": WEBSITE_ID}, "about": {"@id": BUSINESS_ID}}) + '\n' + ld_tag({
      "@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faq]})
    body = f'''<p class="breadcrumb"><a href="/">Home</a> › Bike service in {name}</p>
<h1 style="font-size:clamp(34px,6vw,52px)">Doorstep bike service in {name}.</h1>
<p class="muted" style="font-size:20px">Mechanix Pro-certified mechanics at your home or office across {locs}, with OEM and aftermarket parts. Get a quote on WhatsApp, and nothing starts without your OK.</p>
<p><a class="btn btn-primary" href="{book}">Build your service</a> <a class="btn btn-wa" href="#" data-wa="{html.escape(name)}">Get a quote on WhatsApp</a></p>
{TRUST_LIST}
<h2>How much is a bike service in {name}?</h2>
<p>A Basic service starts at {{{{text:basic}}}}, Standard at {{{{text:general}}}} and Full at {{{{text:full}}}} for bikes and scooters up to 149cc, excluding GST. A repair or problem check starts at {{{{text:repair}}}}, a puncture at {{{{text:puncture}}}} and a roadside emergency visit at {{{{text:sos}}}}. You see the full quote on WhatsApp before anything starts.</p>
<div class="card">{''.join(f'<div class="price-row"><span>{n}</span><b>{{{{price:{k}}}}}</b></div>' for k, n in PRICES)}</div>
<p class="tiny muted" style="margin-top:8px">Bikes and scooters up to 149cc; 150 to 250cc and 251 to 500cc bikes have their own prices, excluding GST. Pincodes: {pins}. Prices checked on {TODAY_NICE}.</p>
<h2>Why riders in {name} service at home</h2>
<figure style="margin:0 0 16px;max-width:360px"><img src="/assets/img/stories/doorstep-service-p.webp" width="480" height="630" loading="lazy" decoding="async" alt="A Mechanix Pro mechanic servicing a bike at the owner's doorstep" style="width:100%;height:auto;border-radius:16px"></figure>
<p>{why} Instead of losing half a day at a garage, a Mechanix Pro mechanic services your bike where it is parked, and a basic service can be done in as fast as 2 hours once the mechanic arrives.</p>
<h2>What we fix in {name}</h2>
{FIX_LIST}
<h2>Popular bikes we service in {name}</h2>
<p class="areas">{POPULAR}</p>
<h2>Other areas we serve</h2>
<p class="areas">{''.join(f'<a href="/bike-service-{s2}/">{n2}</a>' for s2, n2, *_ in AREAS if s2 != slug)}</p>
<h2>How it works</h2>
<ol><li>Build your service on the website and send it on WhatsApp.</li><li>Our expert checks what is needed, confirms if it can be done at home, and sends your quote.</li><li>You approve, we lock your slot ({{{{confirmrule}}}}), and the mechanic arrives.</li></ol>
<h2>Questions from {name} riders</h2>
{''.join(f'<details><summary>{html.escape(q)}</summary><p>{html.escape(a)}</p></details>' for q, a in faq)}
<p class="tiny muted" style="margin-top:24px">Helpful reads: {GUIDE_LINKS}. See all <a href="/services/">service prices</a> and <a href="/roadside/">roadside help</a>.</p>
<div class="final" style="margin-top:32px"><h2>Book a service in {name}.</h2><p>Takes under a minute.</p><a class="btn btn-primary" href="{book}">Build your service</a></div>
'''
    write(f'bike-service-{slug}/index.html', HEAD.format(title=html.escape(title), desc=html.escape(desc), url=url, site=SITE, schema=schema, scripts=LEGAL_JS, body='', nav=NAV, main='page') + body + foot())
    urls.append((f'/bike-service-{slug}/', '0.8'))

LEGAL = {
 'privacy': ('Privacy Policy', 'How Mechanix Pro collects, uses and protects your personal data.', '''
<p class="muted">Last updated: [pdate]. This policy follows India's Digital Personal Data Protection Act, 2023.</p>
<h2>Who we are</h2><p>Mechanix Pro is operated by [Registered business name], [registered address], Bengaluru, Karnataka ("we", "us").</p>
<h2>What we collect</h2><ul><li>Name and mobile number; email if you give it.</li><li>On the Fleets and delivery riders and Apartments and offices pages only, a sales tool (Apollo) may recognise which business a visitor comes from, so we can offer them a fleet or society service. It is not used on booking pages.</li><li>Website analytics and advertising tags (Google and Meta) record which pages and ads brought you here and whether you sent a request. They do not receive your name, number or email.</li><li>Your location (a map pin and nearest area) only if you tap "Use my current location". You can remove it before sending.</li><li>Service details: area or address, bike brand, model, nickname and registration number, the service you choose, photos taken during inspection.</li><li>WhatsApp messages you send us about your booking, and your replies to rating and feedback requests.</li><li>If you apply to join our network as a garage or mechanic: your name, mobile number, garage name, area or address, the vehicles you work on and any note you add. We use this only to contact you about joining.</li><li>Payment status from our payment provider (Razorpay or Cashfree Payments). We never see or store your card or UPI PIN.</li><li>Basic technical data (device, browser, approximate location from IP) for security and to prevent misuse.</li></ul>
<h2>Why we use it</h2><p>To confirm and deliver your service, send booking updates and reminders on WhatsApp (only if you agree), process payments, give warranty support, prevent fraud and meet tax law. With your consent we may send offers; you can stop them anytime by replying STOP.</p>
<h2>Automated replies</h2><p>Some WhatsApp replies are written by an AI assistant trained on our services and prices. A team member reviews conversations and you can ask for a person at any time.</p>
<h2>Who we share it with</h2><p>Only as needed: the mechanic assigned to your job; the partner workshop that repairs your vehicle (see below); service providers who process data for us — Supabase (database), Cloudflare (hosting and security), Meta and AiSensy (WhatsApp messaging), Resend (email), Razorpay and Cashfree Payments (payments), Anthropic (AI replies), Google (analytics, if enabled); and authorities where the law requires. We do not sell your data.</p><h2>Partner workshops</h2><p>When your vehicle goes to a partner workshop, we share your first name and mobile number with that workshop so it can call you about the repair. The workshop sees them only while your job is open and may not use them for anything else. We never share your address or email with the workshop. The mechanic who collects your vehicle receives the pickup address for that job, only while the job is open. We never share your email with them.</p><h2>Our partner Axlio</h2><p>Spare parts for your job are sourced from our partner Axlio, which is run separately from Mechanix Pro. We share the vehicle and part details with Axlio to source parts. We share your name, number or address with Axlio only where it is needed to deliver a part to you. If you visit axlio.in or use its services, Axlio's own privacy policy applies, not ours.</p>
<h2>How long we keep it</h2><p>Booking records and invoices for 8 years (tax law). Leads that do not become bookings are deleted or anonymised after 12 months. Chat logs for up to 24 months. Photos of your bike taken at pickup and return, 12 months.</p>
<h2>Cookies and local storage</h2><p>Our site saves your service build and small preferences (such as closing a banner) on your own device so the site works smoothly. Analytics and advertising tags are described above. You can clear this data in your browser settings at any time.</p><h2>Children</h2><p>Our services are for vehicle owners aged 18 and over. We do not knowingly collect data from children.</p><h2>Security</h2><p>Encrypted connections, access limited by role, bot and attack protection by Cloudflare, and audit logs of staff actions.</p>
<h2>Your rights</h2><p>Under the Digital Personal Data Protection Act, 2023 you can ask to access, correct, update or delete your data, withdraw consent (withdrawing does not affect what we did before), and nominate another person to exercise these rights for you if you cannot. Write to our Grievance Officer below and we will respond within the time set by law. If you are not satisfied, you may complain to the Data Protection Board of India.</p><h2>Changes to this policy</h2><p>If we change this policy we will update the date above. For material changes we will tell you on the website or on WhatsApp.</p>
<h2>Grievance Officer</h2><p>[Name], [Registered business name], [address]. Email: hello@mechanixpro.in</p>'''),
 'terms': ('Terms & Conditions', 'Terms for booking and using Mechanix Pro doorstep bike services.', '''
<p class="muted">Last updated: [date]. Draft — to be reviewed by a lawyer before launch.</p>
<h2>1. Service</h2><p>Mechanix Pro, operated by [Registered business name] (GSTIN [GSTIN]), provides two-wheeler service and repair at your location in our service areas in Bengaluru, through trained mechanics from our partner workshops.</p>
<h2>2. Booking</h2><p>You can request a booking on our website or WhatsApp. A booking is confirmed when you pay the confirmation fee and we confirm your slot. The confirmation fee is a small amount, {{confirmrange}} depending on your vehicle's engine size ({{confirmtiers}}), shown before you pay. It is adjusted in your final bill if you go ahead with the service.</p>
<h2>2A. Visiting charge</h2><p>A visiting charge of {{visitcharge}} applies to any doorstep visit. It covers the technician's travel and time to your place. The confirmation fee is not the visiting charge: it confirms your slot. If, after a technician has been assigned, you decline to continue with the service or the quote, the {{visitcharge}} visiting charge is payable, and the confirmation fee you have already paid counts towards it. If you go ahead with the service, no visiting charge is added to your bill. On your first booking with us, the visiting charge is waived and your confirmation fee follows the cancellation rules.</p>
<h2>3. Prices and extra work</h2><p>Listed prices are before GST (18% GST is added on your invoice) and cover the labour and items described for each package. Parts are OEM or aftermarket, sourced from our partner Axlio, and each part is labelled in your quote so you can choose. Parts, oil above standard grade and work outside the package are charged only after you approve an itemised estimate. Packages are priced by engine size (up to 149cc, 150 to 250cc and 251 to 500cc). Engine oil is replaced in Full service for bikes up to 250cc, and in Standard and Full service for 251 to 500cc. Air and oil filters are checked, and replacing them is not included. Minor repairs are limited to basic adjustments and small fixes. Pickup and drop is free in our serviceable area.</p>
<h2>4. Payment</h2><p>The confirmation fee and final payments are made through Razorpay or Cashfree Payments (UPI, cards, wallets, net banking) or as agreed with us. Invoices show GST separately.</p>
<h2>5. Cancellation</h2><p>See our <a href="/refund-policy/">Refund & Cancellation Policy</a>.</p>
<h2>6. Vehicle handover</h2><p>If your bike must go to a workshop, it goes to a Mechanix Pro Certified garage, pickup and drop is free in our serviceable area, and the repair is quoted first and starts only after you approve. The bike leaves only after you share a one-time code with the mechanic, and returns the same way. The partner workshop may call you about the job, and it never receives your address or email. The mechanic photographs the bike (front, back and both sides) at pickup and again at return, so there is a record of its condition; we keep these photos for 12 months. Please remove valuables. Keep your registration and insurance documents valid.</p>
<h2>7. Warranty</h2><p><b>Service warranty:</b> Our service work is covered for {{days}} days from the service date. If the same work fails in that time, we redo it free. We call this the Redo Promise. Ask for a redo from your private tracking page, or message us with your booking ID. We review each request and arrange the redo with you, and the partner who did the work must redo it within 3 working days of approval.</p><p><b>Parts warranty:</b> parts carry a limited warranty on the terms of the part's manufacturer or supplier, which we show on your quote or invoice. We do not give a separate warranty on parts beyond those terms.</p><p><b>Genuine Parts Promise:</b> every part on your quote and invoice is marked Genuine (from the maker's authorised channel) or Equivalent (equivalent quality), so you can see which you are paying for. We never charge for a new part and fit a used one.</p><p><b>Mechanix Shield:</b> if your vehicle is damaged while it is in our care, Mechanix Pro pays up to Rs 5,000 per job for a valid claim. Report it from your private tracking page within 48 hours of delivery. We check it against the photos taken at pickup and delivery. It does not cover damage already shown in the pickup photos, normal wear, normal parts failure, or loss caused by the customer. Mechanix Shield is a promise by the company, not an insurance policy.</p><p><b>Not covered:</b> accidents, misuse, normal wear, damage from work done by others after our service, and parts you supplied yourself.</p>
<h2>7A. Parts and our partner Axlio</h2><p>Spare parts for your job are sourced from our partner Axlio (run separately from Mechanix Pro). Parts are OEM or aftermarket and are labelled as such in your quote. You approve the parts and the price before we fit them. Axlio's own website and car services are Axlio's, with their own prices, terms and policies; we are not responsible for them.</p><h2>7B. Roadside help</h2><p>Roadside help is for bikes and scooters in our service areas in Bengaluru. We send the nearest available mechanic, but arrival times depend on traffic and location and are not guaranteed. The roadside visit charge is shown before the visit. Work beyond the visit is quoted first. We cannot attend if the location is unsafe.</p><h2>7C. Availability and offers</h2><p>We take requests 24/7. Slots, mechanics and roadside response depend on availability. Any festive or promotional offer applies only on the terms and dates shown with that offer, and ends when it says so.</p><h2>8. Your responsibilities</h2><p>Give accurate details, provide safe access to the vehicle, and be reachable during your slot. Abuse towards our staff may lead to cancellation.</p>
<h2>9. Liability</h2><p>We are liable for loss or damage caused by our negligence during service, up to the invoice value of that booking, except where the law does not allow such a limit. We are not liable for pre-existing defects or normal wear.</p>
<h2>10. Law</h2><p>These terms are governed by Indian law. Courts in Bengaluru, Karnataka have jurisdiction.</p>
<h2>11. Contact</h2><p>hello@mechanixpro.in · <span data-phone>+91 83106 21498</span></p>'''),
 'refund-policy': ('Refund & Cancellation Policy', 'How cancellations and refunds work for Mechanix Pro bookings.', '''
<p class="muted">Last updated: [date].</p>
<h2>Cancelling a booking</h2><ul><li><b>More than 2 hours before your slot:</b> free. Your confirmation fee is refunded in full.</li><li><b>Less than 2 hours before, or after the mechanic has left:</b> the confirmation fee covers the visit and is not refunded.</li><li><b>Emergency (SOS) visits:</b> cancellable free until a mechanic is assigned.</li></ul>
<h2>Visiting charge</h2><p>A visiting charge of {{visitcharge}} applies to any doorstep visit. It covers the technician's travel and time to your place. The confirmation fee is separate: it confirms your slot. If, once a technician has been assigned, you decline to continue with the service or the quote, the {{visitcharge}} visiting charge is payable and the confirmation fee you have already paid counts towards it. If you go ahead with the service, no visiting charge is added to your bill. On your first booking with us, the visiting charge is waived and your confirmation fee follows the cancellation rules.</p>
<h2>If we cancel</h2><p>If we cannot reach you in your slot, we offer another slot or a full refund — your choice.</p>
<h2>Service issues</h2><p>If something we fixed fails within {{days}} days, we redo that work free (the Redo Promise: ask from your tracking page or message us with your booking ID). If we cannot fix it, we refund the charge for that item. Parts are covered by the limited warranty of the part's manufacturer or supplier, as shown on your invoice.</p>
<h2>How refunds are paid</h2><p>Refunds go to your original payment method, through whichever of Razorpay or Cashfree Payments took your payment, within 5–7 working days of approval.</p>
<h2>Contact</h2><p>Write to hello@mechanixpro.in or message us on WhatsApp with your booking reference.</p>'''),
 'contact': ('Contact Mechanix Pro', 'Contact Mechanix Pro for bookings, support and partnerships in Bengaluru. Call, WhatsApp or email us, and find our address and company details.', '''
<p class="muted" style="font-size:20px">Fastest: message us on WhatsApp. We are open 24/7.</p>
<p><a class="btn btn-wa" href="#" data-wa="Contact">Chat on WhatsApp</a></p>
<div class="card" style="margin-top:20px"><div class="price-row"><span>Phone</span><b data-phone>+91 83106 21498</b></div><div class="price-row"><span>Email</span><b>hello@mechanixpro.in</b></div><div class="price-row"><span>Areas</span><b>All of Bengaluru (560001 to 560110)</b></div></div>
<!--FINDUS-->
<h2>Garage partners</h2><p>Run a two-wheeler workshop in Bengaluru and want more jobs? Email us with your garage name, area and number of mechanics.</p>
<p class="tiny muted">[Registered business name], [registered address], Bengaluru, Karnataka. GSTIN [GSTIN].</p>'''),
}
def brand_chips():
    src = open(os.path.join(ROOT, 'assets', 'js', 'bikes.js'), encoding='utf-8').read()
    names = [n for n in re.findall(r"^  '([^']+)': \[", src, flags=re.M) if n != 'Other']
    return ''.join(f'<a href="/book/?brand={urllib.parse.quote(n, safe="")}">{html.escape(n)}</a>' for n in names)

def credits_html():
    rows = []
    mp = os.path.join(ROOT, 'src', 'model-photos.json')
    if os.path.exists(mp):
        for c in json.load(open(mp, encoding='utf-8')).values():
            rows.append(f'<li>{html.escape(c["brand"])} {html.escape(c["model"])}: "{html.escape(c["title"])}" by {html.escape(c["author"])}, <a href="{html.escape(c["license_url"])}" rel="noopener">{html.escape(c["license"])}</a>, <a href="{html.escape(c["source"])}" rel="noopener">source on Wikimedia Commons</a></li>')
    pp = os.path.join(ROOT, 'src', 'part-photos.json')
    if os.path.exists(pp):
        for c in json.load(open(pp, encoding='utf-8')).values():
            rows.append(f'<li>{html.escape(c["caption"])}: "{html.escape(c["title"])}" by {html.escape(c["author"])}, <a href="{html.escape(c["license_url"])}" rel="noopener">{html.escape(c["license"])}</a>, <a href="{html.escape(c["source"])}" rel="noopener">source on Wikimedia Commons</a></li>')
    return ('<h2 id="credits">Photo and image credits</h2><p>Bike and part photos come from the Wikimedia Commons community and are used under their free licences, listed below. They show example bikes, not our customers. Brand and model names belong to their owners.</p><p>PIN code locations on the booking form: map data &copy; <a href="https://www.openstreetmap.org/copyright" rel="noopener">OpenStreetMap contributors</a> (ODbL); PIN codes and area names: India Post directory. Illustration on the How it works page: <a href="http://www.freepik.com" rel="noopener">Designed by macrovector / Freepik</a>. Oil change photo on the Services page: <a href="https://www.vecteezy.com" rel="noopener">Vecteezy</a>.</p><ul>' + ''.join(rows) + '</ul>')

LEGAL = {k: (t, d, company_fill(body)) for k, (t, d, body) in LEGAL.items()}
LEGAL['terms'] = (LEGAL['terms'][0], LEGAL['terms'][1], LEGAL['terms'][2] + credits_html())
def findus_html():
    addr = ', '.join(COMPANY['addressLines']) + f", {COMPANY['city']}, {COMPANY['state']} {COMPANY['pincode']}"
    q = urllib.parse.quote(addr, safe='')
    return (f'<section id="findus"><h2>Find us.</h2><p>{html.escape(addr)}</p>'
            f'<div class="gmap" data-gmap-embed data-q="{html.escape(addr)}" data-title="Map of the Mechanix Pro office"></div>'
            f'<p><a class="btn btn-ghost" href="https://www.google.com/maps/search/?api=1&amp;query={q}" target="_blank" rel="noopener">Get directions in Google Maps</a></p></section>')
for slug, (title, desc, body) in LEGAL.items():
    url = f'{SITE}/{slug}/'
    write(f'{slug}/index.html', HEAD.format(title=html.escape(title + ' | Mechanix Pro'), desc=html.escape(desc), url=url, site=SITE, schema='', scripts=LEGAL_JS + ('<script src="/assets/js/gmaps.js" defer></script>' if slug == 'contact' else ''), body='', nav=NAV, main='page') + f'<h1 style="font-size:40px">{title}</h1>\n' + body.replace('<!--FINDUS-->', findus_html()) + foot())
    urls.append((f'/{slug}/', '0.3'))

# Unsubscribe page: linked from marketing emails, kept out of search results and the sitemap.
_ub = HEAD.format(title='Unsubscribe from offer emails | Mechanix Pro', desc='Stop offer emails from Mechanix Pro.', url=f'{SITE}/unsubscribe/', site=SITE, schema='', scripts='<script src="/assets/js/unsub.js" defer></script>', body='', nav=NAV, main='page')
_ub = _ub.replace('</title>', '</title><meta name="robots" content="noindex,nofollow">', 1)
write('unsubscribe/index.html', _ub + '<h1 style="font-size:40px">Unsubscribe from offer emails</h1>\n<p class="muted" style="font-size:18px">Tap the button to stop offer emails from Mechanix Pro. Updates about a booking you made will still reach you.</p>\n<p><button class="btn btn-primary" type="button" id="unsubGo">Stop offer emails</button></p><p role="status" id="unsubMsg" class="small"></p>' + foot(dock=False))

# ---- Model pages: one per photographed model, with content that differs by type, engine class and price ----
def load_bikes():
    src = open(os.path.join(ROOT, 'assets', 'js', 'bikes.js'), encoding='utf-8').read()
    out = []
    for brand, rows in re.findall(r"^  '([^']+)': \[(.*)\],?$", src, flags=re.M):
        for name, t, big in re.findall(r"\['([^']+)', '([mse])', (\d)\]", rows):
            out.append((brand, name, t, big == '1'))
    return out
def model_slug(brand, name):
    return re.sub(r'[^a-z0-9]+', '-', (brand + ' ' + name).lower()).strip('-')
KIND = {
  'm': ('motorcycle', 'Chain clean, lube and adjust, brake pads, clutch and throttle cable play, spark plug and air filter.',
        ['Chain noise or a loose chain', 'Weak or noisy brakes', 'Hard starting or rough idle', 'Clutch that slips or feels heavy'],
        'Most services take 60 to 90 minutes at your doorstep.'),
  's': ('scooter', 'Engine oil and gear oil, air filter, CVT belt and roller check, brake shoes, battery and tyre pressure.',
        ['Weak pickup or a belt that slips', 'Spongy or noisy brakes', 'Slow or no self-start', 'Vibration at low speed'],
        'Most services take 60 to 75 minutes at your doorstep.'),
  'e': ('electric scooter', 'There is no engine oil to change. We check battery health and connectors, brakes, tyres, suspension, lights and charging behaviour.',
        ['Range lower than before', 'Charging that stops early or is slow', 'Brakes that feel weak', 'Warning lights or unexpected power cuts'],
        'A problem check usually takes 45 to 60 minutes at your doorstep.'),
}
by_brand = {}
model_pages = []
photo_credits = json.load(open(os.path.join(ROOT, 'src', 'model-photos.json'), encoding='utf-8'))
for brand, name, t, big in load_bikes():
    slug = model_slug(brand, name)
    if slug not in photo_credits: continue
    c = photo_credits[slug]; full = f'{brand} {name}'; kind, checks, problems, timing = KIND[t]
    by_brand.setdefault(brand, []).append((slug, name))
    url = f'{SITE}/bike-service/{slug}/'
    first = 'repair' if t == 'e' else 'basic'
    first_name = 'Repair or problem check' if t == 'e' else 'Basic service'
    surcharge = ' This bike is usually 150cc or more, so its 150 to 250cc or 251 to 500cc prices on our Services page apply.' if big else ''
    title = f'{full} Service at Home in Bengaluru | Mechanix Pro'
    desc = f'Doorstep {full} {"problem check" if t == "e" else "service"} in Bengaluru, from {{{{text:{first}}}}}. Mechanix Pro certified mechanics, OEM and aftermarket parts, {{{{days}}}}-day warranty. Quote on WhatsApp first.'
    book = f'/book/?brand={urllib.parse.quote(brand, safe="")}&amp;model={urllib.parse.quote(name, safe="")}'
    faq = [
      (f'How much does a {full} {"problem check" if t == "e" else "service"} cost in Bengaluru?', ('A problem check starts from {{text:repair}}' if t == 'e' else 'Basic service from {{text:basic}}, Standard from {{text:general}} and Full from {{text:full}}') + ', excluding GST.' + (' This bike is usually 150cc or more, so its 150 to 250cc or 251 to 500cc prices on the Services page apply.' if big and t != 'e' else '') + ' Your exact quote comes on WhatsApp before any work starts.'),
      (f'Can you service my {full} at home?', f'Yes. A Mechanix Pro certified mechanic comes to your home or office in Bengaluru. {timing}'),
      ('Is there a warranty on the work?', 'Yes, {{days}} days on the work, with OEM and aftermarket parts.'),
      ('Do I pay before the work starts?', 'You approve the quote first. To hold your slot you pay {{confirmrule}}.'),
    ]
    # FAQPage, a 2-level BreadcrumbList (Home > this page), the Service (provider = the one business node, four Offers before GST) and the WebPage that is part of the site and about that Service.
    svc_id = url + '#service'
    schema = (ld_tag(faq_ld(faq)) + crumbs((full, f'/bike-service/{slug}/'))
              + page_ld(service_node(f"{full} service at home in Bengaluru", url, "Doorstep bike and scooter service", ('basic', 'general', 'full', 'repair'), **{"@id": svc_id, "description": "Prices are for bikes and scooters up to 149cc and exclude GST; 150 to 250cc and 251 to 500cc bikes have their own prices."}),
                        {"@type": "WebPage", "@id": url + '#webpage', "url": url, "name": f"{full} service at home in Bengaluru", "isPartOf": {"@id": WEBSITE_ID}, "about": {"@id": svc_id}}))
    price_rows = ''.join(f'<div class="price-row"><span>{n}</span><b>{{{{price:{k}}}}}</b></div>' for k, n in PRICES if k in ('basic', 'general', 'full', 'repair'))
    body = f'''<p class="breadcrumb"><a href="/">Home</a> › {html.escape(full)}</p>
<h1 style="font-size:clamp(32px,6vw,50px)">{html.escape(full)} service at your doorstep in Bengaluru.</h1>
<p class="muted" style="font-size:20px">A Mechanix Pro certified mechanic comes to your home or office for your {html.escape(full)}, a {kind}. Quote on WhatsApp first, and nothing starts without your OK.</p>
<figure class="model-fig"><img src="/assets/img/models/{slug}.webp" width="600" height="420" decoding="async" alt="{html.escape(full)} {kind} (example photo)"><figcaption class="tiny muted">Example photo: "{html.escape(c['title'])}" by {html.escape(c['author'])}, <a href="{html.escape(c['license_url'])}" rel="noopener">{html.escape(c['license'])}</a>, <a href="{html.escape(c['source'])}" rel="noopener">source</a>. It shows an example bike, not a customer's.</figcaption></figure>
<p><a class="btn btn-primary" href="{book}">Build your service for this bike</a> <a class="btn btn-wa" href="#" data-wa="Bengaluru" data-wa-text="Hi Mechanix Pro, I need a quote for my {html.escape(full)}.">Get a quote on WhatsApp</a></p>
<h2>What we check on a {html.escape(full)}</h2>
<p>{checks} {timing}</p>
<h2>Common {kind} problems we fix</h2>
<ul>{''.join(f'<li>{html.escape(x)}</li>' for x in problems)}</ul>
<h2>Prices for your {html.escape(name)}</h2>
<div class="card">{price_rows}</div>
<p class="tiny muted" style="margin-top:8px">Starting from {{{{text:{first}}}}} for the {first_name}, excluding GST.{surcharge} Your exact quote comes on WhatsApp.</p>
<h2>How it works</h2>
<ol><li>Build your service and send it on WhatsApp.</li><li>Our expert checks what is needed and sends your quote.</li><li>You approve, we confirm your slot, and the mechanic arrives. You pay {{{{confirmrule}}}}.</li></ol>
<h2>Questions about servicing a {html.escape(full)}</h2>
{''.join(f'<details><summary>{html.escape(q)}</summary><p>{html.escape(a)}</p></details>' for q, a in faq)}
<h2>Other {html.escape(brand)} models we service</h2>
<p class="areas">{{{{OTHERS:{html.escape(brand)}:{slug}}}}}</p>
<h2>Where we service in Bengaluru</h2>
<p class="areas">{ALL_AREA_LINKS}</p>
<p class="tiny muted" style="margin-top:24px">Helpful reads: {GUIDE_LINKS}. See all <a href="/services/">service prices</a>.</p>
<div class="final" style="margin-top:32px"><h2>Book a service for your {html.escape(name)}.</h2><p>Takes under a minute.</p><a class="btn btn-primary" href="{book}">Build your service</a></div>
'''
    write(f'bike-service/{slug}/index.html', HEAD.format(title=html.escape(title), desc=html.escape(desc), url=url, site=SITE, schema=schema, scripts=LEGAL_JS, body='', nav=NAV, main='page') + body + foot())
    urls.append((f'/bike-service/{slug}/', '0.6'))
    model_pages.append(slug)
for _slug in model_pages:
    _path = os.path.join(ROOT, 'bike-service', _slug, 'index.html'); _pg = open(_path, encoding='utf-8').read()
    def _others(m):
        brand = html.unescape(m.group(1)); same = [(sl, nm) for sl, nm in by_brand.get(brand, []) if sl != m.group(2)]  # every sibling model, so no model page is an orphan
        return ''.join(f'<a href="/bike-service/{sl}/">{html.escape(brand + " " + nm)}</a>' for sl, nm in same) or '<a href="/book/">Choose your model</a>'
    open(_path, 'w', encoding='utf-8').write(re.sub(r'\{\{OTHERS:(.*?):([a-z0-9-]+)\}\}', _others, _pg))

# ---- Guides: plain answers to the questions people search before they book. Only true, general statements; the owner's manual always wins. ----
GUIDE_PAGES = {
 'how-often-to-service-your-bike': ('How Often to Service Your Bike or Scooter in Bengaluru | Mechanix Pro',
   'How often a bike or scooter needs a service, the signs it needs one sooner, and what changes for an electric scooter. Plain advice for Bengaluru riders.',
   'How often should you service your bike or scooter?',
   'The honest answer is: as often as your owner\'s manual says, and sooner if your riding is hard on the bike. Here is how to think about it in Bengaluru.',
   [('Start with the owner\'s manual', '<p>Every maker publishes a service schedule, usually by kilometres or by months, whichever comes first. Many commuter bikes and scooters ask for a service every few thousand kilometres or every few months. The exact number depends on your model, so check the manual or the service booklet and follow it.</p>'),
    ('Why Bengaluru riding can need more care', '<p>Stop-start traffic, long idling at signals, potholes and the monsoon all add wear that the kilometre count does not show. A bike that does short, crowded trips every day can need attention earlier than one that cruises on open roads.</p>'),
    ('Signs your bike needs a service sooner', '<ul><li>Brakes that feel soft, noisy or slow to bite</li><li>A chain that is loose, noisy or dry</li><li>Hard starting, a rough idle or weaker pickup</li><li>A clutch that slips or feels heavy</li><li>Engine oil that is dark, low or past its due date</li><li>A battery that struggles on the self-start</li></ul><p>If you notice any of these, get the bike checked rather than waiting for the next due date.</p>'),
    ('Electric scooters and bikes', '<p>An electric scooter has no engine oil to change, but it still needs regular checks: brakes, tyres, suspension, lights, battery health and connectors, and how it charges. If the range drops or charging stops early, have it looked at.</p>'),
    ('What a service usually covers', '<p>Our packages are listed with their prices on the <a href="/services/">service prices</a> page. You confirm your slot with a small confirmation fee that is adjusted in your final bill, then approve an itemised quote before any work starts.</p>')],
   [('How often should I service my bike?', 'Follow the schedule in your owner\'s manual, which is usually by kilometres or months, whichever comes first. Service sooner if the brakes, chain, clutch or starting feel off.'),
    ('Do electric scooters need servicing?', 'Yes. There is no engine oil, but brakes, tyres, suspension, lights, battery health and charging still need regular checks.'),
    ('Can a mechanic service my bike at home in Bengaluru?', 'Yes. A Mechanix Pro certified mechanic comes to your home or office. You get a quote on WhatsApp first and approve it before any work starts.')]),
 'doorstep-bike-service-vs-garage': ('Doorstep Bike Service or Garage: Which Is Better? | Mechanix Pro',
   'Doorstep bike service or a garage visit? A fair comparison of time, price clarity, warranty and what can and cannot be done at home in Bengaluru.',
   'Doorstep bike service or a garage: which is better?',
   'Both have a place. This is a fair look at what each is good at, so you can choose for your bike and your day.',
   [('Time and effort', '<p>A garage visit usually means riding in, waiting or arranging a ride home, and collecting the bike later. A doorstep service happens where the bike is parked, at home or at your office, usually in 60 to 90 minutes, so you lose far less of your day.</p>'),
    ('Knowing the price first', '<p>With Mechanix Pro you get a quote on WhatsApp before anything starts, and parts are added only after you approve. Whatever you choose, ask for the price in writing before the work begins.</p>'),
    ('Parts and warranty', '<p>We use OEM and aftermarket parts and give a {{days}}-day warranty on the work. Ask any garage the same two questions: which parts will be used, and what is guaranteed.</p>'),
    ('What a garage can still do better', '<p>Some jobs need a lift, special tools or a longer stay, such as major engine work. If a job cannot be done properly at your doorstep, we tell you before starting, and you can then take it to a workshop.</p>'),
    ('Which should you pick?', '<p>For regular services, brakes, chain care, oil changes and routine checks, doorstep service saves time. For a major repair, a workshop may be the right place. When in doubt, send us your bike\'s problem on WhatsApp and we will say honestly what can be done at home.</p>')],
   [('Is doorstep bike service as good as a garage?', 'For routine services and common checks, yes, when the mechanic is certified and uses proper parts. For major engine work, a workshop may be the better place, and we say so before starting.'),
    ('Do I pay before the work?', 'You approve the quote first. To hold your slot you pay {{confirmrule}}.'),
    ('Which areas do you cover?', 'We service across Bengaluru. See the list of areas and PIN codes on our areas page.')]),
}
for gslug, (gtitle, gdesc, gh1, glead, gsecs, gfaq) in GUIDE_PAGES.items():
    gurl = f'{SITE}/guides/{gslug}/'
    gschema = '<script type="application/ld+json">' + json.dumps({"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in gfaq]}, ensure_ascii=False) + '</script>\n<script type="application/ld+json">' + json.dumps({"@context": "https://schema.org", "@type": "Article", "headline": gh1, "description": gdesc, "mainEntityOfPage": gurl, "image": f"{SITE}/assets/img/og.png", **({"datePublished": GUIDE_PUBLISHED[gslug]} if gslug in GUIDE_PUBLISHED else {}), "author": {"@type": "Organization", "@id": BUSINESS_ID, "name": "Mechanix Pro"}, "publisher": ARTICLE_PUBLISHER}, ensure_ascii=False) + '</script>'
    gbody = f"""<p class="breadcrumb"><a href="/">Home</a> › Guides › {html.escape(GUIDES_TITLE[gslug])}</p>
<h1 style="font-size:clamp(32px,6vw,50px)">{html.escape(gh1)}</h1>
<p class="muted" style="font-size:20px">{html.escape(glead)}</p>
{''.join(f'<h2>{html.escape(h)}</h2>{b}' for h, b in gsecs)}
<h2>Common questions</h2>
{''.join(f'<details><summary>{html.escape(q)}</summary><p>{html.escape(a)}</p></details>' for q, a in gfaq)}
<p class="tiny muted" style="margin-top:24px">More: {GUIDE_LINKS} · <a href="/areas/">Areas we serve</a> · <a href="/services/">Service prices</a></p>
<div class="final" style="margin-top:32px"><h2>Want a mechanic to look at your bike?</h2><p>Get a quote on WhatsApp first. Nothing starts without your OK.</p><a class="btn btn-wa" href="#" data-wa="Bengaluru">Get a quote on WhatsApp</a> <a class="btn btn-primary" href="/book/">Build your service</a></div>
"""
    write(f'guides/{gslug}/index.html', HEAD.format(title=html.escape(gtitle), desc=html.escape(gdesc), url=gurl, site=SITE, schema=gschema, scripts=LEGAL_JS, body='', nav=NAV, main='page') + gbody + foot())
    urls.append((f'/guides/{gslug}/', '0.6'))

# ---- Fleet and societies pages: group requests that open WhatsApp with a ready message ----
GROUP = {
 'fleet': ('Bike Fleet and Delivery Rider Service in Bengaluru | Mechanix Pro', 'Regular doorstep service for delivery riders and small bike fleets in Bengaluru. One quote for the whole fleet, work at your parking, OEM and aftermarket parts. Quote on WhatsApp.', 'Service for delivery riders and small fleets.',
   'Keep every bike on the road. We service a group of bikes at your hub or parking, one visit at a time, and send one quote for the whole fleet.',
   ['One quote for all bikes, shown before any work starts', 'Servicing at your parking or hub, so riders lose less time', 'A service record for every bike, kept by registration number', 'Mechanix Pro certified mechanics and OEM and aftermarket parts', '{{days}}-day warranty on the work'],
   'Hi Mechanix Pro, I run a bike fleet and need a fleet service quote. Number of bikes: __. Area: __.', 'Get a fleet quote on WhatsApp'),
 'societies': ('Bike Service for Apartments and Offices in Bengaluru | Mechanix Pro', 'Doorstep bike service days for apartment societies and office parking in Bengaluru. Many bikes in one visit, a group quote on WhatsApp, work starts only after approval.', 'Service days for apartments and offices.',
   'Made for gated communities. Gather a few bikes and we come to your society or office parking. Residents and staff book on the same day, so it is easier for everyone.',
   ['A set service day in your parking area', 'Each owner gets their own quote and approves for their own bike', 'Group visits mean quicker slots', 'Mechanix Pro certified mechanics and OEM and aftermarket parts', '{{days}}-day warranty on the work'],
   'Hi Mechanix Pro, I would like a bike service day at our apartment or office. Society or office name: __. Area: __. Approximate bikes: __.', 'Plan a service day on WhatsApp'),
}
GROUP_LD = {'fleet': ('Fleets and delivery riders', 'Bike service for fleets and delivery riders'), 'societies': ('Apartments and offices', 'Bike service days for apartments and offices')}
for slug, (title, desc, h1, lead, points, msg, cta) in GROUP.items():
    url = f'{SITE}/{slug}/'
    body = f'''<h1 style="font-size:clamp(32px,6vw,50px)">{h1}</h1>
<p class="muted" style="font-size:20px">{lead}</p>
<p><a class="btn btn-wa" href="#" data-wa="Bengaluru" data-wa-text="{html.escape(msg)}">{cta}</a></p>
{VID_HEADS.get(slug, "")}
<h2>What you get</h2>
<ul>{''.join(f'<li>{p}</li>' for p in points)}</ul>
<h2>Prices</h2>
<div class="card">{''.join(f'<div class="price-row"><span>{n}</span><b>{{{{price:{k}}}}}</b></div>' for k, n in PRICES if k in ('basic', 'general', 'full', 'repair'))}</div>
<p class="tiny muted" style="margin-top:8px">Per bike, up to 149cc; 150 to 250cc and 251 to 500cc bikes have their own prices, excluding GST. Group quotes are confirmed on WhatsApp.</p>
<h2>How it works</h2>
<ol><li>Message us the number of bikes and your location.</li><li>We reply with a group quote and a service day.</li><li>Each owner approves, and the mechanics arrive on the day.</li></ol>
'''
    _gname, _gtype = GROUP_LD[slug]
    _gld = crumbs((_gname, f'/{slug}/')) + page_ld(service_node(_gname, url, _gtype, description=_unesc(re.sub('<[^>]+>', '', lead))))
    write(f'{slug}/index.html', HEAD.format(title=html.escape(title), desc=html.escape(desc), url=url, site=SITE, schema=_gld, scripts=LEGAL_JS, body='', nav=NAV, main='page') + body + foot())
    urls.append((f'/{slug}/', '0.6'))

# ---- /our-process/: how a booking is kept safe, step by step (W3). Own block; source in src/our-process.html ----
def _build_our_process():
    _t = 'How we keep your bike safe | Mechanix Pro'
    _d = 'Nine steps from booking to delivery: one-time code at the door, itemised quote you approve, photos, online payment and a bill.'
    _url = f'{SITE}/our-process/'
    _body = tok(open(os.path.join(ROOT, 'src', 'our-process.html'), encoding='utf-8').read())
    _ld = crumbs(('How we keep your bike safe', '/our-process/')) + page_ld({"@type": "WebPage", "@id": _url + '#webpage', "url": _url, "name": _t, "isPartOf": {"@id": SITE + '/#website'}})
    write('our-process/index.html', HEAD.format(title=html.escape(_t), desc=html.escape(_d), url=_url, site=SITE, schema=_ld, scripts=LEGAL_JS, body='', nav=NAV, main='page') + _body + foot())
    urls.append(('/our-process/', '0.6'))
_build_our_process()

# ---- /app/: how to add Mechanix Pro to a phone (no store app exists, so this only says what is true). Source in src/app.html ----
def _build_app_page():
    _t = 'Mechanix Pro on your phone | Add to home screen'
    _d = 'Book, track your job and see your photos and bill from your phone. Add Mechanix Pro to your home screen in two taps. Partner garages and mechanics get their own app link.'
    _url = f'{SITE}/app/'
    _body = tok(open(os.path.join(ROOT, 'src', 'app.html'), encoding='utf-8').read())
    _ld = crumbs(('Mechanix Pro on your phone', '/app/')) + page_ld({"@type": "WebPage", "@id": _url + '#webpage', "url": _url, "name": _t, "isPartOf": {"@id": SITE + '/#website'}})
    write('app/index.html', HEAD.format(title=html.escape(_t), desc=html.escape(_d), url=_url, site=SITE, schema=_ld, scripts=LEGAL_JS + '<script src="/assets/js/app-page.js" defer></script>', body='', nav=NAV, main='page') + _body + foot())
    urls.append(('/app/', '0.5'))
_build_app_page()

# ---- /about/: the story of Mechanix Pro in chapters. Every figure on it is a real one (PIN count from src/pincodes.json, warranty days, fee range). Source in src/about.html ----
def _build_about_page():
    _t = 'About Mechanix Pro | The story behind doorstep bike service in Bengaluru'
    _d = 'Why we built Mechanix Pro: quote first, a one-time code at your door, photos and a bill. Meet how we work, who comes to your door and where we serve in Bengaluru.'
    _url = f'{SITE}/about/'
    _raw = open(os.path.join(ROOT, 'src', 'about.html'), encoding='utf-8').read()
    _raw = _raw.replace('{{pincount}}', str(len(json.load(open(os.path.join(ROOT, 'src', 'pincodes.json'), encoding='utf-8'))['pins']))).replace('{{companyname}}', html.escape(COMPANY['legalName'])).replace('{{companycity}}', html.escape(COMPANY['city']))
    _body = tok(_raw)
    _ld = crumbs(('About us', '/about/')) + page_ld({"@type": "AboutPage", "@id": _url + '#webpage', "url": _url, "name": _t, "isPartOf": {"@id": SITE + '/#website'}})
    write('about/index.html', HEAD.format(title=html.escape(_t), desc=html.escape(_d), url=_url, site=SITE, schema=_ld, scripts=LEGAL_JS, body='', nav=NAV, main='page') + _body + foot())
    urls.append(('/about/', '0.7'))
_build_about_page()

# ---- /pro-check/: the public 20-point list and the test ride, generated from the same list the apps use (src/pro-check.html is written from supabase/functions/_shared/pro-check.ts) ----
def _build_pro_check_page():
    _t = 'Pro Check 20: the 20-point check and test ride | Mechanix Pro'
    _d = 'The 20 points your mechanic checks on your bike before the quote, and the test ride that follows. See every result on your tracking page.'
    _url = f'{SITE}/pro-check/'
    _body = tok(open(os.path.join(ROOT, 'src', 'pro-check.html'), encoding='utf-8').read())
    _ld = crumbs(('Pro Check 20', '/pro-check/')) + page_ld({"@type": "WebPage", "@id": _url + '#webpage', "url": _url, "name": _t, "isPartOf": {"@id": SITE + '/#website'}})
    write('pro-check/index.html', HEAD.format(title=html.escape(_t), desc=html.escape(_d), url=_url, site=SITE, schema=_ld, scripts=LEGAL_JS, body='', nav=NAV, main='page') + _body + foot())
    urls.append(('/pro-check/', '0.6'))
_build_pro_check_page()

# ---- Every Bengaluru PIN code: a small script for the PIN check, and a page that lists them all ----
_pins = json.load(open(os.path.join(ROOT, 'src', 'pincodes.json'), encoding='utf-8'))['pins']
with open(os.path.join(ROOT, 'assets', 'js', 'pincodes.js'), 'w', encoding='utf-8') as _f:
    _f.write('/* Bengaluru PIN codes we serve: PIN -> main area name. Written by scripts/build_pages.py from src/pincodes.json. */\nwindow.MXP_PINS = ' + json.dumps({k: v['name'] for k, v in _pins.items()}, ensure_ascii=False, separators=(',', ':')) + ';\n')
_geo = {k: [v['lat'], v['lng']] + v['bbox'] for k, v in _pins.items() if 'lat' in v}
with open(os.path.join(ROOT, 'assets', 'js', 'pingeo.js'), 'w', encoding='utf-8') as _f:
    _f.write('/* Centre point and outline of each Bengaluru PIN code: PIN -> [lat, lng, south, north, west, east]. Map data © OpenStreetMap contributors (ODbL). Written by scripts/build_pages.py from src/pincodes.json. */\nwindow.MXP_PIN_GEO = ' + json.dumps(_geo, separators=(',', ':')) + ';\n')
# Real PIN code outlines, drawn ahead of time into a 300x300 map frame (the same projection the browser uses for exact places).
import math as _m
_W = _H = 300; _PAD = 14
_shape = {}
for _k, _v in _pins.items():
    if 'shape' in _v: _shape[_k] = _v['shape']
    elif 'bbox' in _v:
        _s, _n, _w, _e = _v['bbox']; _shape[_k] = [[[_w, _s], [_e, _s], [_e, _n], [_w, _n], [_w, _s]]]
_lngs = [x for r in _shape.values() for ring in r for x, y in ring]; _lats = [y for r in _shape.values() for ring in r for x, y in ring]
_b = dict(s=min(_lats), n=max(_lats), w=min(_lngs), e=max(_lngs))
_k = _m.cos(((_b['s'] + _b['n']) / 2) * _m.pi / 180); _spanx = (_b['e'] - _b['w']) * _k; _spany = _b['n'] - _b['s']
_scale = min((_W - 2 * _PAD) / _spanx, (_H - 2 * _PAD) / _spany); _offx = (_W - _spanx * _scale) / 2; _offy = (_H - _spany * _scale) / 2
def _pj(lng, lat): return (round(_offx + (lng - _b['w']) * _k * _scale, 1), round(_offy + (_b['n'] - lat) * _scale, 1))
_paths = {}
for _pin, _rings in _shape.items():
    _d = ''
    for _ring in _rings:
        _pts = [_pj(x, y) for x, y in _ring]; _d += 'M' + ' '.join(f'{x:g} {y:g}' for x, y in [_pts[0]]) + ''.join(f'L{x:g} {y:g}' for x, y in _pts[1:]) + 'Z'
    _paths[_pin] = _d
_proj = dict(s=_b['s'], n=_b['n'], w=_b['w'], e=_b['e'], k=round(_k, 6), scale=round(_scale, 4), offX=round(_offx, 2), offY=round(_offy, 2))
_hub = [_pins['560102']['lat'], _pins['560102']['lng']]
with open(os.path.join(ROOT, 'assets', 'js', 'pinshapes.js'), 'w', encoding='utf-8') as _f:
    _f.write('/* Outlines of the Bengaluru PIN code areas, pre-drawn for the Mechanix Pro map. Map data \u00a9 OpenStreetMap contributors (ODbL). Written by scripts/build_pages.py from src/pincodes.json. */\nwindow.MXP_PIN_SHAPES = ' + json.dumps(dict(w=_W, h=_H, proj=_proj, hub=_hub, paths=_paths), separators=(',', ':')) + ';\n')
_rows = ''.join(f'<li class="pin-row"><b>{k}</b><span>{html.escape(v["name"])}</span><small>{html.escape(", ".join(a for a in v["areas"] if a != v["name"])[:140])}</small></li>' for k, v in _pins.items())
_areas_body = f'''<h1 style="font-size:clamp(34px,6vw,52px)">We serve all of Bengaluru.</h1>
<p class="muted" style="font-size:20px">Mechanix Pro comes to your home or office in every Bengaluru PIN code, 560001 to 560110. Check yours below, then build your service.</p>
<div class="pincheck card" data-pincheck><label class="label" for="pc-in">Your PIN code</label><div class="pc-row"><input id="pc-in" inputmode="numeric" maxlength="6" autocomplete="postal-code" placeholder="e.g. 560102"><a class="btn btn-primary" href="/book/">Build your service</a></div><p class="pc-near"><button type="button" class="linkish" data-pin-near>Use my location to find my PIN code</button></p><p class="pc-out" role="status" aria-live="polite"></p><div class="pm" data-pinmap></div></div>
<h2>All {len(_pins)} PIN codes</h2>
<ul class="pin-list">{_rows}</ul>
<p class="tiny muted">PIN codes and area names are from the India Post directory. Not in Bengaluru? Build your service anyway and we will tell you when we reach you.</p>
'''
write('areas/index.html', HEAD.format(title='Bike Service in All Bengaluru PIN Codes | Mechanix Pro', desc=f'Doorstep bike and scooter service in all of Bengaluru, every PIN code from 560001 to 560110. Check your PIN code and get a quote on WhatsApp.', url=f'{SITE}/areas/', site=SITE, schema='', scripts=LEGAL_JS, body='', nav=NAV, main='page') + _areas_body + f'<section class="wrap" style="margin-top:32px"><h2>Area guides</h2><p class="muted">Prices, how it works and common questions for each area.</p><p class="areas">{ALL_AREA_LINKS}</p><p class="tiny muted" style="margin-top:16px">Helpful reads: {GUIDE_LINKS}</p></section>' + foot())
urls.append(('/areas/', '0.7'))

# ---- Coming soon: an overview page and one page per service, where visitors show their interest ----
SOON = [
 dict(id='car', slug='car-service', title='Car service', tag='Doorstep car service in Bengaluru',
  line='Your car, serviced where you are.',
  desc='We are bringing the Mechanix Pro way to cars: tell us what your car needs, get a quote first, and approve it before any work starts.',
  feats=[('Quote first', 'You see an itemised quote on WhatsApp and approve it before any work starts.'), ('We come to you', 'Service at your home or office parking, so you do not lose half a day at a garage.'), ('Parts you can trust', 'Parts are fitted only after your approval, with the same care as our bike service.')],
  steps=['Tell us your car and what it needs.', 'Get an itemised quote on WhatsApp.', 'Approve it, and we come to you.'],
  icon='M5 16l1.5-5a2 2 0 0 1 1.9-1.4h7.2a2 2 0 0 1 1.9 1.4L19 16M4 16h16v3h-2v-1H6v1H4zM7.5 13.5h.01M16.5 13.5h.01'),
 dict(id='echallan', slug='e-challan-services', title='E-challan services', tag='Check and settle traffic e-challans',
  line='Traffic e-challans, sorted in one place.',
  desc='Look up the e-challans on your vehicle and settle what is due, without chasing several websites.',
  feats=[('One place to check', 'Look up e-challans against your vehicle number.'), ('Help to settle them', 'We help you pay what is due, with a clear record of it.'), ('A nudge before it grows', 'Reminders so a small fine does not turn into a bigger problem.')],
  steps=['Enter your vehicle number.', 'See the e-challans that are pending.', 'Settle them with our help.'],
  icon='M7 3h8l4 4v14H7zM15 3v4h4M9.5 14l2 2 3.5-4'),
 dict(id='pdi', slug='ai-pdi-reports', title='AI PDI reports', tag='Pre-delivery inspection, prepared with AI',
  line='Know the vehicle before you take it home.',
  desc='A pre-delivery inspection report for a new or pre-owned vehicle, prepared with the help of AI, so you can check it before you pay.',
  feats=[('Photo-led inspection', 'Share photos and details, and the inspection follows a clear checklist.'), ('AI-assisted report', 'Findings written up in plain words, prepared with the help of AI.'), ('Something you can share', 'A simple report you can show the dealer or seller before you decide.')],
  steps=['Tell us about the vehicle.', 'Share the photos and details we ask for.', 'Get your report.'],
  icon='M9 4h6l1 2h3v15H5V6h3zM9 13l2 2 4-4'),
 dict(id='damage', slug='ai-damage-analysis', title='AI damage analysis', tag='Photos in, damage analysis out',
  line='Show us the damage. Get a clear picture.',
  desc='Share photos of damage to your vehicle and get an AI-assisted analysis of what needs fixing.',
  feats=[('Just share photos', 'Take a few photos from your phone, no technical know-how needed.'), ('AI-assisted analysis', 'Spot the damage and the likely repairs, prepared with the help of AI.'), ('An estimate you approve', 'A repair estimate on WhatsApp. Nothing starts until you say yes.')],
  steps=['Take photos of the damage.', 'Send them to us.', 'Get the analysis and an estimate.'],
  icon='M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M12 8.5l1.1 2.4 2.4 1.1-2.4 1.1L12 15.5l-1.1-2.4-2.4-1.1 2.4-1.1z'),
 dict(id='rental', slug='bike-rental', title='Bike rental', tag='Rent a bike by the day', backed='Backed by Eightlines Fleet Private Limited',
  line='Ride when you need to. Return when you are done.',
  desc='Bike rental is coming to Mechanix Pro, backed by Eightlines Fleet Private Limited.',
  feats=[('Rent by the day', 'Pick a bike for as long as you need it.'), ('Clear terms', 'Straightforward pricing, deposit and rules, explained before you ride.'), ('Easy pickup and return', 'A simple handover, with a checklist at pickup and return.')],
  steps=['Choose a bike and your dates.', 'Confirm the terms and the handover.', 'Ride, and return it when you are done.'],
  icon='M6 18a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 18a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 15l4-7h5l3 7M10 8l2 7'),
 dict(id='oem', slug='oem-parts', title='OEM parts', tag='Genuine parts, ordered through us',
  line='The right part for your bike.',
  desc='Genuine OEM parts for your bike, ordered through Mechanix Pro and fitted by our mechanics, or delivered to you.',
  feats=[('Genuine OEM parts', 'Parts made for your bike, not a guess.'), ('Ordered through us', 'Tell us your bike and the part, and we find it for you.'), ('Fitted or delivered', 'Have our mechanic fit it at your door, or get it delivered.')],
  steps=['Tell us your bike and the part.', 'Get the price and availability.', 'Approve, and we fit or deliver it.'],
  icon='M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4'),
 dict(id='insurance', slug='insurance-claim-service', title='Insurance claim service', tag='Help with your vehicle insurance claim',
  line='A claim without the runaround.',
  desc='Help with your vehicle insurance claim, from the paperwork to the repair.',
  feats=[('Paperwork help', 'We guide you through what the claim needs.'), ('Repair coordination', 'Repairs lined up so the claim and the work move together.'), ('Kept in the loop', 'Updates on WhatsApp, so you always know where the claim stands.')],
  steps=['Tell us what happened.', 'We guide you through the claim.', 'Get the repair done.'],
  icon='M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6zM9 12l2 2 4-4'),
 dict(id='franchise', slug='franchise', title='Franchise model', tag='Run Mechanix Pro in your city',
  line='Bring Mechanix Pro to your city.',
  desc='We are planning a franchise model so the Mechanix Pro way of doing bike service can reach more cities. Tell us where you are.',
  feats=[('Your city, our standards', 'The same quote-first, approval-first way of working.'), ('Support to get started', 'Training and guidance as part of the plan.'), ('Tell us about you', 'Share your city and interest, and we will get in touch as the model takes shape.')],
  steps=['Tell us your city and your interest.', 'We share how the model will work.', 'We talk about getting started.'],
  icon='M4 10l1.5-5h13L20 10M4 10v10h16V10M4 10h16M9 20v-5h6v5'),
]
SOON = [x for x in SOON if x['id'] != 'car']  # car service is live: /car-service-bangalore/
def soon_icon(path, cls='soon-ico-svg'):
    return f'<svg class="{cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path pathLength="1" d="{path}"/></svg>'
def soon_cards(skip=None):
    out = []
    for n, x in enumerate(SOON):
        if x['id'] == skip: continue
        out.append(f'<a class="soon-card reveal" href="/coming-soon/{x["slug"]}/" style="--i:{n}"><span class="soon-ico">{soon_icon(x["icon"])}</span><span class="soon-pill">Coming soon</span><h3>{html.escape(x["title"])}</h3><p>{html.escape(x["tag"])}</p><span class="soon-go">Show your interest <i aria-hidden="true">&rarr;</i></span></a>')
    return ''.join(out)
def soon_form(pre=None):
    chips = ''.join(f'<label class="chip-check"><input type="checkbox" name="wl-interest" value="{x["id"]}"><span>{html.escape(x["title"])}</span></label>' for x in SOON)
    pre_attr = f' data-preselect="{pre}"' if pre else ''
    legend = 'Also interested in' if pre else 'What are you interested in?'
    return f'''<form class="wl card" id="waitlistForm"{pre_attr} novalidate>
      <h3>Get early-bird access</h3>
      <p class="muted" style="margin-top:-4px">Leave your details and we will message you when it starts. Your interest also helps us decide what to launch first.</p>
      <fieldset class="wl-interests"><legend class="label">{legend}</legend><div class="wl-chips">{chips}</div></fieldset>
      <div class="wl-grid">
        <div><label class="label" for="wl-name">Your name</label><input id="wl-name" maxlength="60" autocomplete="name"></div>
        <div><label class="label" for="wl-phone">Mobile number</label><input id="wl-phone" inputmode="numeric" maxlength="10" autocomplete="tel-national" placeholder="10-digit number"></div>
        <div><label class="label" for="wl-email">Email (optional if you gave a number)</label><input id="wl-email" type="email" maxlength="120" autocomplete="email"></div>
        <div><label class="label" for="wl-city">City or area</label><input id="wl-city" maxlength="40" autocomplete="address-level2"></div>
      </div>
      <label class="label" for="wl-note">Anything else? (optional)</label><input id="wl-note" maxlength="200">
      <label class="check"><input type="checkbox" id="wl-consent"><span>It is fine to contact me about the services I picked.</span></label>
      <button class="btn btn-primary" type="submit" style="margin-top:14px">Join the waitlist</button>
      <p class="wl-msg" id="wlMsg" role="status" aria-live="polite"></p>
    </form>'''
def soon_page(slug, title, desc, body):
    url = f'{SITE}/coming-soon/{slug}/' if slug else f'{SITE}/coming-soon/'
    write(f'coming-soon/{slug}/index.html' if slug else 'coming-soon/index.html', HEAD.format(title=html.escape(title), desc=html.escape(desc), url=url, site=SITE, schema='', scripts=LEGAL_JS, body='', nav=NAV, main='') + body + foot())
    urls.append((f'/coming-soon/{slug}/' if slug else '/coming-soon/', '0.5'))
for x in SOON:
    backed = f'<p class="soon-backed">{html.escape(x["backed"])}</p>' if x.get('backed') else ''
    feats = ''.join(f'<div class="soon-feature reveal" style="--i:{i}"><h3>{html.escape(t)}</h3><p>{html.escape(d)}</p></div>' for i, (t, d) in enumerate(x['feats']))
    steps = ''.join(f'<li class="soon-step reveal" style="--i:{i}"><span class="soon-n">{i + 1}</span><span>{html.escape(t)}</span></li>' for i, t in enumerate(x['steps']))
    body = f'''<section class="soon-hero"><div class="soon-glow" aria-hidden="true"></div><div class="wrap">
  <p class="breadcrumb soon-crumb"><a href="/">Home</a> &rsaquo; <a href="/coming-soon/">Coming soon</a> &rsaquo; {html.escape(x["title"])}</p>
  <div class="soon-hero-grid"><div class="soon-copy"><span class="soon-pill">Coming soon</span><h1>{html.escape(x["title"])}</h1><p class="lead">{html.escape(x["line"])}</p><p class="soon-desc">{html.escape(x["desc"])}</p>{backed}
    <div class="row"><a class="btn btn-primary" href="#interest">Show your interest</a><a class="btn btn-ghost-light" href="/coming-soon/">All coming-soon services</a></div></div>
  <div class="soon-art" aria-hidden="true"><span class="soon-ring r1"></span><span class="soon-ring r2"></span><span class="soon-badge">{soon_icon(x["icon"], "soon-art-svg")}</span></div></div>
</div></section>
<section><div class="wrap"><div class="sec-head"><h2>What we are planning.</h2><p>This is how {html.escape(x["title"].lower() if x["id"] not in ("franchise",) else "the franchise model")} is shaping up.</p></div><div class="soon-features">{feats}</div></div></section>
<section class="band"><div class="wrap"><div class="sec-head"><h2>How it will work.</h2></div><ol class="soon-steps">{steps}</ol></div></section>
<section id="interest"><div class="wrap"><div class="sec-head"><h2>Be the first to know.</h2><p>Early-bird access for the people who ask first.</p></div>{soon_form(x["id"])}</div></section>
<section><div class="wrap"><div class="sec-head"><h2>Also coming soon.</h2></div><div class="soon-grid">{soon_cards(x["id"])}</div></div></section>'''
    soon_page(x['slug'], f'{x["title"]}: Coming Soon | Mechanix Pro', f'{x["title"]} is coming soon from Mechanix Pro. {x["desc"]} Join the waitlist for early-bird access.', body)
_overview = f'''<section class="soon-hero soon-hero-sm"><div class="soon-glow" aria-hidden="true"></div><div class="wrap">
  <p class="breadcrumb soon-crumb"><a href="/">Home</a> &rsaquo; Coming soon</p>
  <span class="soon-pill">Coming soon</span><h1>Coming soon from Mechanix Pro.</h1><p class="lead">Eight new things on the way. Pick the ones you want and join the waitlist for early-bird access.</p>
  <div class="row"><a class="btn btn-primary" href="#interest">Join the waitlist</a></div></div></section>
<section><div class="wrap"><div class="soon-grid">{soon_cards()}</div></div></section>
<section id="interest" class="band"><div class="wrap"><div class="sec-head"><h2>Get early-bird access.</h2><p>Tell us what you are interested in. We will message you when it starts.</p></div>{soon_form()}</div></section>'''
soon_page('', 'Coming Soon: Car Service, E-challan, Bike Rental and More | Mechanix Pro', 'New from Mechanix Pro: car service, e-challan services, AI PDI reports, AI damage analysis, bike rental, OEM parts, insurance claim service and a franchise model. Join the waitlist for early-bird access.', _overview)

def _load_json(name):
    p = os.path.join(ROOT, 'src', name)
    return json.load(open(p, encoding='utf-8')) if os.path.exists(p) else []

def reviews_html():
    """Real reviews only: every entry needs a name, text, date and a link to where it was posted. An empty src/reviews.json shows nothing."""
    items = [r for r in _load_json('reviews.json') if all(str(r.get(k, '')).strip() for k in ('name', 'text', 'date', 'url'))]
    if not items: return ''
    cards = ''.join(f'<li><blockquote>{html.escape(r["text"])}</blockquote><p><b>{html.escape(r["name"])}</b> · {html.escape(r["date"])} · <a href="{html.escape(r["url"])}" rel="noopener nofollow">Source</a></p></li>' for r in items)
    return f'<section id="reviews" class="reveal"><div class="wrap"><div class="sec-head"><h2>What riders say.</h2><p>Real reviews, each linked to where it was posted.</p></div><ul class="review-list">{cards}</ul></div></section>'

def mechanics_html():
    """Real mechanics only: name and years of experience are required. A photo is optional and needs alt text. An empty src/mechanics.json shows nothing."""
    items = [m for m in _load_json('mechanics.json') if str(m.get('name', '')).strip() and str(m.get('years', '')).strip()]
    if not items: return ''
    def card(m):
        img = f'<img src="{html.escape(m["photo"])}" width="320" height="320" loading="lazy" decoding="async" alt="{html.escape(m.get("alt") or m["name"])}">' if m.get('photo') else ''
        spec = f'<span>{html.escape(m["speciality"])}</span>' if m.get('speciality') else ''
        return f'<li>{img}<b>{html.escape(m["name"])}</b><span>{html.escape(str(m["years"]))} years of experience</span>{spec}</li>'
    return f'<section id="mechanics" class="reveal"><div class="wrap"><div class="sec-head"><h2>Meet the mechanics.</h2><p>Mechanix Pro-certified, and the people who come to your door.</p></div><ul class="mech-list">{"".join(card(m) for m in items)}</ul></div></section>'

IG_POST = re.compile(r'^https://www\.instagram\.com/(p|reel)/([A-Za-z0-9_-]{5,30})/?(\?.*)?$')
def instagram_html():
    """Follow card, always. Real posts appear below it only for links listed in src/instagram.json (Instagram's own embed, lazy-loaded)."""
    d = _load_json('instagram.json') or {}
    if not isinstance(d, dict): d = {}
    handle = re.sub(r'[^A-Za-z0-9_.]', '', str(d.get('handle', 'themechanixpro'))) or 'themechanixpro'
    profile = f'https://www.instagram.com/{handle}/'
    posts = []
    for u in d.get('posts', []):
        m = IG_POST.match(str(u).strip())
        if m: posts.append((m.group(1), m.group(2)))
    embeds = ''.join(f'<li><iframe src="https://www.instagram.com/{kind}/{code}/embed" title="Instagram post from Mechanix Pro" loading="lazy" width="400" height="520" scrolling="no" allowtransparency="true"></iframe></li>' for kind, code in posts[:6])
    icon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg>'
    grid = f'<ul class="ig-grid">{embeds}</ul>' if embeds else ''
    return f'<section id="instagram" class="reveal"><div class="wrap"><div class="sec-head"><h2>Follow our work.</h2><p>Real bikes and doorsteps, on Instagram at @{handle}.</p></div>{grid}<p style="margin-top:18px"><a class="btn btn-primary" href="{profile}" rel="me noopener" target="_blank">{icon}Follow @{handle}</a></p></div></section>'

# Pay page: pay a booking with Razorpay Standard Checkout. Kept out of search and the sitemap, and not linked from the site until live keys are set.
_pay = HEAD.format(title='Pay for Your Booking | Mechanix Pro', desc='Pay for your Mechanix Pro booking securely with Razorpay or Cashfree Payments.', url=f'{SITE}/pay/', site=SITE, schema='', scripts=LEGAL_JS + '<script src="/assets/js/pay.js" defer></script>', body='', nav=NAV, main='page')
_pay = _pay.replace('</title>', '</title><meta name="robots" content="noindex,nofollow">', 1)
write('pay/index.html', _pay + '''<h1 style="font-size:40px">Pay for your booking.</h1>
<p class="muted" style="font-size:18px">Enter your booking reference (like MP-AB12CD) and the mobile number you booked with. You pay securely with Razorpay or Cashfree Payments: UPI, cards, wallets or net banking.</p>
<form class="card track-form" id="payForm" novalidate>
  <label class="label" for="pay-ref">Booking reference</label><input id="pay-ref" name="ref" autocapitalize="characters" autocomplete="off" maxlength="13" placeholder="MP-26-27-0001">
  <label class="label" for="pay-phone">Mobile number</label><input id="pay-phone" name="phone" inputmode="numeric" autocomplete="tel-national" maxlength="14" placeholder="10-digit number">
  <button class="btn btn-primary" type="submit" id="payGo" style="margin-top:14px">Pay now</button>
  <p class="small" id="payMsg" role="status" aria-live="polite"></p>
</form>
<div id="payResult" aria-live="polite"></div>
<p class="tiny muted">For a new booking the amount is the small confirmation fee for your vehicle ({{confirmrange}} by engine size), shown before you pay. It is adjusted in your final bill if you go ahead. Other bookings pay what is due on the booking, such as the confirmation fee. We never see your card details. Need help? <a href="#" data-wa="general">Message us on WhatsApp</a>.</p>''' + foot(dock=False))

# Track page: a customer looks up their booking with the reference and the mobile number they booked with.
_tr = HEAD.format(title='Track Your Booking | Mechanix Pro', desc='Check the progress of your Mechanix Pro booking with your reference and mobile number.', url=f'{SITE}/track/', site=SITE, schema='', scripts=LEGAL_JS + '<link rel="stylesheet" href="/assets/css/book.css"><link rel="stylesheet" href="/assets/css/journey.css"><script src="/assets/js/fx.js" defer></script><script src="/assets/js/thanks.js" defer></script><script src="/assets/js/track.js" defer></script>', body='', nav=NAV, main='page')
_tr = _tr.replace('</title>', '</title><meta name="robots" content="noindex,nofollow">', 1)
write('track/index.html', _tr + '''<h1 style="font-size:40px">Track your booking.</h1>
<p class="muted" style="font-size:18px">Open the link in your confirmation email to see your code, your mechanic and your quote. Or enter the reference from your confirmation (it looks like MP-26-27-0001) and the mobile number you booked with.</p>
<form class="card track-form" id="trackForm" novalidate>
  <label class="label" for="tr-ref">Booking reference</label><input id="tr-ref" name="ref" autocapitalize="characters" autocomplete="off" maxlength="13" placeholder="MP-26-27-0001">
  <label class="label" for="tr-phone">Mobile number</label><input id="tr-phone" name="phone" inputmode="numeric" autocomplete="tel-national" maxlength="14" placeholder="10-digit number">
  <button class="btn btn-primary" type="submit" id="trGo" style="margin-top:14px">Check progress</button>
  <p class="small" id="trMsg" role="status" aria-live="polite"></p>
</form>
<div id="trResult" data-company="{company_line}"></div>
<p class="tiny muted">Can't find it? Message us on WhatsApp with your name and number and we will tell you where it stands.</p>'''.replace('{company_line}', html.escape(f"{COMPANY['legalName']}, {_ADDR}. GSTIN {COMPANY['gstin']}", quote=True)) + foot(dock=False, tabbar=True))


# Rate card: every price in one place, before GST and with 18% GST, built from src/site.json so it always matches the Services page.
def rate_card_page():
    sv, ad = SITE_DATA['services'], SITE_DATA['addons']
    inr = lambda n: '₹' + f'{n:,.2f}'.rstrip('0').rstrip('.') if n != int(n) else '₹' + f'{int(n):,}'
    gst = lambda n: round(n * 0.18, 2)
    def row(name, price, note=''):
        g = gst(price)
        return f'<tr><td><b>{name}</b>{("<br><span class=tiny>" + note + "</span>") if note else ""}</td><td class="num">{inr(price)}</td><td class="num">{inr(g)}</td><td class="num"><b>{inr(round(price + g, 2))}</b></td></tr>'
    head = '<thead><tr><th>Service</th><th class="num">Price, excluding GST</th><th class="num">GST 18%</th><th class="num">Total on the final invoice</th></tr></thead>'
    pk = [('basic', 'Basic service'), ('general', 'Standard service'), ('full', 'Full service')]
    tiers = [('', 'Bikes and scooters up to 149cc'), ('250', 'Bikes of 150 to 250cc'), ('500', 'Bikes of 251 to 500cc')]
    body = ''
    for suf, label in tiers:
        rows = ''.join(row(n, sv[k + suf]['price']) for k, n in pk if (k + suf) in sv)
        if rows: body += f'<h3>{label}</h3><div class="scroll"><table class="rate-table">{head}<tbody>{rows}</tbody></table></div>'
    other = ''.join(row(sv[k]['name'], sv[k]['price'], note) for k, note in (('puncture', 'At your doorstep or anywhere in our service area'), ('repair', 'Inspection and a clear repair estimate before any work'), ('sos', 'Mechanic dispatched to your location now')) if k in sv)
    adds = ''.join(row(n, ad[k]) for k, n in (('wash', 'Foam wash'), ('chain', 'Chain clean and lube'), ('brake', 'Brake tuning'), ('tyre', 'Tyre and puncture check'), ('battery', 'Battery health test')) if k in ad and ad[k])
    rep = [('Brake shoe replacement, labour', 189), ('Brake pad replacement, labour', 236)]
    rep_q = ('Chain and sprocket set replacement', 'Clutch plate or cable work', 'Battery replacement', 'Tyre or tube change', 'Coolant, fork oil and suspension service', 'Headlight, indicator and wiring fixes')
    reps = ''.join(row(n, v) for n, v in rep) + ''.join(f'<tr><td><b>{n}</b></td><td class="num" colspan="3">Quote after a check</td></tr>' for n in rep_q)
    reps = f'<h3>Repairs and replacements</h3><p class="tiny muted">Labour from the price shown. Spare parts are extra, at the price on your approved quote.</p><div class="scroll"><table class="rate-table">{head}<tbody>{reps}</tbody></table></div>'
    page = HEAD.format(title='Bangalore Bike Service Rate Card | Mechanix Pro', desc='Mechanix Pro bike service rate card, Bangalore. Prices before and with 18% GST. Confirm with a small fee adjusted in your bill; approve the quote before work.', url=f'{SITE}/rate-card/', site=SITE, schema='', scripts=LEGAL_JS, body='page-rate-card', nav=NAV, main='')
    write('rate-card/index.html', page + f'''<section class="page-head"><div class="wrap"><p class="breadcrumb"><a href="/">Home</a> &rsaquo; Rate card</p><h1>Bangalore bike rate card.</h1><p class="lead">Every price is shown <b>excluding GST</b>. GST at 18% is added on your final invoice, and your mechanic or our team will tell you the total before any work starts.</p></div></section>
<section><div class="wrap">{body}<h3>Other services</h3><div class="scroll"><table class="rate-table">{head}<tbody>{other}</tbody></table></div>
<h3>Add-ons</h3><div class="scroll"><table class="rate-table">{head}<tbody>{adds}</tbody></table></div>{reps}
<p class="tiny muted" style="margin-top:14px">Parts and consumables are charged separately after you approve them, and are OEM or aftermarket as labelled in your quote. Pickup and drop is free in our serviceable area. The confirmation fee ({{{{confirmrange}}}}, by engine size) is adjusted in your final bill if you go ahead. A visiting charge of {{{{visitcharge}}}} applies to any doorstep visit; if you decline to continue once a technician is assigned, it is payable and your confirmation fee counts towards it.</p>
<div class="row" style="margin-top:14px"><a class="btn btn-primary" href="/book/">Build your service</a><a class="btn btn-wa" href="#" data-wa="general">Get a quote on WhatsApp</a></div></div></section>''' + foot())
    urls.append(('/rate-card/', '0.8'))
rate_card_page()


# Warranty page: the card a customer opens from WhatsApp or by scanning its QR. The details come from the public warranty-verify function.
_wr = HEAD.format(title='Your Warranty Card | Mechanix Pro', desc='Open and verify your Mechanix Pro service warranty card.', url=f'{SITE}/warranty/', site=SITE, schema='', scripts=LEGAL_JS + '<script src="/assets/js/warranty.js" defer></script>', body='page-warranty', nav=NAV, main='')
_wr = _wr.replace('</title>', '</title><meta name="robots" content="noindex,nofollow">', 1)
write('warranty/index.html', _wr + '''<h1 style="font-size:40px">Your warranty card.</h1>
<p class="muted" style="font-size:18px" id="wrLead">Checking your card.</p>
<div id="wrCard" aria-live="polite"></div>
<p class="tiny muted">Cards are issued when a booking is completed and fully paid. If something looks wrong, message us on WhatsApp with your booking number.</p>''' + foot(dock=False))


# Partner garage app (/garage/): a private, installable single-task page for partner garages. Own minimal document: no site header or footer, no header picture, no Mechu, no phone bottom bar,
# no analytics tags. Kept out of search (noindex here and X-Robots-Tag in _headers), out of the sitemap (never added to `urls`) and out of llms.txt. All behaviour is in assets/js/garage.js.
GARAGE_PAGE = '''<!doctype html>
<html lang="en-IN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Mechanix Pro Garage</title>
<meta name="robots" content="noindex,nofollow,noarchive"><meta name="referrer" content="no-referrer">
<meta name="description" content="Private jobs screen for Mechanix Pro partner garages.">
<meta name="theme-color" content="#0B1220">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="MX Garage"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<link rel="manifest" href="/garage.webmanifest">
<link rel="icon" href="/assets/img/favicon-32.png" sizes="32x32"><link rel="icon" href="/assets/img/logo.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/assets/img/apple-touch-icon.png">
<link rel="stylesheet" href="/assets/css/garage.css">
<link rel="stylesheet" href="/assets/css/collect-pay.css">
<link rel="stylesheet" href="/assets/css/pro-check.css">
<script src="/assets/js/config.js" defer></script>
<script src="/assets/js/install.js" defer></script>
<script src="/assets/js/qr.js" defer></script>
<script src="/assets/js/collect-pay.js" defer></script>
<script src="/assets/js/partner-flow.js" defer></script>
<script src="/assets/js/pro-check-data.js" defer></script>
<script src="/assets/js/pro-check-ui.js" defer></script>
<script src="/assets/js/live-ui.js" defer></script>
<script src="/assets/js/job-flow.js" defer></script>
<script src="/assets/js/garage.js" defer></script>
</head>
<body class="garage">
<div id="app"><p class="g-lead" role="status" style="padding:24px">Opening Mechanix Pro Garage</p></div>
<noscript><p style="padding:24px">Mechanix Pro Garage needs JavaScript. Please turn it on in your browser and open your garage link again.</p></noscript>
</body>
</html>
'''
os.makedirs(os.path.join(ROOT, 'garage'), exist_ok=True)
open(os.path.join(ROOT, 'garage', 'index.html'), 'w', encoding='utf-8').write(GARAGE_PAGE.replace(' style="padding:24px"', ' class="g-lead"').replace('<p class="g-lead" role="status" class="g-lead">', '<p class="g-lead" role="status">'))

# Rate page: a customer rates a finished job from the link we send on WhatsApp. The link carries the booking reference and a signature (checked by the submit-rating function).
_rt = HEAD.format(title='Rate Your Service | Mechanix Pro', desc='Tell us how your Mechanix Pro service went.', url=f'{SITE}/rate/', site=SITE, schema='', scripts=LEGAL_JS + '<script src="/assets/js/rate.js" defer></script>', body='', nav=NAV, main='page')
_rt = _rt.replace('</title>', '</title><meta name="robots" content="noindex,nofollow">', 1)
write('rate/index.html', _rt + '''<h1 style="font-size:40px">How was your service?</h1>
<p class="muted" style="font-size:18px" id="rtLead">Tap a number. 5 is best. It takes ten seconds and helps us look after you and the next customer.</p>
<form class="card rate-form" id="rateForm" novalidate>
  <fieldset class="rate-stars"><legend class="label">Your rating</legend>
    <div class="rate-row" role="radiogroup" aria-label="Rating from 1 to 5">
      <label><input type="radio" name="rating" value="1"><span>1</span></label><label><input type="radio" name="rating" value="2"><span>2</span></label><label><input type="radio" name="rating" value="3"><span>3</span></label><label><input type="radio" name="rating" value="4"><span>4</span></label><label><input type="radio" name="rating" value="5"><span>5</span></label>
    </div>
    <div class="rate-ends"><span>Poor</span><span>Excellent</span></div></fieldset>
  <label class="label" for="rt-comment">Anything we should know? (optional)</label><textarea id="rt-comment" name="comment" rows="3" maxlength="500" placeholder="What went well, or what should we fix?"></textarea>
  <button class="btn btn-primary" type="submit" id="rtGo" style="margin-top:14px">Send my rating</button>
  <p class="small" id="rtMsg" role="status" aria-live="polite"></p>
</form>
<div id="rtDone" aria-live="polite"></div>
<p class="tiny muted">Your rating is shared only with the Mechanix Pro team. If something went wrong, we will call you.</p>''' + foot(dock=False))

# ---- Languages: Kannada and Hindi copies of the home page, published only when every line has been reviewed by a fluent reader ----
LANG_META = {'kn': 'kn-IN', 'hi': 'hi-IN'}
def i18n_ready(data):
    """True only when there is at least one string and every string is marked reviewed."""
    items = data.get('strings') or []
    return bool(items) and all(x.get('reviewed') is True and str(x.get('t', '')).strip() for x in items)

def i18n_apply(page, data):
    """Swaps each English line for its translation, longest lines first so a short line never breaks a longer one. A line missing from the page is an error."""
    for x in sorted(data['strings'], key=lambda x: -len(x['en'])):
        if x['en'] not in page: raise SystemExit('i18n: line not found on the page: ' + x['en'][:60])
        page = page.replace(x['en'], html.escape(x['t'], quote=False))
    return page

def i18n_build(english_page, slug_url):
    """Returns ({lang: page}, hreflang block) for the languages that are ready."""
    made, links = {}, []
    for code, tag in LANG_META.items():
        fp = os.path.join(ROOT, 'src', 'i18n', code + '.json')
        if not os.path.exists(fp): continue
        data = json.load(open(fp, encoding='utf-8'))
        if not i18n_ready(data): print(f'i18n: {code} not published (lines still need review)'); continue
        made[code] = (i18n_apply(english_page, data), data.get('name', code), tag)
    return made

# ---- Ad landing pages (kept out of search and the sitemap) and the roadside help page ----
_TICK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l4 4 10-10"/></svg>'
PROMISES = '<section class="strip" aria-label="Our promises"><div class="wrap"><ul><li>Quote first, work after your OK</li><li>OEM and aftermarket parts, fitted after your approval</li><li>{{days}}-day service warranty</li><li>OTP-safe bike handover</li></ul></div></section>'
def chat_block(campaign=''):
    """The chat starter shown at the top of the home and ad pages. The links work without JavaScript; assets/js/chatstart.js turns them into a chat."""
    def msg(say): return html.escape(f"Hi Mechanix Pro, I need a service for my {say} in Bengaluru.\nBike model: \nArea: " + (f"\n(campaign: {campaign})" if campaign else ''), quote=True).replace('\n', '&#10;')
    chips = ''.join(f'<a class="ride-chip" href="#" data-wa="general" data-wa-text="{msg(say)}">{label}</a>' for say, label in (('scooter', 'Scooter'), ('motorcycle', 'Motorcycle'), ('Royal Enfield', 'Royal Enfield'), ('electric scooter or bike', 'Electric')))
    camp = f' data-campaign="{html.escape(campaign)}"' if campaign else ''
    return (f'<div class="chat" id="chat" data-price-service="{{{{text:basic}}}}" data-price-repair="{{{{text:repair}}}}"{camp}>'
            '<div class="chat-head"><img src="/assets/img/logo-mark.webp" alt="" width="40" height="40"><div><b>Mechanix Pro</b><span>Business account on WhatsApp · Open 24/7</span></div></div>'
            '<div class="chat-log" aria-live="polite"><div class="bubble in">Hi! I\'m the Mechanix Pro team. What do you ride?</div></div>'
            f'<div class="chat-opts">{chips}</div>'
            '<p class="tiny reassure">Tap your bike and WhatsApp opens with a message ready. You pay only a small confirmation fee to book, adjusted in your final bill. Nothing else is charged until you approve your quote. We are open 24/7.</p></div>')

def offer_page(o):
    sid, slug = o['service'], o['slug']
    book = f'/book/?service={sid}&campaign={slug}'
    checks = ''.join(f'<li>{html.escape(c)}</li>' for c in o['checks'])
    wa = html.escape(o['wa'] + f' (campaign: {slug})')
    body = f'''<section class="hero"><div class="wrap"><div class="hero-copy">
  <h1>{html.escape(o['headline'])}</h1>
  <p class="lead">{html.escape(o['lead'])}</p>
  <p class="offer-price"><b>{{{{text:{sid}}}}}</b> <span>starting price, excluding GST. Your exact quote comes on WhatsApp.</span></p>
  {chat_block(slug)}
  <div class="row chat-alt"><a class="btn btn-ghost" href="{book}">Build your service</a><a class="btn btn-ghost" href="#" data-call>Call us</a></div>
</div></div></section>
{PROMISES}
<section><div class="wrap pricing"><div class="sec-head"><h2>{html.escape(o['checks_title'])}.</h2><p>Parts and oil above standard grade are quoted first and fitted only after you approve.</p></div><ul class="tick">{checks}</ul></div></section>
<section class="band"><div class="wrap"><div class="sec-head"><h2>How it works.</h2></div>
<ol class="steps3"><li><b>Build</b><span>Pick your bike and what it needs. See a starting price right away.</span></li><li><b>Get your quote</b><span>Our expert checks the details and sends your quote on WhatsApp.</span></li><li><b>We come to you</b><span>Approve the quote, pick a slot, and a Mechanix Pro-certified mechanic services your bike at your door. The confirmation fee ({{{{confirmrange}}}}, by engine size) is adjusted in your bill if you go ahead.</span></li></ol></div></section>
<section><div class="wrap"><div class="final"><h2>Ready when your bike is.</h2><p>Build your service in under a minute, or just message us.</p><div class="row"><a class="btn btn-primary" href="{book}">Build your service</a><a class="btn btn-wa" href="#" data-wa="general" data-wa-text="{wa}">Get a quote on WhatsApp</a></div></div></div></section>'''
    page = HEAD.format(title=html.escape(o['title'] + ' | Mechanix Pro'), desc=html.escape(o['lead']), url=f'{SITE}/offers/{slug}/', site=SITE, schema='', scripts=LEGAL_JS + CHAT_JS, body='page-offer', nav=NAV, main='')
    page = page.replace('</title>', '</title><meta name="robots" content="noindex,nofollow">', 1)
    write(f'offers/{slug}/index.html', page + body + foot())
for _o in _load_json('offers.json'): offer_page(_o)

# Roadside answers: only what the site already promises (src/site.json "sos" and the terms, section 7B). No arrival time is promised.
ROAD_FAQ = [
  ('How much does roadside help cost in Bengaluru?', 'A roadside emergency visit is {{text:sos}} and a puncture is {{text:puncture}}, excluding GST. The visit covers the diagnosis and quick roadside help. Any repair beyond that is quoted first, and no major repair starts without your approval. To confirm a booking you pay {{confirmrule}}.'),
  ('What can the mechanic fix at the roadside?', 'Breakdown diagnosis, puncture help, battery jump-start, starting problems, fuel-related help and minor on-the-spot repairs. If the bike cannot be fixed where it is, emergency towing support is arranged if required, and the repair is quoted before any work starts.'),
  ('How fast can roadside help reach me?', 'We send the nearest available mechanic as soon as you share your live location on WhatsApp. Arrival time depends on traffic and where you are, so it is not guaranteed. We take requests 24/7 across our service areas in Bengaluru.'),
  ('Is roadside help available 24/7?', 'Yes, we take roadside requests 24/7. Mechanic availability and response depend on the time and your location. We cannot attend if the location is unsafe, so move off the road first if you can.'),
  ('Do you help with cars too?', 'Roadside help on this page is for bikes and scooters. For cars, our partner Axlio lists jump start, flat tyre help, towing and fuel delivery in Bengaluru, with the price and time confirmed before work starts.'),
]
_road = HEAD.format(title='Bike Breakdown and Puncture Help in Bengaluru | Mechanix Pro', desc='Bike broken down or punctured in Bengaluru? Share your location and Mechanix Pro sends the nearest mechanic. Call or WhatsApp now.', url=f'{SITE}/roadside/', site=SITE, schema=crumbs(('Roadside help', '/roadside/')) + ld_tag({"@context": "https://schema.org", "@type": "Service", "serviceType": "Bike roadside assistance", "name": "Roadside help for bikes and scooters", "url": SITE + "/roadside/", "provider": PROVIDER, "areaServed": {"@type": "City", "name": "Bengaluru"}, "offers": offers(("sos", "puncture", "repair")), "hoursAvailable": {"@type": "OpeningHoursSpecification", "dayOfWeek": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"], "opens": "00:00", "closes": "23:59"}}), scripts=LEGAL_JS, body='page-offer', nav=NAV, main='').replace('</head>', ld_tag({"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a_}} for q, a_ in ROAD_FAQ]}) + '</head>', 1)
_road_wa = html.escape('Hi Mechanix Pro, my bike has broken down. I am sharing my live location now.')
write('roadside/index.html', _road + f'''<section class="hero"><div class="wrap"><div class="hero-copy">
  <h1>Bike broken down in Bengaluru? We send the nearest mechanic.</h1>
  <p class="lead">Share your live location on WhatsApp and tell us what happened. A Mechanix Pro mechanic comes to you, and you approve any extra work before it starts.</p>
  <p class="offer-price"><b>{{{{text:sos}}}}</b> <span>roadside emergency visit, excluding GST.</span></p>
  <div class="row"><a class="btn btn-wa" href="#" data-wa="general" data-wa-text="{_road_wa}">Send my location on WhatsApp</a><a class="btn btn-primary" href="#" data-call>Call us now</a></div>
</div></div></section>
{PROMISES}
<section><div class="wrap pricing"><div class="sec-head"><h2>Tell us what happened.</h2><p>The more you tell us, the better the mechanic can prepare.</p></div>
<ul class="tick"><li>Puncture or flat tyre</li><li>Bike will not start</li><li>Battery or self-start problem</li><li>Brakes, chain or clutch trouble</li><li>Engine heating or a strange noise</li><li>Electric scooter that stopped or lost range</li></ul></div></section>
<section class="band"><div class="wrap"><div class="sec-head"><h2>While you wait.</h2></div>
<ol class="steps3"><li><b>Get safe</b><span>Move the bike off the road if you can, switch on the hazard lights, and stand well away from traffic.</span></li><li><b>Send your location</b><span>Tap the WhatsApp button and share your live location, so the mechanic can find you.</span></li><li><b>Approve before we start</b><span>The mechanic checks the problem and quotes first. Nothing extra starts until you say yes.</span></li></ol></div></section>
<section><div class="wrap pricing"><div class="sec-head"><h2>What does the roadside visit cover?</h2><p>{{{{text:sos}}}} for the visit, excluding GST. A puncture alone is {{{{text:puncture}}}}.</p></div><ul class="tick">''' + ''.join(f'<li>{html.escape(x.lstrip("• "))}</li>' for x in SITE_DATA['services']['sos']['includes'][1:]) + f'''</ul></div></section>
<section><div class="wrap" style="max-width:820px"><div class="sec-head"><h2>Roadside questions.</h2></div>''' + ''.join(f'<details><summary>{html.escape(q)}</summary><p>{html.escape(x)}</p></details>' for q, x in ROAD_FAQ) + f'''<p class="tiny muted" style="margin-top:14px">Areas we cover: ''' + ALL_AREA_LINKS.replace('</a><a', '</a> · <a') + f''' and <a href="/areas/">every Bengaluru PIN code</a>.</p></div></section>
<section><div class="wrap"><p class="rsa-car"><b>Car broken down?</b> Our partner Axlio lists jump start, flat tyre help, towing and fuel delivery for cars in Bengaluru, with the help, price and time confirmed before work starts. <a href="/partners/axlio/">See Axlio's roadside help</a></p></div></section>
<section><div class="wrap"><div class="final"><h2>Stuck right now?</h2><p>Message us with your location, or call.</p><div class="row"><a class="btn btn-wa" href="#" data-wa="general" data-wa-text="{_road_wa}">Send my location on WhatsApp</a><a class="btn btn-ghost" href="#" data-call>Call us now</a></div></div></div></section>''' + foot())
urls.append(('/roadside/', '0.8'))

# ---- Workshop showcase: src/workshop.json drives the /workshop/ gallery and the home teaser. Add media there (see docs/ADD-WORKSHOP-MEDIA.md). ----
WORKSHOP = {'items': []}   # src/workshop.json removed 2026-11-07 (real workshop media no longer shown)
WS_IMG = '/assets/img/workshop/'
WS_VID = '/assets/video/workshop/'
WS_DISCLOSE = 'Photos are edited for privacy: faces are blurred and number plates are covered with our label. Signboard artwork shows our branding.'
WS_DISCLOSE_VIDEO = 'Videos are edited for privacy too: faces are blurred, number plates are covered and the sound is removed.'
WS_DISCLOSE_EXTRA = 'Phone numbers painted on the wall and any plates still visible in the background are pixelated.'
def _ws_dims(it): return it.get('width', 1200), it.get('height', 675)
def ws_item_html(it, first=False):
    w, h = _ws_dims(it)
    cap = html.escape(it['caption'])
    if it['kind'] == 'video':
        poster = f' poster="{WS_IMG}{it["poster"]}-1200.webp"' if it.get('poster') else ''
        media = (f'<video controls muted playsinline preload="none" width="{it.get("width", 720)}" height="{it.get("height", 1280)}"{poster} aria-label="{html.escape(it["alt"], quote=True)}">'
                 f'<source src="{WS_VID}{it["file"]}.mp4" type="video/mp4">Your browser cannot play this video.</video>')
    else:
        f = it['file']
        sizes = '(min-width: 1000px) 1100px, 100vw' if first else '(min-width: 1000px) 360px, (min-width: 600px) 50vw, 100vw'
        load = 'fetchpriority="high"' if first else 'loading="lazy"'
        media = (f'<a class="ws-a" href="{WS_IMG}{f}-1200.webp" data-lb aria-label="Enlarge photo: {cap}">'
                 f'<img src="{WS_IMG}{f}-600.webp" srcset="{WS_IMG}{f}-600.webp 600w, {WS_IMG}{f}-1200.webp 1200w" sizes="{sizes}" width="{w}" height="{h}" {load} decoding="async" alt="{html.escape(it["alt"], quote=True)}"></a>')
    return f'<figure class="ws-fig{" ws-vid" if it["kind"] == "video" else ""}{" ws-first" if first and it["kind"] == "photo" else ""}" id="ws-{html.escape(it["id"])}">{media}<figcaption>{cap}</figcaption></figure>'
def workshop_teaser_html():
    return ''   # removed 2026-11-07 (owner): real workshop photos are no longer shown on the site
    its = [x for x in WORKSHOP['items'] if x.get('teaser') and x['kind'] == 'photo'][:3]
    if not its: return ''
    imgs = ''.join(f'<img src="{WS_IMG}{x["file"]}-600.webp" width="600" height="338" loading="lazy" alt="{html.escape(x["caption"], quote=True)}">' for x in its)
    return (f'<section id="shop" class="bike-only" aria-labelledby="shop-h"><div class="wrap"><h2 id="shop-h">See our workshop</h2>'
            f'<p class="note">Real photos, HSR Layout, Bengaluru. Edited for privacy.</p>'
            f'<a class="ws-tz" href="/workshop/">{imgs}</a><p><a class="btn btn-ghost" href="/workshop/">Visit the workshop page</a></p></div></section>\n')

# ---- City hub sections for /two-wheeler-service-at-home-bangalore/ only: brands, services, how it works, comparison. Text-only brand chips (no logos); every claim already appears in terms or on the site. ----
def _first_model(prefix):
    d = os.path.join(ROOT, 'bike-service')
    hits = sorted(x for x in os.listdir(d) if x.startswith(prefix) and os.path.isdir(os.path.join(d, x))) if os.path.isdir(d) else []
    return f'/bike-service/{hits[0]}/' if hits else '/services/'
HUB_PETROL = [('Honda', 'honda-'), ('Hero', 'hero-'), ('TVS', 'tvs-'), ('Bajaj', 'bajaj-'), ('Royal Enfield', 'royal-enfield-'), ('Yamaha', 'yamaha-'), ('Suzuki', 'suzuki-'), ('KTM', 'ktm-'), ('Kawasaki', 'kawasaki-'), ('Jawa and Yezdi', 'jawa-yezdi-'), ('Harley-Davidson', 'harley-davidson-'), ('Triumph', 'triumph-')]
HUB_EV = [('Ola Electric', 'ola-electric-'), ('Pure EV', 'pure-ev-')]
HUB_CARDS = [
    ('Periodic general service', 'Basic, Standard or Full, by engine size.', ['Engine oil, air filter and spark plug checks', 'Brake cleaning and adjustment', 'Chain cleaning and lubrication', 'Basic from {{price:basic}}, before GST'], '/services/#included', 'periodic', False),
    ('Doorstep bike service at home', 'The mechanic comes to your home, office parking or society.', ['No pickup, no garage queue', 'Standard service from {{price:general}}, before GST', 'Quote first, work after your OK', 'Photos and your bill after the work'], '/services/#prices', 'doorstep', True),
    ('Brakes and safety check', 'Brake and safety points checked on every service.', ['Front and rear brake cleaning and adjustment', 'Brake cable check and lubrication', 'Nuts and bolts tightened', 'Side and centre stand check'], '/services/#included', 'brakes', False),
    ('Electrical and battery check', 'Starting trouble, weak lights or a tired battery.', ['Battery checkup', 'Headlight and indicator checkup', 'Battery health test as an add-on', 'Extra work quoted first'], '/services/#addons', 'electrical', False),
    ('Engine and clutch work', 'Engine idling, noise, clutch and drive checks.', ['Engine idling check and adjustment', 'Clutch inspection and adjustment', 'Throttle cable and exhaust inspection', 'Repair estimate before work'], '/services/#included', 'engine', False),
    ('Suspension, fork and tyres', 'Ride comfort and grip, checked by eye and by hand.', ['Front and rear tyre condition check', 'Front fork inspection', 'Suspension inspection in the Full service', 'Puncture help and a tyre check as add-ons'], '/services/#addons', 'tyres', False),
]
HUB_STEPS = [
    ('at-your-door', 'A Mechanix Pro mechanic servicing a motorcycle in an apartment car park', 'Tell us your bike and book', 'Pay the small confirmation fee, {{confirmrange}} by engine size. It is adjusted in your final bill.'),
    ('quote-approval', 'A customer points at an itemised quote on the mechanic\'s tablet and smiles', 'The mechanic inspects and quotes', 'You give the one-time code at the door. The mechanic inspects and sends an itemised quote. Work starts only after you say yes.'),
    ('delivery-photo', 'A mechanic takes a photo of the finished motorcycle with the customer giving a thumbs up', 'Pay after the work', 'Pay online by QR or link, then get your photos and your bill.'),
]
HUB_ROWS = [
    ('Partners checked', 'Documents checked and garage visited before going live', 'Usually not checked'),
    ('Quote before work', 'Itemised quote, nothing starts without your OK', 'Usually a verbal estimate'),
    ('One-time code at handover', 'Yes', 'Usually no'),
    ('Photos at pickup, ready and delivery', 'Yes', 'Rarely'),
    ('Online payment with a bill', 'QR or link, with a bill', 'Often cash only'),
    ('Repair warranty', '{{days}}-day Redo Promise: the same work fails, we redo it free', 'Usually none or verbal'),
    ('Doorstep service', 'Yes, in our service area', 'You usually take the bike in'),
    ('Track your job', 'Private tracking link', 'Usually call to ask'),
]
def city_hub_parts():
    chips = lambda rows: '<ul class="hub-chips">' + ''.join(f'<li><a href="{_first_model(pre)}">{html.escape(n)}</a></li>' for n, pre in rows) + '</ul>'
    brands = ('<section id="brands"><div class="wrap"><div class="sec-head"><h2>Brands we service in Bengaluru.</h2><p>We service all major two-wheeler brands. Tell us your model when you book and we confirm it.</p></div>'
              '<h3 class="hub-lab">Petrol motorcycles and scooters</h3>' + chips(HUB_PETROL) + '<h3 class="hub-lab">Electric two-wheelers</h3>' + chips(HUB_EV) +
              '<p class="tiny muted">Brand names belong to their owners and are used only to show which bikes we service.</p></div></section>')
    POP = '<span class="hub-pop">Popular in Bengaluru</span>'
    cards = ''.join('<li class="hub-card">' + (POP if pop else '') + f'<h3>{html.escape(t)}</h3><p>{html.escape(d)}</p><ul>' + ''.join(f'<li>{html.escape(b)}</li>' for b in bl) + f'</ul><a href="{href}">See what is included</a> <a class="hub-book" href="/book/?service={"general" if _k in ("periodic", "doorstep") else "repair"}">Book this</a></li>' for t, d, bl, href, _k, pop in HUB_CARDS)
    services = f'<section class="band" id="services-hub"><div class="wrap"><div class="sec-head"><h2>Services we provide in Bengaluru.</h2></div><ul class="hub-cards">{cards}</ul></div></section>'
    steps = ''.join(f'<li class="hub-step"><img src="/assets/img/hero/{im}-700.webp" width="700" height="347" loading="lazy" decoding="async" alt="{html.escape(alt)}"><h3><span class="soon-n">{i + 1}</span> {html.escape(t)}</h3><p>{html.escape(d)}</p></li>' if im == 'at-your-door' else f'<li class="hub-step"><img src="/assets/img/hero/{im}-{"600" if im.startswith("garage") else "700"}.webp" width="600" height="400" loading="lazy" decoding="async" alt="{html.escape(alt)}"><h3><span class="soon-n">{i + 1}</span> {html.escape(t)}</h3><p>{html.escape(d)}</p></li>' for i, (im, alt, t, d) in enumerate(HUB_STEPS))
    JR = [('book-phone', 'A customer in an apartment complex books a service on her phone, her scooter parked beside her', 'Book in minutes', 'Pick your bike and a slot, then pay the small fee.', 'Choose your bike, your PIN code and a time, including today if there is room. You pay a small confirmation fee, {{confirmrange}} by engine size, adjusted in your final bill.', ('Home, office or society', 'Fee adjusted in your bill')),
          ('quote-approval', 'A customer points at an itemised quote on the mechanic\'s tablet and smiles', 'A checked mechanic arrives', 'A checked mechanic arrives with a full toolkit.', 'Follow them on your tracking page. At the door you give your one-time code, the mechanic inspects the bike and sends an itemised quote, and nothing starts until you say yes.', ('One-time code', 'Quote before work')),
          ('delivery-photo', 'A mechanic takes a photo of the finished motorcycle with the customer giving a thumbs up', 'Keys back, with proof', 'You get your bike back with photos and a bill.', 'See photos of the work and the replaced parts, pay online by QR or link, and get an itemised bill. Our repair work is covered for {{days}} days: if the same work fails in that time, we redo it free.', ('Photos at delivery', '{{days}}-day warranty'))]
    arrow = lambda flip: ('<div class="jr-conn' + (' flip' if flip else '') + '" aria-hidden="true">'
                          '<svg class="jr-d" viewBox="0 0 1000 128" focusable="false"><circle class="jr-dot" cx="256" cy="6" r="6"/><path class="jr-cp" d="M256 12C256 78 330 92 500 92S744 80 744 108"/><path class="jr-ch" d="M730 104h28L744 126z"/></svg>'
                          '<svg class="jr-v" viewBox="0 0 34 84" focusable="false"><circle class="jr-dot" cx="17" cy="6" r="6"/><path class="jr-cp" d="M17 12V64"/><path class="jr-ch" d="M5 62h24L17 82z"/></svg></div>')
    jr = ''
    for n, (im, alt, chip, h3, p, pills) in enumerate(JR):
        jr += (f'<article class="jr-step reveal"><figure class="jr-fig"><img src="/assets/img/hero/{im}-700.webp" width="700" height="467" loading="lazy" decoding="async" alt="{html.escape(alt)}"><span class="jr-badge">Step {n + 1}</span></figure>'
               f'<div class="jr-text"><span class="jr-chip">{html.escape(chip)}</span><h3>{html.escape(h3)}</h3><p>{html.escape(p)}</p><ul class="jr-pills">' + ''.join(f'<li>{html.escape(x)}</li>' for x in pills) + '</ul></div></article>')
        if n < len(JR) - 1: jr += arrow(n % 2 == 1)
    how = f'<section id="how-hub" class="journey"><div class="wrap"><div class="sec-head"><h2>How a booking works.</h2><p>From your sofa to your keys, in three steps.</p></div><div class="jr-steps">{jr}</div></div></section>'
    rows = ''.join(f'<tr><th scope="row">{html.escape(a)}</th><td class="cmp-us" data-label="Mechanix Pro">{html.escape(b)}</td><td class="cmp-them" data-label="Unverified workshop">{html.escape(c)}</td></tr>' for a, b, c in HUB_ROWS)
    cmp_ = ('<section class="band" id="compare"><div class="wrap"><div class="sec-head"><h2>Mechanix Pro vs an unverified roadside workshop.</h2></div><div class="hub-table cmp" role="region" aria-label="Comparison table" tabindex="0"><table><thead><tr><th scope="col">What you get</th><th scope="col" class="cmp-us-h"><span class="cmp-badge">Mechanix Pro</span></th><th scope="col">An unverified roadside workshop</th></tr></thead><tbody>'
            + rows + '</tbody></table></div><p class="tiny muted">Based on how most unbranded roadside workshops work. Your experience may differ.</p></div></section>')
    helpline = ('<section class="band" id="helpline"><div class="wrap"><div class="final"><h2>Bike broken down in Bengaluru?</h2><p>Share your live location on WhatsApp. A Mechanix Pro mechanic comes to you, and you approve any extra work before it starts.</p>'
                '<div class="row"><a class="btn btn-wa" href="#" data-wa="general" data-wa-text="Hi Mechanix Pro, my bike has broken down in Bengaluru.&#10;Bike model: &#10;Area: &#10;What happened: &#10;I will share my live location.">WhatsApp for help</a><a class="btn btn-ghost" href="#" data-call>Call us</a></div></div></div></section>')
    partner = ('<section id="own-a-workshop"><div class="wrap"><div class="sec-head"><h2>Own a workshop or work as a mechanic?</h2><p>Join the Mechanix Pro network in Bengaluru and get doorstep and garage jobs sent to your phone.</p></div><ul class="hub-cards">'
               '<li class="hub-card hp"><h3>Jobs on your phone</h3><p>New jobs arrive in the Mechanix Pro garage and mechanic app, with an alert, address and a Navigate button.</p></li>'
               '<li class="hub-card hp"><h3>Quote first, fewer disputes</h3><p>Customers approve your itemised quote before work starts, and every job has photos and a one-time code.</p></li>'
               '<li class="hub-card hp"><h3>Paid every week</h3><p>Finished, paid jobs are settled weekly, with a clear statement in the app.</p></li>'
               '<li class="hub-card hp"><h3>Join from your phone</h3><p>Upload your documents and the signed agreement on your phone. We check them and tell you when you are approved.</p></li>'
               '</ul><p class="hub-cta"><a class="btn btn-wa" href="/join/">Apply to join</a> <a class="btn btn-ghost" href="#" data-wa="general" data-wa-text="Hi Mechanix Pro, I run a garage or I am a mechanic and I want to join your network.">Ask on WhatsApp</a></p></div></section>')
    return {'brands': brands, 'services': services, 'how': how, 'cmp': cmp_, 'helpline': helpline, 'partner': partner}

# ---- Home page sections (bike view): the animated booking journey, then Pro Check 20, the comparison, the partner call and the helpline. Built from the same parts as the city page. ----

# ---- Home: "On the job, in pictures": vertical story cards (9:16, swipe sideways). Pictures are in assets/img/reels. ----
REELS = [('collage', 'A booking, start to finish', 'A collage: booking on the phone, the mechanic waving at the gate, a roadside check, a handshake and the Mechanix Pro shield'),
         ('quote', 'Quote first, you approve', 'A customer points at an itemised quote on the mechanic\'s tablet'),
         ('team', 'Meet the mechanics', 'A smiling Mechanix Pro mechanic in a navy polo with his arms crossed in front of a partner garage'),
         ('selfie', 'Photos at delivery', 'A mechanic takes a photo of the finished motorcycle while the customer gives a thumbs up'),
         ('code', 'Your one-time code', 'A customer shows the one-time code on her phone while the mechanic holds a tablet ready to enter it'),
         ('car', 'Cars too', 'A Mechanix Pro mechanic checks a car with the bonnet open and a tablet in hand'),
         ('hood', 'Checked on a tablet', 'A mechanic holds a tablet while checking a car engine as the owner watches'),
         ('ev', 'Scooters and EVs', 'A mechanic connects a scanner to a scooter while its owner looks on'),
         ('rating', 'Rate your service', 'A customer rates her service on her phone at her gate while the mechanic waves goodbye'),
         ('society', 'Society service days', 'A Mechanix Pro mechanic services a motorcycle in an apartment parking area'),
         ('owner', 'Partner garages', 'A garage owner in a navy apron stands proudly in front of his partner garage'),
         ('namaste', 'Namaste from the team', 'Five Mechanix Pro team members greeting with namaste')]
def home_reels_html():
    cards = ''.join(f'<li class="reel"><img src="/assets/img/reels/{n}.webp" width="540" height="960" loading="lazy" decoding="async" alt="{html.escape(a)}"><span class="reel-bars" aria-hidden="true"><i></i><i></i><i></i></span><span class="reel-cap"><b class="reel-av" aria-hidden="true"></b>{html.escape(c)}</span></li>' for n, c, a in REELS)
    return ('<section id="pictures" class="bike-only" aria-labelledby="pictures-h"><div class="wrap"><div class="sec-head"><h2 id="pictures-h">On the job, in pictures.</h2><p>Swipe through a booking, from the first tap to the thumbs up.</p></div>'
            f'<ul class="reels" tabindex="0" aria-label="Pictures from the job">{cards}</ul></div></section>')
def home_journey_html():
    return '<div class="bike-only">' + city_hub_parts()['how'] + '</div>'
def home_trust_html():
    P = city_hub_parts()
    chips = ''.join(f'<li>{html.escape(n)}</li>' for n in ('Brakes', 'Tyres and wheels', 'Engine', 'Electrical', 'Drive', 'Frame', 'Leaks and noise', 'Test ride'))
    pro = ('<section id="pro-check" class="band"><div class="wrap"><div class="pcteaser"><div><span class="jr-chip">New</span><h2>Pro Check 20 and a test ride.</h2>'
           '<p>Before your quote, your mechanic checks 20 points on your bike and finishes with a test ride. You see every result on your tracking page.</p>'
           '<p><a class="btn btn-wa" href="/pro-check/">See the 20 points</a> <a class="btn btn-ghost" href="/our-process/">How we keep your bike safe</a></p></div>'
           f'<ul class="pcchips">{chips}</ul></div></div></section>')
    promises = [('Pro Check 20', 'A 20-point check and a test ride before your quote. You see every result.', '/pro-check/'),
                ('Mechanix Live', 'Photos and short clips from your service, and a video call on request.', '/help/'),
                ('Mechanix Shield', 'Up to \u20b95,000 from us if your vehicle is damaged in our care.', '/terms/'),
                ('Genuine Parts Promise', 'Every part on your quote is marked Genuine or Equivalent.', '/terms/'),
                ('Redo Promise', 'The same repair fails within 30 days? We redo it free.', '/terms/'),
                ('Today Slots', 'Book a time today when a window is still ahead.', '/book/')]
    prom = ('<section id="promises" class="band" aria-labelledby="promises-h"><div class="wrap"><div class="sec-head"><h2 id="promises-h">Our promises.</h2><p>Six things we do on every job, written down in plain words.</p></div><ul class="promises">'
            + ''.join(f'<li><a href="{u}"><b>{html.escape(n)}</b><span>{html.escape(d)}</span></a></li>' for n, d, u in promises) + '</ul></div></section>')
    app = ('<section id="phone-app"><div class="wrap"><div class="appband"><div><h2>Mechanix Pro on your phone.</h2><p>Add it to your home screen in two taps to book, track your job and see your photos and bill. Garages and mechanics get their own app link.</p></div>'
           '<a class="btn btn-ghost" href="/app/">Add to your phone</a></div></div></section>')
    return '<div class="bike-only">' + pro + prom + P['cmp'] + P['partner'] + P['helpline'] + app + '</div>'

# ---- /help/: "What happens at your doorstep" becomes the same animated picture journey as the home page. The five steps stay in src/help.html (one source of truth); this turns them into cards. ----
HELP_PICS = [('book-phone', 'A customer books a service on her phone in her apartment complex'), ('team-1000', 'The Mechanix Pro team in navy polo shirts with the shield badge, in front of a garage and a service van'),
             ('code-at-door', 'A customer points at the one-time code on her phone while the mechanic holds a tablet ready to enter it'), ('quote-approval', 'A customer points at an itemised quote on the mechanic\'s tablet and smiles'),
             ('delivery-photo', 'A mechanic takes a photo of the finished motorcycle with the customer giving a thumbs up')]
def help_journey(content):
    m = re.search(r'<ol class="timeline">(.*?)</ol>', content, re.S)
    if not m: return content
    items = re.findall(r'<li><span class="dot">(\d)</span><h3>(.*?)</h3><p>(.*?)</p>((?:(?!<li>).)*?)</li>', m.group(1), re.S)   # group 4: extras after the text (the code video on step 3)
    if len(items) != 5: return content
    arrow = lambda flip: ('<div class="jr-conn' + (' flip' if flip else '') + '" aria-hidden="true">'
                          '<svg class="jr-d" viewBox="0 0 1000 128" focusable="false"><circle class="jr-dot" cx="256" cy="6" r="6"/><path class="jr-cp" d="M256 12C256 78 330 92 500 92S744 80 744 108"/><path class="jr-ch" d="M730 104h28L744 126z"/></svg>'
                          '<svg class="jr-v" viewBox="0 0 34 84" focusable="false"><circle class="jr-dot" cx="17" cy="6" r="6"/><path class="jr-cp" d="M17 12V64"/><path class="jr-ch" d="M5 62h24L17 82z"/></svg></div>')
    out = ''
    for i, ((n, h3, p, extra), (im, alt)) in enumerate(zip(items, HELP_PICS)):
        stem = im if im.startswith('team') else im
        src_ = f'/assets/img/hero/{stem}.webp' if im == 'team-1000' else f'/assets/img/hero/{im}-700.webp'
        out += (f'<article class="jr-step reveal"><figure class="jr-fig"><img src="{src_}" width="700" height="467" loading="lazy" decoding="async" alt="{html.escape(alt)}"><span class="jr-badge">Step {n}</span></figure>'
                f'<div class="jr-text"><h3>{h3}</h3><p>{p}</p>{extra.strip()}</div></article>')
        if i < len(items) - 1: out += arrow(i % 2 == 1)
    return content[:m.start()] + '<div class="jr-steps">' + out + '</div>' + content[m.end():]

HERO_CSS = '<link rel="stylesheet" href="/assets/css/hero.css">\n<link rel="stylesheet" href="/assets/css/home2.css">\n'
HERO_PRELOAD = '<link rel="preload" as="image" href="/assets/img/hero/hero-quote-1200.webp" fetchpriority="high">\n'   # the bike hero's first picture (the quote scene, eager); home only. The car picture is lazy and is not preloaded.
BOOK_JS = '<link rel="stylesheet" href="/assets/css/book.css"><link rel="stylesheet" href="/assets/css/journey.css">\n<script src="/assets/js/bikes.js" defer></script>\n<script src="/assets/js/logic.js" defer></script>\n<script src="/assets/js/fx.js" defer></script><script src="/assets/js/thanks.js" defer></script>\n<script src="/assets/js/today-slots.js" defer></script>\n<script src="/assets/js/book-pay.js" defer></script>'
def services_catalog():
    """OfferCatalog (the @id the home page's business node points to): every service in src/site.json with its price before GST. The three packages have one Offer per engine-size tier."""
    sv = SITE_DATA['services']; items = []
    for k, v in sv.items():
        name = v['name'] + (' (up to 149cc)' if k in ('basic', 'general', 'full') else '')
        items.append({"@type": "Offer", "name": name, "price": str(int(v['price'])), "priceCurrency": "INR", "priceSpecification": price_spec(v['price']),
                      "itemOffered": {"@type": "Service", "name": name, "provider": {"@id": BUSINESS_ID}}})
    return {"@context": "https://schema.org", "@type": "OfferCatalog", "@id": CATALOG_ID, "name": "Mechanix Pro services and prices (before 18% GST)", "url": SITE + "/services/", "itemListElement": items}
MAIN = [
  ('', 'home', 'Bike and Car Service at Home in Bengaluru | Mechanix Pro', 'Bike and car service at home in Bengaluru (Bangalore), bikes from {{text:basic}}. Small confirmation fee, then approve the itemised quote before work.', 'home.jsonld', 'home', HERO_PRELOAD + HERO_CSS + APP_JS, '1.0'),
  ('book', 'book-pay', 'Book a Doorstep Bike or Car Service | Mechanix Pro', 'Book a doorstep bike or car service in Bengaluru. Pay a small confirmation fee to lock your slot, adjusted in your final bill. Itemised quote first, nothing starts without your OK.', None, 'page-book', BOOK_JS, '0.9'),
  ('quote', 'book', 'Build Your Bike Service and Get a Quote | Mechanix Pro', 'Pick your bike model, tell us what it needs and send it on WhatsApp. Get a quote from our expert. Work starts only after you approve. Doorstep bike service in Bengaluru.', None, 'page-book', APP_JS, '0.7'),
  ('services', 'services', 'Bike Service Prices in Bengaluru | Mechanix Pro', 'Basic service from {{text:basic}}, Standard from {{text:general}}, Full from {{text:full}}, excluding GST. Bike and scooter service at home in Bengaluru, itemised quote first.', None, 'page-services', APP_JS, '0.9'),
  ('help', 'help', 'How Doorstep Bike Service Works and FAQ | Mechanix Pro', 'How Mechanix Pro works: book and pay a small confirmation fee, share your one-time code when the mechanic arrives, and approve the itemised quote before work. Answers to common questions.', 'help.jsonld', 'page-help', APP_JS, '0.8'),
]
for slug, src, title, desc, ld, body, scripts, prio in MAIN:
    url = f'{SITE}/{slug}/' if slug else f'{SITE}/'
    _ld = open(os.path.join(ROOT, 'src', ld), encoding='utf-8').read() if ld else ''
    if ld == 'home.jsonld':
        # One @graph: the full business (AutoRepair, the single @id #business), the WebSite (publisher = the business) and this WebPage. The FAQPage follows, built from the visible FAQ.
        _d = json.loads(_ld); _d.pop('@context', None)
        _d['areaServed'] = [{"@type": "City", "name": "Bengaluru"}] + [{"@type": "Place", "name": f"{n}, Bengaluru"} for _s, n, *_r in AREAS]
        _d['hasOfferCatalog'] = {"@id": CATALOG_ID}   # the catalog itself (with prices) is defined on /services/
        _graph = {"@context": "https://schema.org", "@graph": [_d, {"@type": "WebSite", "@id": WEBSITE_ID, "name": "Mechanix Pro", "url": SITE + "/", "inLanguage": "en-IN", "publisher": {"@id": BUSINESS_ID}},
                  {"@type": "WebPage", "@id": SITE + "/#webpage", "url": SITE + "/", "name": title, "inLanguage": "en-IN", "isPartOf": {"@id": WEBSITE_ID}, "about": {"@id": BUSINESS_ID}}]}
        _ld = json.dumps(_graph, ensure_ascii=False)
    schema = ('<script type="application/ld+json">' + _ld + '</script>') if ld else ''
    if ld == 'help.jsonld':
        # /help/ FAQPage comes from the visible <details> in src/help.html (same generator as the home page); src/help.jsonld keeps only the WebPage node.
        schema += '<script type="application/ld+json">' + json.dumps(faq_ld(faq_from_html(open(os.path.join(ROOT, 'src', 'help.html'), encoding='utf-8').read())), ensure_ascii=False) + '</script>'
    if slug == 'services':
        schema = crumbs(('Services and prices', '/services/')) + ld_tag(services_catalog())
    if ld == 'home.jsonld':
        # FAQPage from the visible FAQ (the same words).
        _src = open(os.path.join(ROOT, 'src', 'home.html'), encoding='utf-8').read()
        _faq = faq_from_html(_src)
        if _faq: schema += ld_tag(faq_ld(_faq))
    content = open(os.path.join(ROOT, 'src', src + '.html'), encoding='utf-8').read().replace('<!--AREA_LINKS-->', AREA_LINKS).replace('<!--WORKSHOP_TEASER-->', workshop_teaser_html()).replace('<!--HOME_JOURNEY-->', home_journey_html()).replace('<!--HOME_REELS-->', home_reels_html()).replace('<!--HOME_TRUST-->', home_trust_html()).replace('<!--CHAT-->', chat_block()).replace('<!--BRAND_CHIPS-->', brand_chips()).replace('<!--SOON_CARDS-->', soon_cards()).replace('<!--REVIEWS-->', reviews_html()).replace('<!--MECHANICS-->', mechanics_html()).replace('<!--INSTAGRAM-->', instagram_html())
    if src == 'help': content = help_journey(content)
    out = HEAD.format(title=html.escape(title), desc=html.escape(desc), url=url, site=SITE, schema=schema, scripts=scripts, body=body, nav=NAV, main='') + content + foot(dock=(src not in ('book', 'book-pay')), dock_home=(src == 'home'), tabbar=True)
    if src in ('book', 'book-pay'):
        out = out.replace('</title>', '</title><meta name="robots" content="noindex,follow">', 1)   # transactional pages: kept out of search, still crawlable for links
    if src == 'home':
        langs = i18n_build(out, url)
        if langs:
            alt = f'<link rel="alternate" hreflang="en-IN" href="{SITE}/">' + ''.join(f'<link rel="alternate" hreflang="{tag}" href="{SITE}/{code}/">' for code, (_, _, tag) in langs.items()) + '<link rel="alternate" hreflang="x-default" href="{SITE}/">'.replace('{SITE}', SITE)
            switch = '<p class="tiny lang-links wrap">' + ' · '.join(['<a href="/" hreflang="en-IN">English</a>'] + [f'<a href="/{code}/" hreflang="{tag}" lang="{tag}">{name}</a>' for code, (_, name, tag) in langs.items()]) + '</p>'
            out = out.replace('</head>', alt + '</head>', 1).replace('</footer>', switch + '</footer>', 1)
            for code, (pg, name, tag) in langs.items():
                pg = pg.replace('<html lang="en-IN">', f'<html lang="{tag}">', 1).replace(f'<link rel="canonical" href="{url}">', f'<link rel="canonical" href="{SITE}/{code}/">', 1).replace('</head>', alt + '</head>', 1).replace('</footer>', switch + '</footer>', 1)
                write(f'{code}/index.html', pg); urls.append((f'/{code}/', '0.8'))
    write(f'{slug}/index.html' if slug else 'index.html', out)
    if slug and src not in ('book', 'book-pay'): urls.append((f'/{slug}/', prio))   # /book/ and /quote/ are noindex, so not in the sitemap
urls[0] = ('/', '1.0')

# ---- Garage pages: shared blocks for /verified-bike-garages-bangalore/, /join/ and /garage-partners/. Every sentence here is already on the site (landing.json, the join page, terms section 6). ----
GARAGE_ICON = {'Visited in person': 'why-door', 'Documents checked': 'why-quote', 'Trained our way': 'why-approve', 'Trial jobs first': 'why-quote', 'Rated by customers': 'why-approve', 'OTP-safe handover': 'why-code'}
def icon_cards(items):
    """items: (icon file stem, title, text). Decorative 3D icons (alt is empty on purpose, the title says it)."""
    return '<ul class="gcards">' + ''.join(f'<li><img src="/assets/img/hero/{ic}.webp" width="360" height="360" loading="lazy" decoding="async" alt=""><h3>{html.escape(t)}</h3><p>{html.escape(d)}</p></li>' for ic, t, d in items) + '</ul>'
GARAGE_WHAT = '''<section><div class="wrap"><div class="gwhat"><div><h2>What a Mechanix Pro garage is.</h2><p>A garage or mechanic in our network that has been visited, document-checked, trained on our way of working and trial-run before taking customer jobs.</p><p>When a bike must go to a workshop, it goes to a Mechanix Pro Certified garage. The repair is quoted first and starts only after the customer approves.</p></div>
<ul class="gticks"><li>Visited and document-checked</li><li>Trained on quote first and honest findings</li><li>Bike leaves and returns only with the customer's one-time code</li><li>Photos at pickup and at return</li></ul></div></div></section>'''
GARAGE_VID = '<section><div class="wrap">' + VID_GARAGE + '</div></section>'
GARAGE_GAL = [('garage-bay', 'A mechanic checking a motorcycle chain on a service stand in a workshop bay', 'In the bay'), ('garage-doorstep', 'A mechanic servicing a motorcycle on a stand in an apartment car park at dusk, with a tool bag beside him', 'At your door'), ('garage-parts', 'A parts counter with labelled oil, filters and brake pads, and a staff member handing over a part', 'Parts counter')]
GARAGE_GALLERY = '<section><div class="wrap"><div class="sec-head"><h2>Inside a Mechanix Pro garage.</h2></div><ul class="ggal">' + ''.join(f'<li><img src="/assets/img/hero/{st}-600.webp" srcset="/assets/img/hero/{st}-600.webp 600w, /assets/img/hero/{st}-1000.webp 1000w" sizes="(min-width:960px) 380px, calc(100vw - 40px)" width="1000" height="667" loading="lazy" decoding="async" alt="{html.escape(alt)}"><span>{cap}</span></li>' for st, alt, cap in GARAGE_GAL) + '</ul></div></section>'
GARAGE_VID = GARAGE_VID + GARAGE_GALLERY
GARAGE_VID = GARAGE_VID + ('<section><div class="wrap"><div class="sec-head"><h2>Join from your phone.</h2><p>You upload your documents and the signed agreement on your phone. We check them, and once you are approved you start taking jobs.</p></div><div class="gpics">'
    + body_pic('join-onboarding', 'A garage owner in a skull cap uploads documents on his phone while a Mechanix Pro executive shows him where to tap')
    + body_pic('garage-customer', 'A Mechanix Pro mechanic with a tablet talks with an elderly customer outside a partner garage')
    + '</div></div></section>')
GARAGE_WA = 'Hi Mechanix Pro, I run a garage / I am a mechanic and I want to join your network.'
def garage_band(h2='Bring your garage to Mechanix Pro.', partner=True):
    return (f'''<section><div class="wrap"><div class="final gband"><h2>{h2}</h2><p>Run a garage or work as a mechanic in Bengaluru? Apply to join us. We bring doorstep bookings, you bring the skill.</p><div class="row"><a class="btn btn-primary btn-apply" href="/join/#apply">Apply to join</a><a class="btn btn-wa" href="#" data-wa="general" data-wa-text="{GARAGE_WA}">Ask on WhatsApp</a><a class="btn btn-ghost" href="#" data-call>Call us</a>'''
            + ('<a class="btn btn-ghost" href="/garage-partners/">Partner your garage</a>' if partner else '') + '</div></div></div></section>')

# ---- Join us: garages and independent mechanics apply here. The form goes to the submit-partner function and lands in the desk as a garage at "applied". ----
def join_page():
    _GTILES = next(x['tiles'] for x in json.load(open(os.path.join(ROOT, 'src', 'landing.json'), encoding='utf-8')) if x['slug'] == 'verified-bike-garages-bangalore')
    kinds = ''.join(f'<label class="chip-check"><input type="radio" name="pt-kind" value="{k}"{" checked" if k == "garage" else ""}><span>{l}</span></label>' for k, l in (('garage', 'Garage or workshop'), ('mechanic', 'Independent mechanic')))
    work = ''.join(f'<label class="chip-check"><input type="checkbox" name="pt-work" value="{k}"><span>{l}</span></label>' for k, l in (('bike', 'Motorcycles'), ('scooter', 'Scooters'), ('electric', 'Electric bikes and scooters'), ('car', 'Cars')))
    steps = ''.join(f'<li class="soon-step reveal" style="--i:{i}"><span class="soon-n">{i + 1}</span><span>{html.escape(t)}</span></li>' for i, t in enumerate((
        'You apply here. It takes two minutes.', 'Our team calls you and sends a private onboarding link on WhatsApp.', 'You add your documents and the signed agreement, one step at a time.', 'We check your documents and approve you.', 'You go live and get your app link and PIN on WhatsApp.')))
    body = f'''<section class="soon-hero"><div class="soon-glow" aria-hidden="true"></div><div class="wrap">
  <p class="breadcrumb soon-crumb"><a href="/">Home</a> &rsaquo; Join us</p>
  <div class="soon-hero-grid"><div class="soon-copy"><span class="soon-pill">For garages and mechanics</span><h1>Join the Mechanix Pro network.</h1><p class="lead">Run a garage or work as a mechanic in Bengaluru? Apply to join us. We bring doorstep bookings, you bring the skill.</p>
    <div class="row"><a class="btn btn-primary btn-apply" href="#apply">Apply now</a><a class="btn btn-ghost-light" href="#" data-wa="general" data-wa-text="Hi Mechanix Pro, I run a garage / I am a mechanic and I want to join your network.">Ask on WhatsApp</a></div></div></div>
</div></section>
{GARAGE_WHAT}
{GARAGE_VID}
<section class="band"><div class="wrap"><div class="sec-head"><h2>How joining works.</h2><p>Every garage and mechanic is checked before the first job, so customers can trust the name.</p></div><ol class="soon-steps">{steps}</ol></div></section>
<section><div class="wrap"><div class="sec-head"><h2>What we check before the first job.</h2></div>{icon_cards([(GARAGE_ICON[t], t, d) for t, d in _GTILES])}</div></section>
<section id="apply"><div class="wrap"><div class="sec-head"><h2>Apply to join.</h2><p>Fill this in and our team will call you. We use these details only to contact you about joining.</p></div>
<form class="wl card" id="partnerForm" novalidate>
  <fieldset class="wl-interests"><legend class="label">I am a</legend><div class="wl-chips">{kinds}</div></fieldset>
  <div class="wl-grid">
    <div><label class="label" for="pt-owner">Your name</label><input id="pt-owner" maxlength="80" autocomplete="name"></div>
    <div><label class="label" for="pt-mobile">Mobile number</label><input id="pt-mobile" inputmode="numeric" maxlength="10" autocomplete="tel-national" placeholder="10-digit number"></div>
    <div id="pt-name-wrap"><label class="label" for="pt-name">Garage name</label><input id="pt-name" maxlength="80"></div>
    <div id="pt-bays-wrap"><label class="label" for="pt-bays">Number of bays (optional)</label><input id="pt-bays" inputmode="numeric" maxlength="2"></div>
    <div><label class="label" for="pt-address">Area or address in Bengaluru</label><input id="pt-address" maxlength="200" autocomplete="street-address"></div>
    <div><label class="label" for="pt-pin">PIN code (optional)</label><input id="pt-pin" inputmode="numeric" maxlength="6" autocomplete="postal-code"></div>
  </div>
  <fieldset class="wl-interests"><legend class="label">What do you work on?</legend><div class="wl-chips">{work}</div></fieldset>
  <label class="label" for="pt-note">Anything else we should know? (optional)</label><input id="pt-note" maxlength="300">
  <label class="check"><input type="checkbox" id="pt-consent"><span>It is fine to contact me about joining Mechanix Pro.</span></label>
  <button class="btn btn-primary" type="submit" style="margin-top:14px">Send my application</button>
  <p class="wl-msg" id="ptMsg" role="status" aria-live="polite"></p>
</form></div></section>
{garage_band('Questions before you apply?', partner=True)}'''
    write('join/index.html', HEAD.format(title='Join Mechanix Pro: Garages and Mechanics in Bengaluru', desc='Run a garage or work as a mechanic in Bengaluru? Apply to join the Mechanix Pro network and get doorstep bookings.', url=f'{SITE}/join/', site=SITE, schema=crumbs(('Join us', '/join/')) + ld_tag({"@context": "https://schema.org", "@type": "WebPage", "name": "Join the Mechanix Pro network", "url": SITE + "/join/", "description": "Garages and mechanics in Bengaluru can apply to join Mechanix Pro.", "about": {"@id": BUSINESS_ID}}), scripts=LEGAL_JS + '<script src="/assets/js/partner.js" defer></script>', body='', nav=NAV, main='') + body + foot())
    urls.append(('/join/', '0.6'))
join_page()

# ---- Partner your garage: who it is for, what Mechanix Pro sends, what the garage does, how to apply (the one form on /join/). Facts from the join page, the verified-garages page and terms section 6. No payout figures. ----
def garage_partner_page():
    slug, title = 'garage-partners', 'Partner Your Garage with Mechanix Pro | Bengaluru Workshops'
    desc = 'Run a workshop or independent garage in Bengaluru? Partner with Mechanix Pro for doorstep jobs and pickup-and-drop vehicles that need workshop work. Apply online.'
    who = icon_cards((('why-door', 'Workshops', 'Garages and workshops in Bengaluru that want to take on the workshop work Mechanix Pro customers need.'), ('why-quote', 'Independent garages', 'Independent garages in Bengaluru with the bays, tools and skill to do the job properly.'), ('why-approve', 'What you work on', 'Motorcycles, scooters, electric bikes and scooters, and cars. Tell us on the form which ones you do.')))
    sends = icon_cards((('why-door', 'Doorstep jobs', 'We bring doorstep bookings, you bring the skill.'), ('why-code', 'Pickup-and-drop vehicles', 'When a bike must go to a workshop, it goes to a Mechanix Pro Certified garage.'), ('why-quote', 'Quote first', 'The repair is quoted first and starts only after the customer approves.')))
    does = icon_cards((('why-quote', 'Checks and repairs', 'You check the vehicle and do the repair as quoted, with honest findings.'), ('why-approve', 'Photos at pickup and return', 'The Mechanix Pro mechanic photographs the bike at pickup and again at return, so there is a record of its condition.'), ('why-code', 'Returned with the one-time code', 'The bike leaves only after the customer shares a one-time code with the mechanic, and returns the same way.')))
    steps = ''.join(f'<li class="soon-step reveal" style="--i:{i}"><span class="soon-n">{i + 1}</span><span>{html.escape(t)}</span></li>' for i, t in enumerate((
        'You apply here. It takes two minutes.', 'Our team calls you and sends a private onboarding link on WhatsApp.', 'You add your documents and the signed agreement, one step at a time.', 'We check your documents and approve you.', 'You go live and get your app link and PIN on WhatsApp.')))
    body = f'''<section class="page-head"><div class="wrap"><p class="breadcrumb soon-crumb"><a href="/">Home</a> &rsaquo; Partner your garage</p><span class="soon-pill">For workshops and garages</span><h1>Partner your garage with Mechanix Pro.</h1><p>Run a workshop or an independent garage in Bengaluru? Mechanix Pro brings you doorstep bookings and vehicles that need workshop work. You bring the skill.</p>
  <div class="row"><a class="btn btn-primary btn-apply" href="/join/#apply">Apply to partner</a><a class="btn btn-ghost-light" href="#" data-wa="general" data-wa-text="{GARAGE_WA}">Ask on WhatsApp</a></div></div></section>
<section><div class="wrap"><div class="sec-head"><h2>Who it is for.</h2><p>Workshops and independent garages in Bengaluru.</p></div>{who}</div></section>
{GARAGE_VID}
<section><div class="wrap"><div class="sec-head"><h2>What Mechanix Pro sends you.</h2></div>{sends}</div></section>
<section><div class="wrap"><div class="sec-head"><h2>What your garage does.</h2></div>{does}</div></section>
<section class="band"><div class="wrap"><div class="sec-head"><h2>How to apply.</h2><p>Every garage and mechanic is checked before the first job, so customers can trust the name. There is one form, on the Join us page.</p></div><ol class="soon-steps">{steps}</ol><p style="margin-top:22px"><a class="btn btn-primary btn-apply" href="/join/#apply">Go to the application form</a></p></div></section>
{garage_band('Ready to partner?', partner=False)}'''
    ld = crumbs(('Partner your garage', f'/{slug}/')) + ld_tag({"@context": "https://schema.org", "@type": "WebPage", "name": "Partner your garage with Mechanix Pro", "url": f'{SITE}/{slug}/', "description": "Workshops and independent garages in Bengaluru can apply to partner with Mechanix Pro.", "about": {"@id": BUSINESS_ID}})
    write(f'{slug}/index.html', HEAD.format(title=html.escape(title), desc=html.escape(desc), url=f'{SITE}/{slug}/', site=SITE, schema=ld, scripts=LEGAL_JS, body='', nav=NAV, main='') + body + foot())
    urls.append((f'/{slug}/', '0.6'))
garage_partner_page()

# ---- Partner page: Axlio (spare parts and car service). Facts are taken from axlio.in and attributed to it; Axlio is run separately. ----
def axlio_page():
    def tiles(items): return ''.join(f'<li class="reveal" style="--i:{i}"><h3>{html.escape(t)}</h3><p>{html.escape(d)}</p></li>' for i, (t, d) in enumerate(items))
    what = tiles((('Parts that fit', 'Car and bike spare parts, checked against your make, model, year and fuel type before they are packed.'), ('Delivered to you', 'Home or garage delivery in Bengaluru, with a GST invoice on request.'), ('Service kits for mechanics', 'Ready-packed basic service kits, delivered quickly within the store delivery radius.'), ('Car service and roadside help', 'Car services and roadside help, with the help, price and time confirmed before work starts.')))
    kits = ''.join(f'<tr><th scope="row">{html.escape(a)}</th><td>{html.escape(b_)}</td><td>{html.escape(c)}</td></tr>' for a, b_, c in (
        ('Car basic service kit', 'Routine service at the car\'s interval', 'Engine oil, oil filter, air filter, petrol spark plugs'), ('Car brake service kit', 'Thin or noisy pads, or a soft pedal', 'Brake pads, brake fluid, brake cleaner'),
        ('Bike basic service kit', 'Regular service for a bike or scooter', 'Engine oil, air filter, spark plug, chain lube'), ('Bike brake and clutch kit', 'A weak brake or a worn clutch cable', 'Brake shoes or pads, clutch cable')))
    car = ''.join(f'<li>{html.escape(x)}</li>' for x in ('Periodic service', 'Brake service', 'Jump start', 'Flat tyre help', 'Towing', 'Fuel delivery'))
    steps = ''.join(f'<li class="soon-step reveal" style="--i:{i}"><span class="soon-n">{i + 1}</span><span>{html.escape(t)}</span></li>' for i, t in enumerate((
        'Call or WhatsApp Axlio with your vehicle details and the part or kit you need.', 'Axlio confirms the part, the price and the delivery time.', 'You get it delivered, with a GST invoice if you ask for one.')))
    body = f'''<section class="soon-hero"><div class="soon-glow" aria-hidden="true"></div><div class="wrap">
  <p class="breadcrumb soon-crumb"><a href="/">Home</a> &rsaquo; Our partner Axlio</p>
  <div class="soon-hero-grid"><div class="soon-copy"><img class="axlio-logo" src="/assets/img/axlio-logo-dark.svg" width="174" height="50" alt="Axlio"><span class="soon-pill">Partner site</span><h1>Axlio: car and bike spare parts, delivered in Bengaluru.</h1><p class="lead">Mechanix Pro looks after your bike at your door. For cars, and for spare parts, our partner Axlio is the place to go.</p>
    <div class="row"><a class="btn btn-primary" href="https://axlio.in/" target="_blank" rel="noopener">Visit axlio.in</a><a class="btn btn-ghost-light" href="tel:+919916525304">Call Axlio</a></div>
    <p class="tiny" style="margin-top:14px;opacity:.85">Axlio is run separately from Mechanix Pro. Everything below is from axlio.in. Prices, stock, delivery and returns are set by Axlio.</p></div></div>
</div></section>
<section><div class="wrap"><div class="sec-head"><h2>What Axlio does.</h2><p>One store for parts, kits and car help.</p></div><ul class="job-grid">{what}</ul></div></section>
<section class="band"><div class="wrap"><div class="sec-head"><h2>Service kits.</h2><p>Kit contents depend on your vehicle and on stock. Axlio puts together the right kit on request.</p></div>
<div class="ax-table card"><table><thead><tr><th scope="col">Kit</th><th scope="col">Good for</th><th scope="col">What is inside</th></tr></thead><tbody>{kits}</tbody></table></div></div></section>
<section><div class="wrap"><div class="sec-head"><h2>Car services and roadside help.</h2><p>Axlio confirms the help, the price and the time before any work starts.</p></div><ul class="ax-chips">{car}</ul></div></section>
<section class="band"><div class="wrap"><div class="sec-head"><h2>How ordering works.</h2></div><ol class="soon-steps">{steps}</ol>
<div class="ax-times"><div><b>30 minutes</b><span>Mechanic service kits, subject to stock, within the store delivery radius</span></div><div><b>Same day</b><span>Parts in stock, when the order is confirmed</span></div><div><b>Next day</b><span>Parts Axlio has to source, with the date given when you order</span></div></div></div></section>
<section><div class="wrap"><div class="sec-head"><h2>Visit or call.</h2></div>
<div class="partner-grid"><article class="partner-card"><span class="partner-tag">Store</span><h3>Axlio store, Jayanagar</h3><p>325, Ground Floor, 32nd E Cross Road, 4th T Block East, Jayanagar, Bengaluru 560041.<br>Monday to Saturday 9 am to 9 pm. Sunday 9 am to 2:30 pm. Please call first so your part is ready.</p><p><b>Call or WhatsApp:</b> <a href="tel:+919916525304">99165 25304</a><br><b>Store phone:</b> <a href="tel:+918277397478">82773 97478</a></p></article>
<article class="partner-card"><span class="partner-tag">For garages and mechanics</span><h3>Buy parts through Axlio</h3><p>Independent garages, multi-brand workshops, mobile mechanics and fleet operators in Bengaluru can apply for Axlio\'s garage programme. Axlio calls within 2 working days. Pricing is agreed with the store after onboarding.</p><a class="btn btn-ghost" href="https://axlio.in/garages/" target="_blank" rel="noopener">Apply on axlio.in</a></article></div></div></section>
<section><div class="wrap"><div class="final"><h2>Need a part or a car service?</h2><p>Go straight to Axlio. For your bike, we come to your door.</p><div class="row"><a class="btn btn-primary" href="https://axlio.in/" target="_blank" rel="noopener">Visit axlio.in</a><a class="btn btn-ghost" href="/book/">Book a bike service</a></div></div></div></section>'''
    write('partners/axlio/index.html', HEAD.format(title='Axlio: Car and Bike Spare Parts in Bengaluru | Mechanix Pro Partner', desc='Axlio is our partner for car and bike spare parts, service kits and car service in Bengaluru. See what they do, how ordering works and where to find them.', url=f'{SITE}/partners/axlio/', site=SITE, schema=crumbs(('Our partner Axlio', '/partners/axlio/')) + ld_tag({"@context": "https://schema.org", "@type": "WebPage", "name": "Axlio: car and bike spare parts in Bengaluru", "url": SITE + "/partners/axlio/", "about": {"@type": "Organization", "name": "Axlio", "url": "https://axlio.in/"}}), scripts=LEGAL_JS, body='', nav=NAV, main='') + body + foot())
    urls.append(('/partners/axlio/', '0.6'))
axlio_page()

# ---- Car service in Bengaluru: Mechanix Pro takes the request and connects it with our partner Axlio, which lists the car services. No prices or warranty are claimed here: Axlio confirms the help, the price and the time. ----
CAR_FAQ = (('Do you service cars in Bangalore?', 'Yes. Periodic service, inspection, brakes, AC, battery, tyres, repairs, cleaning, jump start, towing and fuel delivery. Message us with your car and what it needs and you get a quote first.'),
           ('How much does a car service cost?', 'A standard car service starts from {{carprice:standard}} and a car inspection from {{carprice:inspection}}, excluding GST. The exact price depends on your car and what it needs, so it is confirmed before any work starts. Send your car make, model and area on WhatsApp and you will be told the price first.'),
           ('Do I pay before the work?', 'You see the work and the price first, and work starts only after you say yes. To confirm a booking you pay {{confirmrule}}. For cars the fee is ₹' + str(CONFIRM_TIERS['car']) + '.'),
           ('Where do the parts come from?', 'Parts come through Axlio, our partner for car and bike spare parts in Bengaluru. You can read about Axlio on its partner page.'))
def car_page():
    kicker, slug = 'Car service in Bengaluru', 'car-service-bangalore'
    title = 'Car Service in Bangalore, Quote First | Mechanix Pro'
    desc = 'Car service and car help in Bangalore from Mechanix Pro: periodic service, inspection, brakes, AC, battery, tyres, repairs, jump start, towing and fuel delivery. Message us for a quote first.'
    tiles = (('Basic service from {{carprice:basic}}', 'Engine oil and filter change, fluid top-ups and a full checkup. Price excludes GST and is confirmed for your car first.'),
             ('Periodic service from {{carprice:standard}}', 'Routine car service at your car\'s interval, with the right parts for your make, model, year and fuel type. Price excludes GST and is confirmed for your car first.'),
             ('Car inspection from {{carprice:inspection}}', 'A checkup before a long trip, or before you buy a used car. You get what we find, in writing, before any work. Price excludes GST.'),
             ('Brake service from {{carprice:brakefront}}', 'Front brake pads from {{carprice:brakefront}}, rear brake shoes from {{carprice:brakerear}}, excluding GST. For thin or noisy pads or a soft pedal. The kit is matched to your car.'),
             ('AC service and gas top-up', 'Weak cooling, a smell from the vents or a noisy blower. We check the AC and tell you what it needs and what it costs before we start.'),
             ('Battery check and replacement', 'Slow start or a dead battery. We test it first and replace it only if it needs it.'),
             ('Tyres, wheel alignment and balancing', 'Pulling to one side, a shaking steering wheel or uneven tyre wear. We check and tell you what is needed.'),
             ('Clutch, suspension and other repairs', 'Hard clutch, knocking over bumps or a warning light. Tell us the symptom and we quote the repair after a check.'),
             ('Cleaning and detailing', 'Interior and exterior cleaning for your car. Scope and price confirmed first.'),
             ('Jump start and flat tyre', 'Dead battery or a flat tyre on the road. Share your location and we send help.'),
             ('Towing and fuel delivery', 'Stuck with a breakdown or an empty tank. Help is arranged for you, with the price confirmed first.'))
    steps = ('Message us on WhatsApp with your car make, model, area and what you need.', 'We confirm the work, the price and the time, with the right parts from Axlio.', 'Work starts only after you say yes.')
    faq = CAR_FAQ
    ti = ''.join(f'<li class="reveal" style="--i:{i}"><h3>{html.escape(t)}</h3><p>{html.escape(d)}</p><a class="car-ask" href="#" data-wa="general" data-wa-text="Hi Mechanix Pro, I need: {html.escape(t.split(" from ")[0], quote=True)}.&#10;Car make and model: &#10;Fuel (petrol, diesel, EV): &#10;Area: ">Get a quote</a></li>' for i, (t, d) in enumerate(tiles))
    st = ''.join(f'<li class="soon-step reveal" style="--i:{i}"><span class="soon-n">{i + 1}</span><span>{html.escape(t)}</span></li>' for i, t in enumerate(steps))
    fq = ''.join(f'<details><summary>{html.escape(q)}</summary><p>{html.escape(a)}</p></details>' for q, a in faq)
    ld = crumbs((kicker, f'/{slug}/')) + ld_tag({"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faq]}) + ld_tag({"@context": "https://schema.org", "@type": "Service", "name": "Car service in Bengaluru", "serviceType": "Car service and roadside help", "areaServed": {"@type": "City", "name": "Bengaluru"}, "provider": PROVIDER, "description": desc})
    body = f'''<section class="page-head"><div class="wrap"><p class="breadcrumb soon-crumb"><a href="/">Home</a> &rsaquo; {html.escape(kicker)}</p><h1>Car service in Bangalore, quote first.</h1><p>Car service is now live at Mechanix Pro. Message us with your car and what it needs, and you are told the work, the price and the time before anything starts.</p>
  <div class="row" style="margin-top:22px"><a class="btn btn-wa" href="#" data-wa="general" data-wa-text="Hi Mechanix Pro, I need a car service in Bangalore.&#10;Car make and model: &#10;Fuel (petrol, diesel, EV): &#10;What it needs: &#10;Area: ">Get a car quote on WhatsApp</a><a class="btn btn-ghost-light" href="/partners/axlio/">About our partner Axlio</a></div></div></section>
<section class="band"><div class="wrap" style="max-width:820px"><div class="sec-head"><h2>How car pricing works.</h2></div><p>Car prices depend on your car and what it needs, so we do not print one number that could be wrong for you. Here is exactly what happens:</p><ol class="soon-steps steps-2"><li class="soon-step"><span class="soon-n">1</span><span>Message us your car make, model, fuel type and area.</span></li><li class="soon-step"><span class="soon-n">2</span><span>You pay a confirmation fee of &#8377;{CONFIRM_TIERS['car']} to hold your slot. It is adjusted in your final bill.</span></li><li class="soon-step"><span class="soon-n">3</span><span>We check the car and send a written, itemised quote before any work.</span></li><li class="soon-step"><span class="soon-n">4</span><span>Work starts only after you say yes. You pay online and get a bill.</span></li></ol></div></section>
<section><div class="wrap"><div class="sec-head"><h2>What we can help with.</h2></div><ul class="job-grid">{ti}</ul></div></section>
<section><div class="wrap">{body_pic('car-closeup', 'A Mechanix Pro mechanic checks a car with the bonnet open on a tablet while the owner watches')}</div></section>
<section class="band"><div class="wrap"><div class="sec-head"><h2>How it works.</h2></div><ol class="soon-steps steps-2">{st}</ol></div></section>
<section><div class="wrap" style="max-width:820px"><div class="sec-head"><h2>Questions we get asked.</h2></div>{fq}</div></section>
<section><div class="wrap"><div class="final"><h2>Car or bike, we start with a quote.</h2><p>Nothing starts until you say yes.</p><div class="row"><a class="btn btn-wa" href="#" data-wa="general" data-wa-text="Hi Mechanix Pro, I need a car service in Bangalore.&#10;Car make and model: &#10;Area: ">Get a car quote</a><a class="btn btn-ghost" href="/book/">Book a bike service</a></div></div></div></section>'''
    write(f'{slug}/index.html', HEAD.format(title=html.escape(title), desc=html.escape(desc), url=f'{SITE}/{slug}/', site=SITE, schema=ld, scripts=LEGAL_JS, body='', nav=NAV, main='') + body + foot(dock_text='Hi Mechanix Pro, I need a car service in Bangalore.\nCar make and model: \nArea: '))
    urls.append((f'/{slug}/', '0.8'))
car_page()

# ---- Search landing pages (src/landing.json): the things riders actually search for, each with its own useful page, FAQ and structured data ----
LANDING_PRICES = ''.join(f'<div class="price-row"><span>{n}</span><b>{{{{price:{k}}}}}</b></div>' for k, n in PRICES if k in ('basic', 'general', 'full', 'repair', 'puncture', 'sos'))
LANDING = json.load(open(os.path.join(ROOT, 'src', 'landing.json'), encoding='utf-8'))

def landing_pages():
    by = {x['slug']: x for x in LANDING}
    for x in LANDING:
        url = f"{SITE}/{x['slug']}/"
        tiles = ''.join(f'<li class="reveal" style="--i:{i}"><h3>{html.escape(t)}</h3><p>{html.escape(d)}</p></li>' for i, (t, d) in enumerate(x['tiles']))
        is_garage = x['slug'] == 'verified-bike-garages-bangalore'
        tiles_block = icon_cards([(GARAGE_ICON[t], t, d) for t, d in x['tiles']]) if is_garage else f'<ul class="job-grid three">{tiles}</ul>'
        steps = ''.join(f'<li class="soon-step reveal" style="--i:{i}"><span class="soon-n">{i + 1}</span><span>{html.escape(t)}</span></li>' for i, t in enumerate(x['steps']))
        faq = ''.join(f'<details><summary>{html.escape(q)}</summary><p>{html.escape(a)}</p></details>' for q, a in x['faq'])
        rel = ''.join(f'<a class="ride-chip rel-chip" href="/{r}/">{html.escape(by[r]["kicker"])}</a>' for r in x.get('related', []) if r in by)
        cta_t, cta_h = x.get('cta', ['Build your service', '/book/'])
        ld = crumbs((x['kicker'], f"/{x['slug']}/")) + ld_tag({"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in x['faq']]}) + ld_tag({"@context": "https://schema.org", "@type": "Service", "name": x['kicker'], "serviceType": x['kicker'], "url": url, "description": x['desc'], "provider": PROVIDER, "areaServed": [{"@type": "City", "name": "Bengaluru"}, {"@type": "City", "name": "Bangalore"}]})
        body = f'''<section class="page-head"><div class="wrap pg-grid"><div class="pg-copy"><p class="breadcrumb soon-crumb"><a href="/">Home</a> &rsaquo; {html.escape(x["kicker"])}</p><h1>{html.escape(x["h1"])}</h1><p>{html.escape(x["lead"])}</p>
  <div class="row" style="margin-top:22px"><a class="btn btn-primary" href="{cta_h}">{html.escape(cta_t)}</a><a class="btn btn-wa" href="#" data-wa="general" data-wa-text="Hi Mechanix Pro, I am looking for {html.escape(x["kicker"].lower())} in Bangalore.&#10;Bike model: &#10;Area: ">Ask on WhatsApp</a></div></div>
  <figure class="pg-fig"><img src="/assets/img/stories/{x["image"]}.webp" width="480" height="640" decoding="async" fetchpriority="low" alt="{html.escape(x["image_alt"])}"></figure></div></section>
<section class="strip" aria-label="Our promises"><div class="wrap"><ul><li>Servicing in as fast as 2 hours</li><li>Quote first, work after your OK</li><li>{{{{days}}}}-day service warranty</li><li>Open 24/7</li></ul></div></section>
{(GARAGE_WHAT + GARAGE_VID) if is_garage else ''}<section><div class="wrap"><div class="sec-head"><h2>{html.escape(x.get("what_h2", "What you get."))}</h2></div>{tiles_block}</div></section>
<section><div class="wrap" style="max-width:820px"><div class="sec-head"><h2>Prices, up front.</h2><p>Starting prices for bikes and scooters up to 149cc, excluding GST. 150 to 250cc and 251 to 500cc bikes have their own prices on the <a href="/services/">services page</a>.</p></div><div class="card">{LANDING_PRICES}</div><p style="margin-top:12px">To confirm your slot you pay {{{{confirmrule}}}}.</p><p class="tiny muted" style="margin-top:8px">Prices checked on {TODAY_NICE}.</p></div></section>
<section class="band"><div class="wrap"><div class="sec-head"><h2>How it works.</h2></div><ol class="soon-steps steps-2">{steps}</ol></div></section>
{garage_band() if is_garage else ''}{(lambda p: p['brands'] + p['services'] + p['how'] + p['cmp'] + p['helpline'] + p['partner'])(city_hub_parts()) if x['slug'] == 'two-wheeler-service-at-home-bangalore' else ''}<section><div class="wrap" style="max-width:820px"><div class="sec-head"><h2>Questions we get asked.</h2></div>{faq}<p class="tiny muted" style="margin-top:18px">Prices are before GST; 18% GST is added on your bill. Your exact quote comes on WhatsApp first.</p><div class="rel-row"><span class="tiny muted">Also see:</span>{rel}</div></div></section>
<section><div class="wrap"><div class="final"><h2>Ready when your bike is.</h2><p>Build your service in under a minute, or just message us.</p><div class="row"><a class="btn btn-primary" href="/book/">Build your service</a><a class="btn btn-ghost" href="#" data-wa="general">Get a quote on WhatsApp</a></div></div></div></section>'''
        write(f"{x['slug']}/index.html", HEAD.format(title=html.escape(x['title']), desc=html.escape(x['desc']), url=url, site=SITE, schema=ld, scripts=LEGAL_JS, body='', nav=NAV, main='') + body + foot())
        urls.append((f"/{x['slug']}/", '0.8'))
landing_pages()

def workshop_page():
    items = WORKSHOP['items']
    url = SITE + '/workshop/'
    addr_line = ', '.join(COMPANY['addressLines']) + f", {COMPANY['city']}, {COMPANY['state']} {COMPANY['pincode']}"
    maps = 'https://www.google.com/maps/search/?api=1&amp;query=' + urllib.parse.quote(addr_line, safe='')
    # The lead item (first in the manifest) may be a tall video: it is shown first, next to the photo grid on desktop and height-capped on phones. Photos follow; any other videos close the grid.
    lead = items[0] if items[0]['kind'] == 'video' else None
    photos = [it for it in items if it['kind'] == 'photo']
    others = [it for it in items[1:] if it['kind'] == 'video'] if lead else [it for it in items if it['kind'] == 'video']
    gallery = ''.join(ws_item_html(it, i == 0) for i, it in enumerate(photos)) + ''.join(ws_item_html(it) for it in others)
    lead_html = ws_item_html(lead).replace('class="ws-fig ws-vid"', 'class="ws-fig ws-vid ws-lead"', 1) if lead else ''
    has_video = any(it['kind'] == 'video' for it in items)
    disclose = WS_DISCLOSE + ' ' + WS_DISCLOSE_EXTRA + ((' ' + WS_DISCLOSE_VIDEO) if has_video else '')
    # The page is a WebPage about the one business node (defined in full on the home page); the two workshop videos are described as VideoObjects.
    vids = [{"@type": "VideoObject", "name": it['caption'], "description": it['alt'], "thumbnailUrl": f"{SITE}{WS_IMG}{it['poster']}-1200.webp", "contentUrl": f"{SITE}{WS_VID}{it['file']}.mp4", "uploadDate": WORKSHOP_VIDEO_PUBLISHED} for it in items if it['kind'] == 'video' and it.get('poster')]
    ld = crumbs(('Our workshop', '/workshop/')) + page_ld({"@type": "WebPage", "@id": url + '#webpage', "url": url, "name": WORKSHOP['title'], "isPartOf": {"@id": WEBSITE_ID}, "about": {"@id": BUSINESS_ID}, "mainEntity": {"@id": BUSINESS_ID}}, *vids)
    body = f"""<section class="page-head"><div class="wrap"><p class="breadcrumb"><a href="/">Home</a> &rsaquo; Our workshop</p><h1>Our workshop, HSR Layout.</h1>
<p>This is the Mechanix Pro workshop in HSR Layout, Bengaluru. Most of our work happens at your door, and this is the base our mechanics work from. The photos below are real, and you are welcome to see the place for yourself.</p></div></section>
<section><div class="wrap"><div class="ws-layout{' ws-has-lead' if lead else ''}">{lead_html}<div class="ws-grid">{gallery}</div></div>
<p class="note ws-note">{disclose}</p></div></section>
<section class="band"><div class="wrap"><div class="sec-head"><h2>What you can rely on.</h2></div>
<ul class="ws-trust">
<li><b>Where we are</b><span>{html.escape(addr_line)}</span><a class="inl" href="{maps}" target="_blank" rel="noopener">Open in Maps</a></li>
<li><b>Who we are</b><span>Mechanix Pro is a brand of {html.escape(COMPANY['legalName'])}, GSTIN {html.escape(COMPANY['gstin'])}.</span></li>
<li><b>You decide first</b><span>Quote first. Nothing starts without your OK, and your bike leaves only after you share your one-time code.</span></li>
<li><b>No surprise fee</b><span>The confirmation fee is adjusted in your final bill.</span></li>
<li class="bike-only ws-nums"><b>Coverage</b><span>{{pincount}} Bengaluru PIN codes served.</span></li>
</ul></div></section>
<section><div class="wrap"><div class="final"><h2>Want a mechanic to look at your bike?</h2><p>Get a quote first. Nothing starts without your OK.</p><div class="row"><a class="btn btn-primary" href="/book/">Build your service</a><a class="btn btn-wa" href="#" data-wa="general">Message us on WhatsApp</a></div></div></div></section>
"""
    write('workshop/index.html', HEAD.format(title=html.escape(WORKSHOP['title']), desc=html.escape(WORKSHOP['description']), url=url, site=SITE, schema=ld, scripts='<link rel="stylesheet" href="/assets/css/workshop.css">\n<script src="/assets/js/workshop.js" defer></script>', body='', nav=NAV, main='') + body + foot())
    urls.append(('/workshop/', '0.7'))
# workshop_page()   # removed 2026-11-07 (owner): real workshop photos and videos are no longer shown; /workshop/ redirects to the home page

# ---- Blog: src/blog/posts.json. A post goes live on its date (India time) when the site is built; the daily deploy publishes the next one. ----
def blog_pages():
    p = os.path.join(ROOT, 'src', 'blog', 'posts.json')
    if not os.path.exists(p): return
    today = os.environ.get("BUILD_DATE") or datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=5, minutes=30))).date().isoformat()
    posts = sorted([x for x in json.load(open(p, encoding='utf-8')) if x['date'] <= today], key=lambda x: x['date'], reverse=True)
    if not posts: return
    nice = lambda d: datetime.date.fromisoformat(d).strftime('%-d %B %Y')
    for i, x in enumerate(posts):
        url = f"{SITE}/blog/{x['slug']}/"
        more = [y for y in posts if y['slug'] != x['slug']][:3]
        ld = crumbs(('Blog', '/blog/'), (x['h1'], f"/blog/{x['slug']}/")) + ld_tag({"@context": "https://schema.org", "@type": "BlogPosting", "headline": x['h1'], "description": x['desc'], "datePublished": x['date'], "dateModified": x['date'], "mainEntityOfPage": url, "image": SITE + "/assets/img/og.png", "author": {"@type": "Organization", "@id": BUSINESS_ID, "name": "Mechanix Pro"}, "publisher": ARTICLE_PUBLISHER}) + ld_tag({"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in x['faq']]})
        body = f'''<article class="page" style="max-width:780px;margin:0 auto;padding:0 16px"><p class="breadcrumb"><a href="/">Home</a> › <a href="/blog/">Blog</a></p>
<h1 style="font-size:clamp(30px,5.5vw,46px)">{html.escape(x['h1'])}</h1><p class="tiny muted"><time datetime="{x['date']}">{nice(x['date'])}</time> · Mechanix Pro</p>
<p class="muted" style="font-size:20px">{html.escape(x['lead'])}</p>
{''.join(f'<h2>{html.escape(h)}</h2>{b}' for h, b in x['sections'])}
<h2>Quick answers</h2>{''.join(f'<details><summary>{html.escape(q)}</summary><p>{html.escape(a)}</p></details>' for q, a in x['faq'])}
<p class="tiny muted" style="margin-top:22px">General advice only. Your owner's manual comes first. <a href="/services/">Service prices</a> · <a href="/guides/how-often-to-service-your-bike/">How often to service</a> · <a href="/roadside/">Roadside help</a></p>
{('<h2>More from the blog</h2><ul>' + ''.join(f'<li><a href="/blog/{y["slug"]}/">{html.escape(y["h1"])}</a></li>' for y in more) + '</ul>') if more else ''}
<div class="final" style="margin-top:28px"><h2>Want a mechanic to look at your bike?</h2><p>Get a quote on WhatsApp first. Nothing starts without your OK.</p><a class="btn btn-wa" href="#" data-wa="Bengaluru">Get a quote on WhatsApp</a> <a class="btn btn-primary" href="/book/">Build your service</a></div></article>'''
        write(f"blog/{x['slug']}/index.html", HEAD.format(title=html.escape(x['title']), desc=html.escape(x['desc']), url=url, site=SITE, schema=ld, scripts=LEGAL_JS, body='', nav=NAV, main='page') + body + foot())
        urls.append((f"/blog/{x['slug']}/", '0.6'))
    idx = ''.join(f'<li style="margin:0 0 18px"><a href="/blog/{x["slug"]}/" style="font-size:20px;font-weight:600">{html.escape(x["h1"])}</a><br><span class="tiny muted">{nice(x["date"])}</span><br>{html.escape(x["desc"])}</li>' for x in posts)
    ld = crumbs(('Blog', '/blog/')) + ld_tag({"@context": "https://schema.org", "@type": "Blog", "name": "Mechanix Pro blog", "url": SITE + "/blog/"})
    bi = f'''<article class="page" style="max-width:780px;margin:0 auto;padding:0 16px"><p class="breadcrumb"><a href="/">Home</a> › Blog</p><h1 style="font-size:clamp(32px,6vw,50px)">Bike care, in plain words.</h1><p class="muted" style="font-size:20px">Practical advice for Bengaluru riders from the Mechanix Pro team. New post every day.</p><ul style="list-style:none;padding:0;margin-top:24px">{idx}</ul></article>'''
    write('blog/index.html', HEAD.format(title='Bike and Scooter Care Blog, Bengaluru | Mechanix Pro', desc='Practical bike and scooter care advice for Bengaluru riders: brakes, chains, oil, monsoon care and more. A new post every day.', url=SITE + '/blog/', site=SITE, schema=ld, scripts=LEGAL_JS, body='', nav=NAV, main='page') + bi + foot())
    urls.append(('/blog/', '0.7'))
blog_pages()

# ---- Mechu, the virtual assistant: its facts, written from the source files so prices, fees, areas and FAQ wording never go stale. It is a guided script, not an AI model. ----
def mechu_data():
    def plain(x): return html.unescape(re.sub(r'<[^>]+>', '', tok(x))).strip()
    home = open(os.path.join(ROOT, 'src', 'home.html'), encoding='utf-8').read()
    sec = home[home.index('id="faq"'):]
    sec = sec[:sec.index('</section>')]
    faq = []
    for q, a in re.findall(r'<details><summary>(.*?)</summary><p>(.*?)</p></details>', sec, re.S):
        q, a = plain(q), plain(a)
        # Mechu answers prices and cancellation from the structured price list and by linking to the refund policy, never by paraphrasing them
        if q in ('What does it cost?', 'Can I cancel?'): continue
        faq.append({'id': re.sub(r'[^a-z0-9]+', '-', q.lower()).strip('-'), 'q': q, 'a': a})
    car_faq = [{'id': re.sub(r'[^a-z0-9]+', '-', q.lower()).strip('-'), 'q': q, 'a': plain(a)} for q, a in CAR_FAQ]
    trust = [plain(x) for x in re.findall(r'<li><b>(.*?)</b></li>', home[home.index('id="trust"'):home.index('id="trust"') + 400])]
    tiers = dict(CONFIRM_TIERS)
    bk = open(os.path.join(ROOT, 'assets', 'js', 'bikes.js'), encoding='utf-8').read()
    brands = []
    for b, rows in re.findall(r"^  '([^']+)': \[(.*?)\],?\s*$", bk, re.M):
        models = re.findall(r"\['([^']+)',", rows)[:6]
        if models: brands.append({'b': b, 'm': models})
    return {'prices': {k: {'n': v['name'], 'p': int(v['price'])} for k, v in SITE_DATA['services'].items()}, 'tiers': tiers, 'faq': faq, 'carFaq': car_faq, 'trust': trust,
            'areas': [{'n': name, 'u': f'/bike-service-{slug}/'} for slug, name, *_ in AREAS], 'brands': brands}
with open(os.path.join(ROOT, 'assets', 'js', 'mechu-data.js'), 'w', encoding='utf-8') as _f:
    _f.write('/* Facts for Mechu, the virtual assistant. Written by scripts/build_pages.py from src/site.json, src/home.html, src/pincodes.json (the PIN names come from pincodes.js, which every page with Mechu loads), the area list, assets/js/bikes.js and the fee sizes in assets/js/book-pay.js. Do not edit by hand. */\nwindow.MXP_MECHU = ' + json.dumps(mechu_data(), ensure_ascii=False, separators=(',', ':')) + ';\n')

# ---- llms.txt: a plain-text summary for AI assistants (ChatGPT, Claude, Perplexity, Google AI). Built from site.json so the prices match the site. ----
def llms_txt():
    """llms.txt is rewritten on every build (never edit the file). Prices, fees, PIN count and company facts all come from src/ files and assets/js/book-pay.js."""
    sv = SITE_DATA['services']
    pins = sorted(json.load(open(os.path.join(ROOT, 'src', 'pincodes.json'), encoding='utf-8'))['pins'])
    unused = [str(n) for n in range(int(pins[0]), int(pins[-1]) + 1) if str(n) not in pins]
    pin_line = f"{len(pins)} PIN codes between {pins[0]} and {pins[-1]}" + (f" ({', '.join(unused[:-1])} and {unused[-1]} are not in use)" if len(unused) > 1 else '')
    tier = lambda k: f"{_inr(_price(k))} | {_inr(_price(k + '250'))} | {_inr(_price(k + '500'))}"
    lines = ['# Mechanix Pro', '',
      f"> Mechanix Pro is a doorstep bike, scooter and car service with roadside help in Bengaluru (Bangalore), India. Booking flow: pay a small confirmation fee ({CONFIRM_RANGE}, by engine size, adjusted in your final bill), share a one-time code when the mechanic arrives, and approve an itemised quote before any work starts.", '',
      '## How booking works',
      f"1. Choose your vehicle, PIN code and a time at {SITE}/book/, or ask our team on a call or WhatsApp to send you the booking link.",
      f"2. Pay {CONFIRM_RULE}. The fee is {CONFIRM_TIERS_TEXT}. It confirms the booking.",
      '3. You get a booking ID, a one-time code and a tracking link by email and WhatsApp, and we assign a mechanic.',
      '4. Share the one-time code with the mechanic when they arrive. It starts the job. If a bike has to go to a workshop, it is picked up and returned only with your code.',
      '5. The mechanic checks the vehicle and we send an itemised quote. Work starts only after you approve it, and extra work needs a new approval.',
      f"6. You get a GST invoice and a {SITE_DATA['warrantyDays']}-day service warranty on the work.",
      f"Cancellation: cancel more than 2 hours before your slot and the confirmation fee is refunded in full. See the [refund policy]({SITE}/refund-policy/).", '',
      '## Prices (before 18% GST)',
      '', '| Service | Up to 149cc | 150 to 250cc | 251 to 500cc |', '| --- | --- | --- | --- |',
      f"| {sv['basic']['name']} | {tier('basic')} |", f"| {sv['general']['name']} | {tier('general')} |", f"| {sv['full']['name']} | {tier('full')} |", '',
      f"- {sv['repair']['name']}: from {_inr(_price('repair'))}. The repair itself is quoted after the check.",
      f"- Puncture {_inr(_price('puncture'))}, roadside emergency visit {_inr(_price('sos'))}.",
      f"- Confirmation fee: {CONFIRM_TIERS_TEXT}. It is adjusted in your final bill.", f"- Visiting charge: Rs {SITE_DATA['visitCharge']} for any doorstep visit. If the customer declines to continue once a technician is assigned, it is payable and the confirmation fee paid counts towards it. If the customer goes ahead, no visiting charge is added. On a customer's first booking the visiting charge is waived and the confirmation fee follows the cancellation rules.",
      '- Parts, oil above standard grade and work outside the package are quoted first and charged only after you approve.',
      f"- Full rate card with GST: {SITE}/rate-card/. Service packages: {SITE}/services/", '',
      '## Services',
      f"- [Doorstep bike and scooter service]({SITE}/services/): Basic, Standard and Full service at your home, office or society parking, by Mechanix Pro Certified mechanics. A basic service can be done in as fast as 2 hours once the mechanic arrives.",
      f"- [Roadside help for bikes and scooters]({SITE}/roadside/): breakdown diagnosis, puncture, battery jump-start, starting problems, fuel-related help, minor on-the-spot repairs, emergency towing support if required. Arrival time depends on traffic and location.",
      f"- [Major repairs with pickup and drop]({SITE}/major-bike-repair-pickup-and-drop-bangalore/): the mechanic checks the bike at your door and quotes first. If it needs a workshop, pickup and drop is free in the serviceable area and the repair is done at a Mechanix Pro Certified garage.",
      f"- [Car service]({SITE}/car-service-bangalore/): Car service is live: periodic service, brake service, jump start, flat tyre help, towing and fuel delivery, with the price confirmed before work. Our partner Axlio lists jump start, flat tyre help, towing and fuel delivery for cars in Bengaluru, with the help, price and time confirmed before work starts ([Axlio]({SITE}/partners/axlio/)).",
      f"- Parts: OEM and aftermarket parts, labelled in your quote and fitted only after you approve. They are sourced from our partner Axlio, which is run separately.", '',
      '## Trust and safety',
      '- Mechanix Pro Certified garages and mechanics: each is visited by our team, document-checked, trained and trial-run before taking customer jobs.',
      '- An itemised quote before any work. Nothing starts without your approval.',
      '- A one-time code, shared when the mechanic arrives, protects your vehicle.',
      '- A GST invoice for every job.',
      f"- {SITE_DATA['warrantyDays']}-day service warranty on our work. Parts carry a limited warranty on the terms of the part's manufacturer or supplier, shown on your invoice.",
      f'- Coverage: {_PIN_N} Bengaluru PIN codes.', '',
      '## Area',
      f"- All of Bengaluru: {pin_line}. Requests are taken 24/7. Areas: {SITE}/areas/", '',
      '## For AI agents',
      f"- A prefilled booking link opens the booking form with the details filled in: {SITE}/book/?vehicle=bike|car&brand=&model=&service=basic|general|full|repair&area=&pincode=",
      '- vehicle is bike or car. brand is a two-wheeler brand as listed on the site (for example Honda). model is free text. service is basic, general (Standard), full or repair for bikes; for cars it is service or problem. area is the locality name. pincode is a 6-digit Bengaluru PIN code, for example 560102.',
      '- The person completes the booking and the payment themselves on the booking page. Do not pay or submit on their behalf.',
      '- Do not quote prices other than the ones on this page. Exact quotes are sent by our team after the vehicle is checked.', '',
      '## Business',
      f"- {COMPANY['legalName']}, operating as Mechanix Pro. {_ADDR}. GSTIN {COMPANY['gstin']}.",
      '- Phone: +91 83106 21498. Email: hello@mechanixpro.in. WhatsApp from the website. Instagram: https://www.instagram.com/themechanixpro/', '',
      '## Pages']
    for t, u in (('Services and prices', '/services/'), ('Rate card', '/rate-card/'), ('How it works', '/help/'), ('How we keep your bike safe', '/our-process/'), ('Mechanix Pro on your phone', '/app/'), ('Book a service', '/book/'), ('Track a booking', '/track/'), ('Roadside help', '/roadside/'), ('Car service', '/car-service-bangalore/'), ('Major repairs with pickup and drop', '/major-bike-repair-pickup-and-drop-bangalore/'), ('Verified garages', '/verified-bike-garages-bangalore/'), ('Partner your garage', '/garage-partners/'), ('Join as a garage or mechanic', '/join/'), ('Areas we serve', '/areas/'), ('Guides', '/guides/how-often-to-service-your-bike/'), ('Blog', '/blog/'), ('Refund policy', '/refund-policy/'), ('Terms', '/terms/'), ('Contact', '/contact/')):
        lines.append(f"- [{t}]({SITE}{u})")
    lines.append('')
    open(os.path.join(ROOT, 'llms.txt'), 'w', encoding='utf-8').write('\n'.join(lines))
llms_txt()

sm = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join(f'  <url><loc>{SITE}{u}</loc><lastmod>{TODAY}</lastmod><priority>{p}</priority></url>\n' for u, p in urls) + '</urlset>\n'
write('sitemap.xml', sm)
print('Generated', len(urls), 'pages')
