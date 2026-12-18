#!/usr/bin/env python3
"""Generate static, crawler-readable pages for dallaBusan (policy + guides).
Run: python3 scripts/generate-static-pages.py  (from repo root)
Outputs into apps/web/public/. Articles live in scripts/guides-data.py.
"""
import html, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from guides_data import GUIDES

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'apps', 'web', 'public')
SITE = 'https://dallabusan.com'
ADSENSE = 'ca-pub-9707649247569634'
# TODO(owner): replace with a real monitored inbox before AdSense re-review.
CONTACT_EMAIL = 'ldu060303@gmail.com'

CSS = """
:root{--ink:#17324a;--muted:#5b6b7a;--line:#dfe7ee;--accent:#0b6fa4;--bg:#fbfcfd}
*{box-sizing:border-box}body{margin:0;font-family:-apple-system,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;color:var(--ink);background:var(--bg);line-height:1.75}
header.site{border-bottom:1px solid var(--line);background:#fff}
.wrap{max-width:860px;margin:0 auto;padding:0 20px}
header.site .wrap{display:flex;align-items:center;gap:22px;padding-top:14px;padding-bottom:14px;flex-wrap:wrap}
.brand{font-weight:800;font-size:20px;color:var(--ink);text-decoration:none}
nav.main{display:flex;gap:16px;flex-wrap:wrap;font-size:14px}
nav.main a{color:var(--muted);text-decoration:none}nav.main a:hover{color:var(--accent)}
main{padding:36px 0 56px}
h1{font-size:32px;line-height:1.3;margin:0 0 8px}h2{font-size:21px;margin:34px 0 8px}h3{font-size:17px;margin:24px 0 6px}
p,li{font-size:16px}.lede{color:var(--muted);font-size:17px}
.meta{color:var(--muted);font-size:13px;margin-bottom:24px}
a{color:var(--accent)}
.card{border:1px solid var(--line);border-radius:12px;padding:18px 20px;background:#fff;margin:14px 0}
.card h2{margin:0 0 6px;font-size:19px}.card p{margin:0;color:var(--muted);font-size:15px}
footer.site{border-top:1px solid var(--line);background:#fff;padding:28px 0 40px;font-size:14px;color:var(--muted)}
footer.site nav{display:flex;gap:16px;flex-wrap:wrap;margin-bottom:10px}
footer.site a{color:var(--muted);text-decoration:none}footer.site a:hover{color:var(--accent)}
form.contact{display:grid;gap:12px;max-width:560px;margin-top:20px}
form.contact label{font-size:14px;font-weight:600}
form.contact input,form.contact textarea{width:100%;padding:11px 12px;border:1px solid var(--line);border-radius:8px;font:inherit;font-size:15px;background:#fff}
form.contact button{justify-self:start;background:var(--accent);color:#fff;border:0;border-radius:8px;padding:11px 22px;font-size:15px;cursor:pointer}
.note{background:#eef6fb;border:1px solid #cfe6f3;border-radius:10px;padding:14px 16px;font-size:15px}
"""

def page(path, title, desc, body, extra=''):
    doc = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>{html.escape(title)} | dallaBusan</title>
<meta name="description" content="{html.escape(desc)}" />
<link rel="canonical" href="{SITE}{path}" />
<meta property="og:type" content="article" />
<meta property="og:site_name" content="dallaBusan" />
<meta property="og:title" content="{html.escape(title)} | dallaBusan" />
<meta property="og:description" content="{html.escape(desc)}" />
<meta property="og:url" content="{SITE}{path}" />
<meta name="google-adsense-account" content="{ADSENSE}" />
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client={ADSENSE}" crossorigin="anonymous"></script>
<style>{CSS}</style>
{extra}</head>
<body>
<header class="site"><div class="wrap">
<a class="brand" href="/">dallaBusan</a>
<nav class="main" aria-label="Main">
<a href="/">Home</a><a href="/courses">Courses</a><a href="/guides">Guides</a>
<a href="/food">Food</a><a href="/recommended">Recommended</a><a href="/about">About</a>
</nav></div></header>
<main><div class="wrap">
{body}
</div></main>
<footer class="site"><div class="wrap">
<nav aria-label="Footer">
<a href="/about">About Us</a><a href="/contact">Contact Us</a>
<a href="/privacy-policy">Privacy Policy</a><a href="/terms">Terms of Service</a>
<a href="/guides">Busan Travel Guides</a>
</nav>
<p>dallaBusan is a Busan-only travel guide and walking-course planner for international visitors.
Some links on this site are affiliate links; see our Terms of Service for details.</p>
<p>&copy; dallaBusan. All rights reserved.</p>
</div></footer>
</body>
</html>
"""
    out = os.path.join(ROOT, path.strip('/') + '.html') if path != '/' else os.path.join(ROOT, 'index-static.html')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, 'w', encoding='utf-8') as f:
        f.write(doc)
    return path

paths = []

# ---------------- About ----------------
paths.append(page('/about', 'About Us',
  'dallaBusan is a Busan-only travel guide and walking-course planner built for international visitors, curated from a local point of view.',
  """
<h1>About dallaBusan</h1>
<p class="lede">Your Busan. Walk it your way.</p>
<p>dallaBusan is a travel guide and walking-course planner devoted to a single city: Busan, South Korea's great port city on the southeast coast. We built dallaBusan for international visitors who arrive in Busan with limited time and a long list of places they have seen in photos — Gamcheon Culture Village, Haeundae Beach, Gwangalli at night, the Jagalchi fish market — but no clear sense of how those places connect, how long it takes to move between them, or which neighborhoods deserve a slow afternoon rather than a quick photo stop.</p>
<h2>What we do</h2>
<p>Our core tool lets you build your own Busan walking course: choose the places you want to see, put them in an order that makes geographic sense, pick a starting point, and follow the route on a map. Along the way, arrival missions and badges turn a simple itinerary into a small quest, because we believe the best way to know Busan is on foot — up its famous hillside stairways, along its coastal paths, and through its market alleys. No app install is required; everything runs in your mobile browser, and the site automatically adapts to your browser language.</p>
<p>Alongside the course builder we publish free, information-first travel guides: how the Busan metro works, which neighborhoods locals actually eat in, how to plan two or three days without backtracking across the city, what to pack for each season, and how money, transport cards, and night markets work in practice. These guides are written to be useful on their own, whether or not you ever book anything.</p>
<h2>How we curate</h2>
<p>Our curation starts from a local's point of view. Busan is not a smaller Seoul; it is a working port city of hills, bridges, beaches, and fishing harbors, and its best experiences are often the unpolished ones — a bowl of dwaeji-gukbap in a market alley, the blue hour over Gwangan Bridge, a hillside village where residents still hang laundry between the painted houses. We prioritize places that reward walking, neighborhoods with a genuine local food culture, and routes that respect your time: realistic transfer times, sensible start and end points near metro stations, and honest notes about stairs, hills, crowds, and weather.</p>
<p>Where we recommend bookable experiences — a day tour, a yacht cruise, a luggage delivery service — we keep the selection small and tied to the places in our courses, rather than listing hundreds of near-identical products. Prices and availability are provided by our booking partners and can change; we show when a price was last observed so you can judge for yourself.</p>
<h2>Who runs dallaBusan</h2>
<p>dallaBusan is an independent, Busan-focused project. We are not a travel agency and we do not sell tickets directly: bookings are completed on the websites of our partners (such as Klook, KKday, Trip.com, and Agoda), and some of those links are affiliate links that may earn us a commission at no extra cost to you. That commission helps keep the guides and the course builder free. Our editorial recommendations are made independently of those partnerships.</p>
<p>Questions, corrections, or a favorite Busan corner we should know about? We would love to hear from you via our <a href="/contact">contact page</a>.</p>
"""))

# ---------------- Contact ----------------
paths.append(page('/contact', 'Contact Us',
  'Contact the dallaBusan team with questions, corrections, or suggestions about Busan travel guides and walking courses.',
  f"""
<h1>Contact Us</h1>
<p class="lede">Questions about a guide, a correction to a course, or a Busan tip we should add? Get in touch.</p>
<p>The fastest way to reach the dallaBusan team is by email at
<strong>{CONTACT_EMAIL}</strong>. We read every message and typically reply within a few business days.
Please note that we cannot help with bookings, payments, refunds, or cancellations for tours and
tickets bought through our partners (Klook, KKday, Trip.com, Agoda) — for those, contact the
provider named on your booking confirmation directly.</p>
<p>When you write to us, it helps to include the page or course you are asking about and, for
corrections, what you observed on the ground (for example, changed opening hours or a closed
stairway). Busan changes quickly, and reader reports keep our guides accurate.</p>
<form class="contact" id="contact-form">
<label for="cf-name">Your name</label>
<input id="cf-name" name="name" type="text" autocomplete="name" required />
<label for="cf-email">Your email</label>
<input id="cf-email" name="email" type="email" autocomplete="email" required />
<label for="cf-subject">Subject</label>
<input id="cf-subject" name="subject" type="text" required />
<label for="cf-message">Message</label>
<textarea id="cf-message" name="message" rows="6" required></textarea>
<button type="submit">Send via your email app</button>
</form>
<p class="note">Submitting this form opens your email app with the message pre-filled, addressed to
{CONTACT_EMAIL}. Nothing is stored on our servers.</p>
<script>
document.getElementById('contact-form').addEventListener('submit', function (e) {{
  e.preventDefault();
  var f = e.target;
  var body = f.message.value + '\\n\\n— ' + f.name.value + ' (' + f.email.value + ')';
  window.location.href = 'mailto:{CONTACT_EMAIL}?subject=' +
    encodeURIComponent('[dallaBusan] ' + f.subject.value) + '&body=' + encodeURIComponent(body);
}});
</script>
"""))

# ---------------- Privacy Policy ----------------
paths.append(page('/privacy-policy', 'Privacy Policy',
  'How dallaBusan collects and uses data, including Google AdSense and DoubleClick cookies, third-party advertising, and how to opt out via Google Ads Settings.',
  f"""
<h1>Privacy Policy</h1>
<p class="meta">Last updated: December 19, 2026</p>
<p>This Privacy Policy explains what information dallaBusan ("we", "us", "our") collects when you
visit dallabusan.com, how we use it, and the choices you have. By using this website you agree to
the practices described below.</p>

<h2>Information we collect</h2>
<p>We collect limited information in three ways. First, information you give us directly: if you
email us, we receive your email address and the contents of your message; if you create an account
or save courses, we store the data needed to provide those features. Second, information collected
automatically: like most websites, our servers and analytics tools record technical data such as
your IP address, browser type, device type, pages visited, referring pages, and the date and time
of your visit. Third, information stored on your device: we use cookies and similar technologies,
described in the next section.</p>

<h2>Cookies and similar technologies</h2>
<p>Cookies are small text files stored on your device. We use them to remember preferences such as
your language, to understand how visitors use the site so we can improve our guides and courses,
and to support advertising as described below. You can disable cookies in your browser settings;
some features of the site may not work correctly if you do.</p>

<h2>Google AdSense and third-party advertising</h2>
<p>We use Google AdSense to display advertising on this website. Google, as a third-party vendor,
uses cookies to serve ads on dallabusan.com. Google's use of advertising cookies — including the
<strong>DoubleClick cookie</strong> — enables Google and its partners to serve ads to you based on
your visit to this site and/or other sites on the Internet. Third-party vendors and ad networks
may also use cookies, web beacons, and similar technologies to collect information about your
browsing activity in order to provide advertising based on your interests.</p>
<p>We do not control the cookies used by Google or other third-party advertisers, and their use is
governed by their own privacy policies. You can learn how Google uses information from sites that
use its services at
<a href="https://policies.google.com/technologies/partner-sites" rel="noopener" target="_blank">policies.google.com/technologies/partner-sites</a>.</p>

<h2>Your choices: opting out of personalized advertising</h2>
<p>You may opt out of personalized advertising by visiting
<a href="https://www.google.com/settings/ads" rel="noopener" target="_blank">Google Ads Settings</a>
(adssettings.google.com), where you can control the ads Google shows you and turn off ad
personalization. You can also opt out of many third-party vendors' use of cookies for personalized
advertising at
<a href="https://www.aboutads.info/choices/" rel="noopener" target="_blank">aboutads.info/choices</a>
or <a href="https://www.youronlinechoices.eu/" rel="noopener" target="_blank">youronlinechoices.eu</a>
in Europe. Opting out does not stop advertising altogether; you will still see ads, but they will
not be personalized based on your browsing history.</p>

<h2>Analytics</h2>
<p>We use analytics tools (including Google Tag Manager and Vercel Analytics) to measure traffic
and understand which guides and courses are useful. These tools collect aggregated usage data; we
do not use them to identify individual visitors.</p>

<h2>Affiliate links</h2>
<p>Some links on dallabusan.com are affiliate links to booking partners such as Klook, KKday,
Trip.com, and Agoda. If you click such a link and make a purchase, the partner may place cookies on
your device to attribute the sale, and we may earn a commission at no extra cost to you. Any
personal information you provide during booking is collected by that partner under its own privacy
policy, not by us.</p>

<h2>How we use and share information</h2>
<p>We use the information we collect to operate and improve the website, respond to your messages,
and understand aggregate visitor behavior. We do not sell your personal information. We share data
only with service providers who help us run the site (hosting, analytics, advertising) and where
required by law.</p>

<h2>Data retention and your rights</h2>
<p>We keep personal information only as long as needed for the purposes above. Depending on your
country of residence, you may have rights to access, correct, or delete your personal information,
or to object to certain processing. To exercise these rights, contact us at {CONTACT_EMAIL}.</p>

<h2>Children's privacy</h2>
<p>dallabusan.com is a general-audience travel website and is not directed at children under 13.
We do not knowingly collect personal information from children.</p>

<h2>Changes to this policy</h2>
<p>We may update this Privacy Policy from time to time. The date at the top of this page shows
when it was last revised. Continued use of the site after changes are posted constitutes
acceptance of the updated policy.</p>

<h2>Contact</h2>
<p>If you have questions about this Privacy Policy, email us at {CONTACT_EMAIL} or use our
<a href="/contact">contact page</a>.</p>
"""))

# ---------------- Terms ----------------
paths.append(page('/terms', 'Terms of Service',
  'Terms of Service for dallaBusan, including affiliate-link disclosure and disclaimer for bookings made with partners such as Klook and KKday.',
  f"""
<h1>Terms of Service</h1>
<p class="meta">Last updated: December 19, 2026</p>
<p>Welcome to dallaBusan. By accessing or using dallabusan.com (the "Site"), you agree to these
Terms of Service. If you do not agree, please do not use the Site.</p>

<h2>What dallaBusan is</h2>
<p>dallaBusan provides Busan travel information: editorial guides, suggested walking courses, maps,
and links to third-party booking services. We are an information and curation service, not a travel
agency, tour operator, or ticket seller. We do not operate the tours, activities, accommodations,
or transport services mentioned on the Site.</p>

<h2>Affiliate links and bookings</h2>
<p>Some links on the Site are affiliate links to partners including Klook, KKday, Trip.com, and
Agoda. If you book through one of these links, we may earn a commission at no additional cost to
you. Your booking contract is with the partner or the underlying service provider, not with
dallaBusan. Prices, availability, schedules, cancellation terms, and refunds are set and handled by
that partner, and may differ from information shown on the Site, which can become outdated.
Always confirm the final price and terms on the partner's website before paying.</p>

<h2>Accuracy of information</h2>
<p>We work to keep our guides and courses accurate — opening hours, prices, routes, and local
conditions in Busan change, however, and we cannot guarantee that every detail is current or
error-free. Walking routes may involve steep hills, long stairways, uneven surfaces, and weather
exposure; judge your own fitness and conditions on the day, follow local signage and safety
guidance, and be considerate of residents in hillside villages and other lived-in neighborhoods.
You use the information on the Site at your own risk.</p>

<h2>Advertising</h2>
<p>The Site displays advertising provided by Google AdSense and possibly other networks. We do not
endorse advertised products or services, and your interactions with advertisers are solely between
you and them.</p>

<h2>Accounts and user content</h2>
<p>If you create an account or post content (for example in course lounges or diaries), you are
responsible for that content and must not post anything unlawful, infringing, or abusive. We may
remove content or suspend accounts that violate these terms.</p>

<h2>Intellectual property</h2>
<p>The Site's original text, design, and branding belong to dallaBusan unless otherwise credited.
Photos credited to third parties remain their owners' property under the licenses noted. You may
share links to our pages and quote brief excerpts with attribution; wholesale copying of our
guides is not permitted.</p>

<h2>Limitation of liability</h2>
<p>To the fullest extent permitted by law, dallaBusan is not liable for losses arising from your
use of the Site, from bookings made with third-party partners, or from reliance on information
that has changed since publication. Nothing in these terms limits liability that cannot be limited
under applicable law.</p>

<h2>Changes and contact</h2>
<p>We may update these terms from time to time; the date above shows the latest revision.
Questions about these terms: {CONTACT_EMAIL} or our <a href="/contact">contact page</a>.</p>
"""))

# ---------------- Guides ----------------
cards = ''.join(
  f'<div class="card"><h2><a href="/guides/{g["slug"]}">{html.escape(g["title"])}</a></h2>'
  f'<p>{html.escape(g["description"])}</p></div>' for g in GUIDES)
paths.append(page('/guides', 'Busan Travel Guides',
  'Free, information-first Busan travel guides: metro and transport cards, neighborhood food areas, walking itineraries, night markets, money tips, and seasonal packing.',
  f"""
<h1>Busan Travel Guides</h1>
<p class="lede">Practical, information-first guides to Busan, written from a local point of view —
transport, neighborhoods, food areas, walking routes, and the small details that make a trip
smoother. No booking required; just read and go.</p>
{cards}
"""))

for g in GUIDES:
    body = f'<h1>{html.escape(g["title"])}</h1>\n<p class="meta">dallaBusan Guides · Updated December 2026</p>\n'
    for block in g['body']:
        if block.startswith('## '):
            body += f'<h2>{html.escape(block[3:])}</h2>\n'
        elif block.startswith('- '):
            items = ''.join(f'<li>{html.escape(x[2:])}</li>' for x in block.split('\n') if x.startswith('- '))
            body += f'<ul>{items}</ul>\n'
        else:
            body += f'<p>{html.escape(block)}</p>\n'
    others = [x for x in GUIDES if x['slug'] != g['slug']][:3]
    body += '<h2>Keep reading</h2><ul>' + ''.join(
        f'<li><a href="/guides/{x["slug"]}">{html.escape(x["title"])}</a></li>' for x in others) + '</ul>'
    paths.append(page(f'/guides/{g["slug"]}', g['title'], g['description'], body))

# ---------------- sitemap / robots ----------------
static_urls = ['/', '/courses', '/food', '/recommended', '/build-your-day', '/travel-tools'] + paths
sm = ['<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
for u in dict.fromkeys(static_urls):
    pr = '1.0' if u == '/' else '0.8' if u in ('/guides', '/courses') else '0.6'
    sm.append(f'  <url><loc>{SITE}{u}</loc><changefreq>weekly</changefreq><priority>{pr}</priority></url>')
sm.append('</urlset>')
with open(os.path.join(ROOT, 'sitemap.xml'), 'w', encoding='utf-8') as f:
    f.write('\n'.join(sm) + '\n')

with open(os.path.join(ROOT, 'robots.txt'), 'w', encoding='utf-8') as f:
    f.write('User-agent: *\nAllow: /\nDisallow: /admin\n\n'
            f'Sitemap: {SITE}/sitemap.xml\n')

print('generated:', ', '.join(paths))
for g in GUIDES:
    words = sum(len(b.split()) for b in g['body'])
    print(g['slug'], words, 'words')
