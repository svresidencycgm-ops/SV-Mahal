// Comprehensive English <-> Tamil (தமிழ்) Live UI Translator for SV Residency & SV Mahal

const PHRASE_DICT: Array<[string, string]> = [
  // Brand & Header
  ['Executive Suite', 'நிர்வாக பிரிவு'],
  ['Dashboard Overview', 'டாஷ்போர்டு கண்ணோட்டம்'],
  ['DESK LIVE', 'நேரலை முகப்பு'],
  ['New Check-In', 'புதிய செக்-இன்'],
  ['New Room Stay', 'புதிய அறை முன்பதிவு'],
  ['Book SV Mahal', 'மஹால் முன்பதிவு'],
  ['Superadmin', 'சூப்பர் அட்மின்'],
  ['Duty Manager', 'பணி மேலாளர்'],
  ['Chengam HQ', 'செங்கம் தலைமையகம்'],
  ['Admin Operations Portal', 'அட்மின் செயல்பாட்டு தளம்'],
  ['Manager Duty Portal', 'மேலாளர் பணி தளம்'],
  ['Quick jump menu...', 'விரைவு தேடல்...'],
  ['Search bookings, rooms, guests, bills...', 'முன்பதிவு, அறைகள், விருந்தினர் தேடுக...'],
  ['Search database by client name, mobile, email...', 'பெயர், மொபைல், மின்னஞ்சல் மூலம் தேடுக...'],
  ['Search by ID, Customer...', 'எண் அல்லது பெயரால் தேடுக...'],

  // Sidebar & Navigation Buckets
  ['ADMIN FAST TRACK', 'அட்மின் விரைவு செயல்'],
  ['SYSTEM CONTROLS', 'கணினி கட்டுப்பாடுகள்'],
  ['Residency Operations', 'ரெசிடென்சி செயல்பாடுகள்'],
  ['SV Mahal Banquets', 'எஸ்.வி மஹால் விழாக்கள்'],
  ['Revenue & Accounts', 'வருவாய் மற்றும் கணக்குகள்'],
  ['Channel Manager', 'சேனல் மேலாளர்'],
  ['Master Directory', 'முதன்மை பட்டியல்'],
  ['Security & System', 'பாதுகாப்பு மற்றும் கணினி'],
  ['Live Door Matrix', 'நேரலை கதவு நிலை'],
  ['Analytics & Financial Reports', 'பகுப்பாய்வு மற்றும் நிதி அறிக்கைகள்'],
  ['Cash Flow & Ledger', 'பணப்புழக்கம் மற்றும் பேரேடு'],
  ['Tax Invoices & Bill Inventory', 'வரி பில்கள் மற்றும் பட்டியல்'],
  ['Hotel Rooms & Stays Desk', 'ஹோட்டல் அறைகள் முகப்பு'],
  ['Grand Mandapam Bookings', 'திருமண மண்டப முன்பதிவுகள்'],
  ['MakeMyTrip & Goibibo OTAs', 'ஆன்லைன் முன்பதிவு தளங்கள்'],
  ['Online Approvals Queue', 'ஆன்லைன் ஒப்புதல் வரிசை'],
  ['Guest Profiles & Directory', 'வாடிக்கையாளர் பட்டியல்'],
  ['Customers Database CRM', 'வாடிக்கையாளர் தரவுத்தளம்'],
  ['Room Inventory', 'அறைகள் விவரம்'],
  ['Stock Management', 'பொருட்கள் இருப்பு மேலாண்மை'],
  ['Stock & Amenities Management', 'பொருட்கள் மற்றும் வசதி இருப்பு மேலாண்மை'],
  ['Room Amenities', 'அறை வசதி பொருட்கள்'],
  ['Cleaning Supplies', 'சுத்தப்படுத்தும் பொருட்கள்'],
  ['Linen & Room Products', 'துண்டு, தலையணை & அறை பொருட்கள்'],
  ['Low Stock Alerts', 'குறைந்த இருப்பு எச்சரிக்கை'],
  ['Add Stock Item', 'புதிய பொருள் சேர்க்க'],
  ['Hall Configuration & Tariffs', 'மஹால் கட்டண அமைப்பு'],
  ['Security Audit Logs', 'பாதுகாப்பு தணிக்கை பதிவுகள்'],
  ['System Configuration', 'கணினி அமைப்புகள்'],
  ['System Settings', 'கணினி அமைப்புகள்'],
  ['Exit CRM View', 'CRM வெளியேறு'],

  // Reservations & Dashboards
  ['EXECUTIVE RESERVATIONS DESK', 'நிர்வாக முன்பதிவு முகப்பு'],
  ['Reservations Command Center', 'முன்பதிவு கட்டுப்பாட்டு மையம்'],
  ['Total Reservations', 'மொத்த முன்பதிவுகள்'],
  ['Active / Confirmed', 'உறுதிசெய்யப்பட்டவை'],
  ['Mahal Estimations', 'மஹால் மதிப்பீடுகள்'],
  ['Pending Receivables', 'நிலுவை தொகை'],
  ['All Records', 'அனைத்து பதிவுகள்'],
  ['Residency Stays', 'ரெசிடென்சி தங்குதல்'],
  ['Stay Extended', 'நீட்டிக்கப்பட்ட தங்குதல்'],
  ['Pending / Inquiry', 'நிலுவை / விசாரணை'],
  ['Operational Bookings & Roster', 'செயல்பாட்டு முன்பதிவுகள்'],
  ['SV Mahal Grand Auditorium', 'எஸ்.வி மஹால் பிரமாண்ட அரங்கம்'],
  ['SV Residency Occupancy', 'எஸ்.வி ரெசிடென்சி அறை நிலை'],
  ['Mahal Desk', 'மஹால் முகப்பு'],
  ['Room Grid', 'அறை கட்டம்'],
  ['Open Full Door Matrix', 'முழு கதவு நிலையை திற'],

  // Walk-in & Mahal Booking Popups
  ['Front-Desk Walk-In Check-In', 'நேரடி வரவேற்பு செக்-இன்'],
  ['Instant room key assignment, guest identification, and tax receipt settlement.', 'உடனடி அறை சாவி ஒதுக்கீடு, அடையாள சரிபார்ப்பு மற்றும் பில் தீர்வு.'],
  ['Mahal Event Booking', 'மஹால் நிகழ்வு முன்பதிவு'],
  ['Choose Room', 'அறை தேர்வு'],
  ['Choose Date', 'தேதி தேர்வு'],
  ['Stay Dates', 'தங்கும் தேதிகள்'],
  ['Event Details', 'நிகழ்வு விவரங்கள்'],
  ['Guest Details', 'விருந்தினர் விவரம்'],
  ['Profiles & Contact', 'விவரம் மற்றும் தொடர்பு'],
  ['ID Verification', 'அடையாள சரிபார்ப்பு'],
  ['Required Uploads', 'தேவையான ஆவணங்கள்'],
  ['Settlement', 'கட்டண தீர்வு'],
  ['Billing & Settle', 'பில்லிங் மற்றும் தீர்வு'],
  ['Select Vacant Room', 'காலியான அறையை தேர்ந்தெடுக்கவும்'],
  ['Select Event Date', 'நிகழ்வு தேதியை தேர்ந்தெடுக்கவும்'],
  ['Booking Summary', 'முன்பதிவு சுருக்கம்'],
  ['Event Summary', 'நிகழ்வு சுருக்கம்'],

  // Public Pages & Estimation
  ['Grand Banquet Hall & Celebrations', 'பிரமாண்ட குளிரூட்டப்பட்ட திருமண மண்டபம்'],
  ['Interactive Availability Calendar', 'நிகழ்வு தேதி காலண்டர்'],
  ['Request Mahal Estimation', 'மஹால் மதிப்பீடு கோருக'],
  ['Request SV Mahal Estimation', 'எஸ்.வி மஹால் மதிப்பீடு கோருக'],
  ['Raise Mahal Estimation Request', 'மஹால் மதிப்பீடு சமர்ப்பி'],
  ['Custom Estimation on Request', 'விருப்ப மதிப்பீடு'],
  ['Custom Estimation', 'விருப்ப மதிப்பீடு'],
  ['Hotel Rooms & Stay Suites', 'ஹோட்டல் அறைகள் மற்றும் சூட்கள்'],
  ['Residency Room', 'ரெசிடென்சி அறை'],
  ['Book Now', 'இப்போது முன்பதிவு செய்'],
  ['My Bookings', 'என் முன்பதிவுகள்'],

  // Customer WhatsApp & Profile
  ['Festival WhatsApp Wishes', 'பண்டிகை வாட்ஸ்அப் வாழ்த்துக்கள்'],
  ['Add Customer', 'வாடிக்கையாளர் சேர்க்க'],
  ['Client Profile', 'வாடிக்கையாளர் விவரம்'],
  ['Send Wish', 'வாழ்த்து அனுப்பு'],
  ['Copy All Messages', 'அனைத்து செய்திகளை நகலெடு'],
  ['Create Customer Profile', 'வாடிக்கையாளர் கணக்கு உருவாக்கு'],

  // Common Buttons, Fields & Statuses
  ['Received Physical', 'நேரடி நகல் பெறப்பட்டது'],
  ['Upload Photo', 'புகைப்படம் பதிவேற்று'],
  ['Proceed Next', 'அடுத்த படி'],
  ['Previous Step', 'முந்தைய படி'],
  ['Complete Booking', 'முன்பதிவை நிறைவு செய்'],
  ['Confirm Check-in', 'செக்-இன் உறுதி செய்'],
  ['Extend Stay', 'தங்குதலை நீட்டி'],
  ['Send WhatsApp Notification', 'வாட்ஸ்அப் அறிவிப்பு அனுப்பு'],
  ['Print Invoice', 'பில் அச்சிடு'],
  ['Download Invoice', 'பில் பதிவிறக்கு'],
  ['Two-Section View', 'இரு பிரிவு காட்சி'],
  ['All Services', 'அனைத்து சேவைகள்'],
  ['All Statuses', 'அனைத்து நிலைகள்'],
  ['All Payments', 'அனைத்து கட்டணங்கள்'],
  ['All Channels', 'அனைத்து வழிகள்'],
  ['Booking ID', 'முன்பதிவு எண்'],
  ['Customer', 'வாடிக்கையாளர்'],
  ['Service & Channel', 'சேவை & வழி'],
  ['Schedule Date', 'தேதி'],
  ['Financials', 'கட்டண விவரம்'],
  ['Status', 'நிலை'],
  ['Payment', 'கட்டணம்'],
  ['Actions', 'செயல்கள்'],
  ['Action', 'செயல்'],
  ['Available', 'காலியாக உள்ளது'],
  ['Occupied', 'ஆக்கிரமிக்கப்பட்டது'],
  ['Cleaning', 'சுத்தம் செய்யப்படுகிறது'],
  ['Reserved', 'ஒதுக்கப்பட்டது'],
  ['Maintenance', 'பராமரிப்பு'],
  ['Blocked', 'தடுக்கப்பட்டது'],
  ['Confirmed', 'உறுதிசெய்யப்பட்டது'],
  ['Checked-in', 'செக்-இன் ஆனது'],
  ['Checked-out', 'செக்-அவுட் ஆனது'],
  ['Completed', 'நிறைவடைந்தது'],
  ['Cancelled', 'ரத்து செய்யப்பட்டது'],
  ['Pending', 'நிலுவையில்'],
  ['Inquiry', 'விசாரணை'],
  ['Partially Paid', 'பகுதி கட்டணம்'],
  ['Paid', 'செலுத்தப்பட்டது'],
  ['Unpaid', 'செலுத்தப்படாதது'],
  ['Luxury Suite', 'லக்ஷுரி சூட்'],
  ['Standard', 'ஸ்டாண்டர்ட்'],
  ['Deluxe', 'டீலக்ஸ்'],
  ['Basic', 'பேசிக்'],
  ['Premium', 'பிரீமியம்'],
  ['Wedding', 'திருமணம்'],
  ['Reception', 'வரவேற்பு'],
  ['Engagement', 'நிச்சயதார்த்தம்'],
  ['Birthday', 'பிறந்தநாள்'],
  ['Corporate Event', 'நிறுவன நிகழ்வு'],
  ['Base Subtotal', 'அடிப்படை தொகை'],
  ['Taxable Base Value', 'வரிக்குரிய மதிப்பு'],
  ['Total Chargeable', 'மொத்த கட்டணம்'],
  ['Advance Paid', 'முன்பணம்'],
  ['Balance Due', 'மீதி தொகை'],
  ['Grand Total', 'மொத்த தொகை'],
  ['Expected Guests', 'எதிர்பார்க்கப்படும் விருந்தினர்கள்'],
  ['Extra Beds', 'கூடுதல் படுக்கைகள்'],
  ['Check-in', 'செக்-இன்'],
  ['Check-out', 'செக்-அவுட்'],
  ['Close', 'மூடு'],
  ['Cancel', 'ரத்து'],
  ['Save', 'சேமி'],
  ['Next', 'அடுத்து'],
  ['Back', 'பின்னால்'],
  ['Previous', 'முந்தைய'],
  ['Profile', 'சுயவிவரம்'],
  ['Camera', 'கேமரா'],
  ['Free', 'காலி'],
  ['Booked', 'பதிவானது'],
];

const originalTextMap = new WeakMap<Text, string>();
const originalPlaceholderMap = new WeakMap<HTMLElement, string>();
let observer: MutationObserver | null = null;
let isApplying = false;

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const translateStringToTamil = (input: string): string => {
  const trimmed = input.trim();
  if (!trimmed) return input;
  // Skip pure numbers, currency strings, dates, IDs
  if (/^[₹$0-9.,:/\-\s+%]+$/.test(trimmed)) return input;
  if (/^(RES|MAH|INV|CUST|DRAFT|PAY|EXP|ROOM)-/i.test(trimmed)) return input;

  let out = input;
  for (const [en, ta] of PHRASE_DICT) {
    if (out.includes(en)) {
      out = out.replace(new RegExp(escapeRegExp(en), 'g'), ta);
    }
  }
  return out;
};

const shouldSkipNode = (node: Node | null): boolean => {
  if (!node || !node.parentElement) return true;
  const tag = node.parentElement.tagName;
  if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'CODE' || tag === 'PRE') {
    return true;
  }
  if (node.parentElement.closest('[data-no-translate="true"]')) return true;
  return false;
};

export const applyTamilToDom = (root: HTMLElement = document.body) => {
  if (isApplying || !root) return;
  isApplying = true;
  try {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let current = walker.nextNode();
    while (current) {
      const textNode = current as Text;
      if (!shouldSkipNode(textNode) && textNode.nodeValue && textNode.nodeValue.trim()) {
        if (!originalTextMap.has(textNode)) {
          originalTextMap.set(textNode, textNode.nodeValue);
        }
        const orig = originalTextMap.get(textNode) || textNode.nodeValue;
        const translated = translateStringToTamil(orig);
        if (textNode.nodeValue !== translated) {
          textNode.nodeValue = translated;
        }
      }
      current = walker.nextNode();
    }

    root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input[placeholder], textarea[placeholder]').forEach((el) => {
      if (!originalPlaceholderMap.has(el)) {
        originalPlaceholderMap.set(el, el.placeholder);
      }
      const origPh = originalPlaceholderMap.get(el) || el.placeholder;
      const taPh = translateStringToTamil(origPh);
      if (el.placeholder !== taPh) el.placeholder = taPh;
    });
  } finally {
    isApplying = false;
  }
};

export const restoreEnglishDom = (root: HTMLElement = document.body) => {
  if (isApplying || !root) return;
  isApplying = true;
  try {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let current = walker.nextNode();
    while (current) {
      const textNode = current as Text;
      const orig = originalTextMap.get(textNode);
      if (orig !== undefined && textNode.nodeValue !== orig) {
        textNode.nodeValue = orig;
      }
      current = walker.nextNode();
    }

    root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input[placeholder], textarea[placeholder]').forEach((el) => {
      const origPh = originalPlaceholderMap.get(el);
      if (origPh !== undefined && el.placeholder !== origPh) {
        el.placeholder = origPh;
      }
    });
  } finally {
    isApplying = false;
  }
};

export const syncDomLanguage = (lang: 'en' | 'ta') => {
  if (observer) {
    observer.disconnect();
    observer = null;
  }

  if (lang === 'ta') {
    applyTamilToDom(document.body);
    observer = new MutationObserver(() => {
      if (!isApplying) {
        applyTamilToDom(document.body);
      }
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true
    });
  } else {
    restoreEnglishDom(document.body);
  }
};
