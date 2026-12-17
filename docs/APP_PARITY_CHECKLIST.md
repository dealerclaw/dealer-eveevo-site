# EVEEVO app → dealer.eveevo.co.uk checklist

Every buyer-facing screen in the EVEEVO iOS app (Flutter, `lib/`) and its website equivalent.
Built from reading the Flutter code. Same colours (#9BCB90 → #5C927A, #12130E, #F9F9F9, yellow finance title), same font (Rubik).

✅ on the website in this redesign · 🟡 there, but simpler than the app · ⬜ not on the website yet

## Look and feel
| App | Website | |
|---|---|---|
| Rubik font, app greens, green EVEEVO badge | Same, everywhere | ✅ |
| Green gradient buttons and banners | Same gradient on Find Next Car, Free Finance Check, SMART | ✅ |
| Floating SMART bar (right edge) | On every page, phone and desktop; slimmer on phones | ✅ |
| SMART panel (S·M·A·R·T rows) | Slides up like the app, forest photo, the five rows | ✅ |
| Bottom tab bar | Website header menu + sticky car action bar on phones | ✅ |
| (not in the app) | Moving images: Ken Burns, car slide-in, parallax, animated bars, marquee | ✅ web extra |
| (not in the app) | EVEEVO City race circuit: 3D home page hero, an original-design electric race car laps the track past one building per feature ("Now passing" takes you there); Explore mode to drag and tap any building | ✅ web extra |
| (not in the app) | Rebecca's plain-English search in the hero ("family SUV under £30k with 250 miles") | ✅ web extra |
| (not in the app) | "EVEEVO is in ChatGPT" section: how to add the EVEEVO ChatGPT app | ✅ web extra |

## Home
| App | Website | |
|---|---|---|
| Hero "Welcome!" over forest road + car | Same, with moving photo and search box | ✅ |
| Find Next Car button | Search box + body type chips → Browse | ✅ |
| Free Finance Check banner | Same banner → /finance-check | ✅ |
| Representative HP example | Same text | ✅ |
| Featured / recently added cars | "Find your next car" with app-style cards | ✅ |
| Rebecca | Rebecca section + "Rebecca's favourite picks" | ✅ |
| EV Guides (YouTube carousel) | — | ⬜ |
| EV News carousel + news pages | — | ⬜ |
| Plant a tree (Tree-Nation) | — | ⬜ |
| Dealership spotlight carousel | — | ⬜ |
| Recently viewed carousel | Saved on the car page, not shown on home yet | 🟡 |
| App download | "EVEEVO in your pocket" + App Store badge (shows "Coming soon" until the app is live) | ✅ |

## Search
| App | Website | |
|---|---|---|
| "Search EVs" header with My LifeStyle / Classic Search / DealerClaw tabs | Same three tabs (DealerClaw tab named Petrol & Diesel) | ✅ |
| My LifeStyle sentence search | /lifestyle-search (existing page, older look) | 🟡 |
| Classic search filters | Browse filters | ✅ |
| Car card: photos, photo count, price, Book a viewing / Learn more | Same card, plus real range pill | ✅ |
| Colour filter chips | — | ⬜ |
| £/month PCP on cards | — | ⬜ |
| Favourites | /favorites + heart on the car page | ✅ |
| Saved searches / car alerts | — | ⬜ |

## Car page
| App | Website | |
|---|---|---|
| Photo header: counter, share, heart, back | Same; swipe on phones, arrows, thumbnails, full-screen | ✅ |
| Make + model, headline | Same (headline cleaned of cookie text) | ✅ |
| Rebecca's View card (tags + verdict) | Same | ✅ |
| Free Finance Check banner | Same | ✅ |
| Finance quote module (PCP/HP example) | — (L2 finance only for free/OneAuto cars) | ⬜ |
| Spec tiles: Location, Year, Owners, Mileage, Battery, Max charge, Home charge, Public charge, Real Range, Fuel Cost (or Fuel, Gearbox, Engine, Body) | Same tiles and formulas | ✅ |
| Real Range screen (6 gradient bars) | On the page, same colours and scale, animated | ✅ |
| Fuel cost per mile screen | On the page, same tariffs (7.5p / 35p / 75p) and MPG bar | ✅ |
| Features + Full Description | Accordions | ✅ |
| Car specifications | Accordion | ✅ |
| Top buying questions | Accordion | ✅ |
| Rebecca Reviews (full review) | Opens on the page, numbered sections, Rebecca hero | ✅ |
| Dealer module | Dealer card → dealer page | ✅ |
| Other dealer offers carousel | — | ⬜ |
| Privacy + IDD links | Same links (eveevo.uk/privacy, eveevo.uk/idd) | ✅ |
| Bottom bar: call, chat, Book a viewing / WhatsApp the dealer, Rebecca | Same; sticky on phones, side card on desktop | ✅ |
| Book a viewing form | Opens the cars.eveevo.com viewing form | ✅ |
| Ask Rebecca chat | Chat panel on the car page, same Rebecca service and suggested questions as the app | ✅ |

## Finance
| App | Website | |
|---|---|---|
| Finance check flow (start → details → address → review → credit score) | /finance-check sends the same Evolution Funding soft check as the app (mccs, then mccs_additional), incl. previous address under 3 years; address can be typed if postcode lookup is off | ✅ works, older look |
| Credit score dial | The app's six-band dial and messages, from Evolution's outcome (no made-up scores) | ✅ |
| Cars within your budget | — | ⬜ |
| Finance calculator | /finance | 🟡 |

## Compare, SMART pages, account
| App | Website | |
|---|---|---|
| Compare Range (animated bars) | /compare (existing page) | 🟡 |
| SMART: Add-On Extras (Europcar), Recharge (ClickMechanic, Octopus), Trusted Protection | /smart/add-on-extras, /smart/recharge, /smart/trusted-protection, same partners and text | ✅ |
| Sign in (Google, Apple, phone) | Google sign-in | 🟡 |
| My Garage (MOT/tax reminders) | — | ⬜ |
| Notifications, Info Centre | — | ⬜ |
| Dealer pages | /dealers/:id | ✅ |

Seller, Lead Centre and admin screens are dealer tools; the website has its own dealer portal.
