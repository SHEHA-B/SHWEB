/* ============================================
   NEXUS DIGITAL - Main Application JS
   ============================================ */

// ── VISITOR DATA STORE ──
const NexusDB = {
  visitors: JSON.parse(localStorage.getItem('nx_visitors') || '[]'),
  session: { start: Date.now(), interactions: [], device: navigator.userAgent, screen: screen.width+'x'+screen.height },
  save() { localStorage.setItem('nx_visitors', JSON.stringify(this.visitors)); },
  addVisitor(name, phone) {
    const v = {
      id: Date.now(),
      name, phone,
      browser: navigator.userAgent,
      screen: screen.width+'x'+screen.height,
      language: navigator.language,
      platform: navigator.platform,
      timestamp: new Date().toISOString(),
      date: new Date().toLocaleDateString(),
      time: new Date().toLocaleTimeString(),
      interactions: [],
      pagesViewed: 1,
      returning: this.visitors.some(v => v.phone === phone)
    };
    this.visitors.push(v);
    this.save();
    sessionStorage.setItem('nx_current', JSON.stringify(v));
    // Send to Google Sheets
    sendToSheets({
      type: 'visitor_registration',
      name: v.name,
      phone: v.phone,
      email: '',
      package: '',
      details: '',
      browser: v.browser.substring(0, 80),
      screen: v.screen
    });
    return v;
  },
  trackInteraction(type, detail) {
    const current = JSON.parse(sessionStorage.getItem('nx_current') || 'null');
    if (!current) return;
    const idx = this.visitors.findIndex(v => v.id === current.id);
    if (idx === -1) return;
    this.visitors[idx].interactions.push({ type, detail, time: new Date().toISOString() });
    this.save();
  }
};


// ── GOOGLE SHEETS INTEGRATION ──
const SHEETS_URL = 'https://script.google.com/macros/s/AKfycbxaPPob8Z_4EP9zsHIhd2TqFyaTVbulDfg4FtUalIiDd6VxbfxPxgSzMYZjVJWaxd3wZg/exec';

function sendToSheets(data) {
  fetch(SHEETS_URL, {
    method: 'POST',
    mode: 'no-cors',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  }).catch(() => {}); // silent fail — data still saved locally
}

// ── LOADING SCREEN ──
const loadingScreen = document.getElementById('loadingScreen');
const loadingProgress = document.getElementById('loadingProgress');
const loadingText = document.getElementById('loadingText');
const loadingMessages = ['Initializing Experience...','Loading Assets...','Calibrating Luxury...','Almost Ready...','Welcome.'];
let loadVal = 0;
const loadInterval = setInterval(() => {
  loadVal += Math.random() * 18 + 5;
  if (loadVal > 100) loadVal = 100;
  loadingProgress.style.width = loadVal + '%';
  const msgIdx = Math.floor((loadVal / 100) * (loadingMessages.length - 1));
  loadingText.textContent = loadingMessages[msgIdx];
  if (loadVal >= 100) {
    clearInterval(loadInterval);
    setTimeout(() => { loadingScreen.classList.add('fade-out'); }, 400);
  }
}, 200);

// ── CUSTOM CURSOR ──
const cursor = document.getElementById('cursor');
const cursorFollower = document.getElementById('cursorFollower');
let mouseX = 0, mouseY = 0, followerX = 0, followerY = 0;
document.addEventListener('mousemove', e => {
  mouseX = e.clientX; mouseY = e.clientY;
  cursor.style.left = mouseX + 'px';
  cursor.style.top = mouseY + 'px';
});
function animateCursor() {
  followerX += (mouseX - followerX) * 0.12;
  followerY += (mouseY - followerY) * 0.12;
  cursorFollower.style.left = followerX + 'px';
  cursorFollower.style.top = followerY + 'px';
  requestAnimationFrame(animateCursor);
}
animateCursor();
document.querySelectorAll('a,button,.pricing-card,.service-card').forEach(el => {
  el.addEventListener('mouseenter', () => { cursor.style.transform = 'translate(-50%,-50%) scale(2.5)'; cursorFollower.style.transform = 'translate(-50%,-50%) scale(1.5)'; });
  el.addEventListener('mouseleave', () => { cursor.style.transform = 'translate(-50%,-50%) scale(1)'; cursorFollower.style.transform = 'translate(-50%,-50%) scale(1)'; });
});

// ── AGREEMENT + REGISTRATION (with session persistence) ──
const agreementOverlay = document.getElementById('agreementOverlay');
const registrationOverlay = document.getElementById('registrationOverlay');
const mainSite = document.getElementById('mainSite');

// Check if visitor already registered on this device
const savedVisitor = localStorage.getItem('nx_registered_visitor');
if (savedVisitor) {
  // Already registered — skip popups entirely
  try {
    const v = JSON.parse(savedVisitor);
    sessionStorage.setItem('nx_current', savedVisitor);
    // Update visit count & last seen
    const visitors = JSON.parse(localStorage.getItem('nx_visitors') || '[]');
    const idx = visitors.findIndex(x => x.id === v.id);
    if (idx !== -1) {
      visitors[idx].lastSeen = new Date().toISOString();
      visitors[idx].visitCount = (visitors[idx].visitCount || 1) + 1;
      localStorage.setItem('nx_visitors', JSON.stringify(visitors));
    }
  } catch(e) {}
  agreementOverlay.classList.add('hidden');
  registrationOverlay.classList.add('hidden');
  mainSite.classList.remove('hidden');
  // Small delay so loading screen finishes first
  setTimeout(() => initSite(), 100);
} else {
  // New visitor — show agreement
  document.getElementById('acceptBtn').addEventListener('click', () => {
    agreementOverlay.style.animation = 'fadeInScale 0.4s ease reverse';
    setTimeout(() => {
      agreementOverlay.classList.add('hidden');
      registrationOverlay.classList.remove('hidden');
    }, 350);
  });

  document.getElementById('declineBtn').addEventListener('click', () => {
    document.body.innerHTML = '<div style="position:fixed;inset:0;background:#020204;display:flex;align-items:center;justify-content:center;font-family:Inter,sans-serif;color:rgba(255,255,255,0.4);font-size:0.8rem;letter-spacing:0.3em;text-transform:uppercase;">Access Denied</div>';
  });

  document.getElementById('registrationForm').addEventListener('submit', e => {
    e.preventDefault();
    const name = document.getElementById('visitorName').value.trim();
    const phone = document.getElementById('visitorPhone').value.trim();
    if (!name || !phone) return;
    const v = NexusDB.addVisitor(name, phone);
    // Save to device so they never register again
    localStorage.setItem('nx_registered_visitor', JSON.stringify(v));
    registrationOverlay.style.animation = 'fadeInScale 0.4s ease reverse';
    setTimeout(() => {
      registrationOverlay.classList.add('hidden');
      mainSite.classList.remove('hidden');
      initSite();
    }, 350);
  });
}

// ── INIT SITE ──
function initSite() {
  initNavbar();
  initParticles();
  initReveal();
  initCounters();
  initHamburger();
  initContactForm();
  NexusDB.trackInteraction('page_view', 'homepage');
}

// ── NAVBAR ──
function initNavbar() {
  const navbar = document.getElementById('navbar');
  window.addEventListener('scroll', () => {
    navbar.classList.toggle('scrolled', window.scrollY > 60);
  });
  document.querySelectorAll('.nav-links a').forEach(a => {
    a.addEventListener('click', e => {
      const href = a.getAttribute('href');
      if (href.startsWith('#')) {
        e.preventDefault();
        document.querySelector(href)?.scrollIntoView({ behavior: 'smooth' });
        document.querySelector('.nav-links').classList.remove('open');
        NexusDB.trackInteraction('nav_click', href);
      }
    });
  });
}

// ── HAMBURGER ──
function initHamburger() {
  const hamburger = document.getElementById('hamburger');
  const navLinks = document.querySelector('.nav-links');
  hamburger.addEventListener('click', () => navLinks.classList.toggle('open'));
}

// ── PARTICLES ──
function initParticles() {
  const container = document.getElementById('heroParticles');
  for (let i = 0; i < 40; i++) {
    const p = document.createElement('div');
    p.className = 'particle';
    p.style.cssText = `left:${Math.random()*100}%;width:${Math.random()*3+1}px;height:${Math.random()*3+1}px;animation-duration:${Math.random()*15+8}s;animation-delay:${Math.random()*10}s;opacity:${Math.random()*0.6+0.2}`;
    container.appendChild(p);
  }
}

// ── SCROLL REVEAL ──
function initReveal() {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('visible'); } });
  }, { threshold: 0.12 });
  document.querySelectorAll('.reveal-up').forEach(el => observer.observe(el));
}

// ── COUNTERS ──
function initCounters() {
  const counters = document.querySelectorAll('.stat-num');
  const observer = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        const target = +e.target.dataset.target;
        let current = 0;
        const step = target / 60;
        const timer = setInterval(() => {
          current += step;
          if (current >= target) { current = target; clearInterval(timer); }
          e.target.textContent = Math.floor(current);
        }, 25);
        observer.unobserve(e.target);
      }
    });
  }, { threshold: 0.5 });
  counters.forEach(c => observer.observe(c));
}

// ── CONTACT FORM ──
function initContactForm() {
  document.getElementById('contactForm').addEventListener('submit', e => {
    e.preventDefault();
    const form = e.target;
    const btn = form.querySelector('button[type=submit]');
    const inputs = form.querySelectorAll('input,select,textarea');

    // Collect form data
    const name    = inputs[0].value.trim();
    const email   = inputs[1].value.trim();
    const pkg     = inputs[2].value;
    const details = inputs[3].value.trim();

    btn.textContent = 'Sending...';
    btn.disabled = true;

    setTimeout(() => {
      // Save order to localStorage
      const orders = JSON.parse(localStorage.getItem('nx_orders') || '[]');
      const order = {
        id: '#NX-' + String(orders.length + 1).padStart(4,'0'),
        client: name,
        email: email,
        pkg: pkg ? pkg.charAt(0).toUpperCase() + pkg.slice(1) : 'Not specified',
        pkgRaw: pkg,
        amount: pkg === 'starter' ? '$100' : pkg === 'professional' ? '$250' : pkg === 'elite' ? '$500' : 'TBD',
        details: details,
        date: new Date().toLocaleDateString(),
        time: new Date().toLocaleTimeString(),
        timestamp: new Date().toISOString(),
        status: 'pending'
      };
      orders.push(order);
      localStorage.setItem('nx_orders', JSON.stringify(orders));

      // Send to Google Sheets
      sendToSheets({
        type: 'order_inquiry',
        name: name,
        phone: '',
        email: email,
        package: pkg,
        details: details,
        browser: navigator.userAgent.substring(0, 80),
        screen: screen.width + 'x' + screen.height
      });

      NexusDB.trackInteraction('contact_form', 'order_submitted:' + pkg);

      btn.textContent = currentLang === 'ar' ? 'تم الإرسال — سنتواصل معك قريباً ✓' : 'Inquiry Sent — We Will Contact You Shortly ✓';
      btn.style.background = 'linear-gradient(135deg,#1a4a1a,#2d7a2d)';
      btn.style.color = '#fff';
      form.reset();
      setTimeout(() => {
        btn.textContent = currentLang === 'ar' ? 'إرسال الاستفسار' : 'Send Inquiry';
        btn.style.background = '';
        btn.style.color = '';
        btn.disabled = false;
      }, 5000);
    }, 1200);
  });
}

// ── PACKAGE MODAL ──
const packages = {
  starter: {
    tier: 'TIER I — STARTER',
    title: 'Starter Package',
    price: '$100',
    url: 'nexusdigital.com/preview/starter',
    html: `
      <div style='background:linear-gradient(135deg,#0a0a0f,#050508);min-height:400px;padding:0;overflow:hidden;'>
        <div style='background:linear-gradient(135deg,#0f0f18,#0a0a0f);padding:40px 32px;text-align:center;border-bottom:1px solid rgba(255,255,255,0.06);'>
          <div style='font-family:Bebas Neue,sans-serif;font-size:2rem;letter-spacing:0.3em;color:#fff;margin-bottom:6px;'>AURORA<span style=color:#c9a84c>STUDIO</span></div>
          <p style='font-size:0.72rem;letter-spacing:0.2em;color:rgba(255,255,255,0.4);text-transform:uppercase;'>Creative Agency</p>
        </div>
        <div style='padding:32px;display:grid;grid-template-columns:1fr 1fr;gap:16px;'>
          <div style='background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.07);border-radius:10px;padding:20px;'>
            <div style='font-size:1.5rem;margin-bottom:8px;'>◈</div>
            <div style='font-size:0.85rem;font-weight:500;margin-bottom:6px;color:#fff;'>About Us</div>
            <div style='font-size:0.72rem;color:rgba(255,255,255,0.4);line-height:1.6;'>Premium creative studio delivering elegant solutions.</div>
          </div>
          <div style='background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.07);border-radius:10px;padding:20px;'>
            <div style='font-size:1.5rem;margin-bottom:8px;'>⬡</div>
            <div style='font-size:0.85rem;font-weight:500;margin-bottom:6px;color:#fff;'>Services</div>
            <div style='font-size:0.72rem;color:rgba(255,255,255,0.4);line-height:1.6;'>Design, branding, and digital presence.</div>
          </div>
          <div style='background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.07);border-radius:10px;padding:20px;'>
            <div style='font-size:1.5rem;margin-bottom:8px;'>◉</div>
            <div style='font-size:0.85rem;font-weight:500;margin-bottom:6px;color:#fff;'>Portfolio</div>
            <div style='font-size:0.72rem;color:rgba(255,255,255,0.4);line-height:1.6;'>Curated showcase of our finest work.</div>
          </div>
          <div style='background:linear-gradient(135deg,rgba(201,168,76,0.15),rgba(201,168,76,0.05));border:1px solid rgba(201,168,76,0.3);border-radius:10px;padding:20px;'>
            <div style='font-size:1.5rem;margin-bottom:8px;color:#c9a84c;'>✉</div>
            <div style='font-size:0.85rem;font-weight:500;margin-bottom:6px;color:#c9a84c;'>Contact</div>
            <div style='font-size:0.72rem;color:rgba(255,255,255,0.5);line-height:1.6;'>hello@aurora.com</div>
          </div>
        </div>
        <div style='padding:0 32px 32px;text-align:center;'>
          <button style='padding:12px 32px;background:linear-gradient(135deg,#8a6a1f,#c9a84c);color:#000;border:none;border-radius:6px;font-size:0.75rem;letter-spacing:0.2em;text-transform:uppercase;font-weight:600;cursor:pointer;'>Get In Touch</button>
        </div>
      </div>`
  },
  professional: {
    tier: 'TIER II — PROFESSIONAL',
    title: 'Professional Package',
    price: '$250',
    url: 'nexusdigital.com/preview/professional',
    html: `
      <div style='background:linear-gradient(135deg,#020204,#050508,#0a0a0f);min-height:400px;overflow:hidden;'>
        <div style='position:relative;padding:50px 32px;text-align:center;overflow:hidden;'>
          <div style='position:absolute;top:-60px;left:50%;transform:translateX(-50%);width:300px;height:300px;background:radial-gradient(circle,rgba(201,168,76,0.12),transparent 70%);pointer-events:none;'></div>
          <div style='font-size:0.65rem;letter-spacing:0.4em;color:#c9a84c;text-transform:uppercase;margin-bottom:12px;'>Premium Brand</div>
          <div style='font-family:Cormorant Garamond,serif;font-size:2.5rem;font-weight:300;color:#fff;margin-bottom:8px;'>OBSIDIAN<br/><span style=color:#c9a84c>COLLECTIVE</span></div>
          <p style='font-size:0.8rem;color:rgba(255,255,255,0.5);max-width:300px;margin:0 auto 24px;line-height:1.7;'>Luxury fashion and lifestyle brand for the discerning few.</p>
          <div style='display:flex;gap:12px;justify-content:center;flex-wrap:wrap;'>
            <button style='padding:10px 24px;background:linear-gradient(135deg,#8a6a1f,#c9a84c);color:#000;border:none;border-radius:4px;font-size:0.72rem;letter-spacing:0.2em;text-transform:uppercase;font-weight:600;cursor:pointer;'>Shop Now</button>
            <button style='padding:10px 24px;background:transparent;color:#fff;border:1px solid rgba(255,255,255,0.2);border-radius:4px;font-size:0.72rem;letter-spacing:0.2em;text-transform:uppercase;cursor:pointer;'>WhatsApp</button>
          </div>
        </div>
        <div style='padding:0 32px;display:flex;gap:12px;overflow-x:auto;padding-bottom:32px;'>
          <div style='flex-shrink:0;width:140px;height:180px;background:linear-gradient(135deg,#1a1a2e,#16213e);border-radius:10px;border:1px solid rgba(201,168,76,0.2);display:flex;align-items:center;justify-content:center;font-size:2rem;'>👗</div>
          <div style='flex-shrink:0;width:140px;height:180px;background:linear-gradient(135deg,#1a1a2e,#16213e);border-radius:10px;border:1px solid rgba(201,168,76,0.2);display:flex;align-items:center;justify-content:center;font-size:2rem;'>👜</div>
          <div style='flex-shrink:0;width:140px;height:180px;background:linear-gradient(135deg,#1a1a2e,#16213e);border-radius:10px;border:1px solid rgba(201,168,76,0.2);display:flex;align-items:center;justify-content:center;font-size:2rem;'>💎</div>
          <div style='flex-shrink:0;width:140px;height:180px;background:linear-gradient(135deg,#1a1a2e,#16213e);border-radius:10px;border:1px solid rgba(201,168,76,0.2);display:flex;align-items:center;justify-content:center;font-size:2rem;'>⌚</div>
        </div>
        <div style='padding:0 32px 32px;display:flex;gap:10px;justify-content:center;'>
          <div style='padding:8px 16px;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.08);border-radius:20px;font-size:0.68rem;color:rgba(255,255,255,0.5);letter-spacing:0.1em;'>📱 Instagram</div>
          <div style='padding:8px 16px;background:rgba(37,211,102,0.08);border:1px solid rgba(37,211,102,0.2);border-radius:20px;font-size:0.68rem;color:rgba(37,211,102,0.8);letter-spacing:0.1em;'>💬 WhatsApp</div>
          <div style='padding:8px 16px;background:rgba(0,132,255,0.08);border:1px solid rgba(0,132,255,0.2);border-radius:20px;font-size:0.68rem;color:rgba(0,132,255,0.8);letter-spacing:0.1em;'>💬 Messenger</div>
        </div>
      </div>`
  },
  elite: {
    tier: 'TIER III — ELITE',
    title: 'Elite Package',
    price: '$500',
    url: 'nexusdigital.com/preview/elite',
    html: `
      <div style='background:linear-gradient(135deg,#020204,#050508);min-height:400px;overflow:hidden;font-family:Inter,sans-serif;'>
        <div style='background:linear-gradient(135deg,rgba(201,168,76,0.1),rgba(201,168,76,0.03));border-bottom:1px solid rgba(201,168,76,0.2);padding:20px 28px;display:flex;justify-content:space-between;align-items:center;'>
          <div style='font-family:Bebas Neue,sans-serif;font-size:1.4rem;letter-spacing:0.25em;color:#fff;'>VERTEX<span style=color:#c9a84c>STORE</span></div>
          <div style='display:flex;gap:16px;align-items:center;'>
            <span style='font-size:0.7rem;color:rgba(255,255,255,0.5);letter-spacing:0.1em;'>Dashboard</span>
            <span style='font-size:0.7rem;color:rgba(255,255,255,0.5);letter-spacing:0.1em;'>Orders</span>
            <div style='width:32px;height:32px;border-radius:50%;background:linear-gradient(135deg,#8a6a1f,#c9a84c);display:flex;align-items:center;justify-content:center;font-size:0.7rem;font-weight:700;color:#000;'>JD</div>
          </div>
        </div>
        <div style='padding:24px 28px;display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-bottom:16px;'>
          <div style='background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.07);border-radius:10px;padding:16px;text-align:center;'>
            <div style='font-size:1.5rem;font-weight:700;color:#c9a84c;'>$12,480</div>
            <div style='font-size:0.65rem;color:rgba(255,255,255,0.4);letter-spacing:0.1em;text-transform:uppercase;margin-top:4px;'>Revenue</div>
          </div>
          <div style='background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.07);border-radius:10px;padding:16px;text-align:center;'>
            <div style='font-size:1.5rem;font-weight:700;color:#4ade80;'>248</div>
            <div style='font-size:0.65rem;color:rgba(255,255,255,0.4);letter-spacing:0.1em;text-transform:uppercase;margin-top:4px;'>Orders</div>
          </div>
          <div style='background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.07);border-radius:10px;padding:16px;text-align:center;'>
            <div style='font-size:1.5rem;font-weight:700;color:#60a5fa;'>1,842</div>
            <div style='font-size:0.65rem;color:rgba(255,255,255,0.4);letter-spacing:0.1em;text-transform:uppercase;margin-top:4px;'>Visitors</div>
          </div>
        </div>
        <div style='padding:0 28px 16px;display:grid;grid-template-columns:1fr 1fr;gap:12px;'>
          <div style='background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.06);border-radius:10px;padding:16px;'>
            <div style='font-size:0.7rem;letter-spacing:0.15em;color:rgba(255,255,255,0.4);text-transform:uppercase;margin-bottom:12px;'>Recent Orders</div>
            <div style='font-size:0.75rem;color:rgba(255,255,255,0.7);padding:6px 0;border-bottom:1px solid rgba(255,255,255,0.05);'>#4821 — Premium Watch — <span style=color:#4ade80>Paid</span></div>
            <div style='font-size:0.75rem;color:rgba(255,255,255,0.7);padding:6px 0;border-bottom:1px solid rgba(255,255,255,0.05);'>#4820 — Leather Bag — <span style=color:#facc15>Pending</span></div>
            <div style='font-size:0.75rem;color:rgba(255,255,255,0.7);padding:6px 0;'>#4819 — Silk Dress — <span style=color:#4ade80>Paid</span></div>
          </div>
          <div style='background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.06);border-radius:10px;padding:16px;'>
            <div style='font-size:0.7rem;letter-spacing:0.15em;color:rgba(255,255,255,0.4);text-transform:uppercase;margin-bottom:12px;'>Payment Methods</div>
            <div style='display:flex;gap:8px;flex-wrap:wrap;'>
              <div style='padding:6px 12px;background:rgba(30,100,200,0.15);border:1px solid rgba(30,100,200,0.3);border-radius:6px;font-size:0.7rem;color:#60a5fa;'>💳 Visa</div>
              <div style='padding:6px 12px;background:rgba(255,90,0,0.1);border:1px solid rgba(255,90,0,0.25);border-radius:6px;font-size:0.7rem;color:#fb923c;'>💳 Mastercard</div>
              <div style='padding:6px 12px;background:rgba(37,211,102,0.08);border:1px solid rgba(37,211,102,0.2);border-radius:6px;font-size:0.7rem;color:#4ade80;'>💬 WhatsApp Pay</div>
            </div>
          </div>
        </div>
      </div>`
  }
};

function openPackagePreview(pkg) {
  const data = packages[pkg];
  document.getElementById('modalTier').textContent = data.tier;
  document.getElementById('modalTitle').textContent = data.title;
  document.getElementById('modalPrice').textContent = data.price;
  document.getElementById('browserUrl').textContent = data.url;
  document.getElementById('browserContent').innerHTML = data.html;
  document.getElementById('packageModal').classList.remove('hidden');
  document.body.style.overflow = 'hidden';
  NexusDB.trackInteraction('package_preview', pkg);
}

function closePackagePreview() {
  document.getElementById('packageModal').classList.add('hidden');
  document.body.style.overflow = '';
}

document.addEventListener('keydown', e => { if (e.key === 'Escape') closePackagePreview(); });

// ── LANGUAGE TOGGLE (i18n) ──
let currentLang = 'en';

const translations = {
  en: {
    // Loading
    loadingText: ['Initializing Experience...','Loading Assets...','Calibrating Luxury...','Almost Ready...','Welcome.'],
    // Agreement
    'agreement-title': 'Platform Access Agreement',
    'agreement-subtitle': 'Please read and accept before entering',
    'acceptBtn': 'Accept & Enter',
    'declineBtn': 'Decline',
    // Registration
    'reg-title': 'Identity Verification',
    'reg-subtitle': 'Secure access requires brief identification',
    'visitorName-label': 'Full Name',
    'visitorName-ph': 'Enter your full name',
    'visitorPhone-label': 'Phone Number',
    'visitorPhone-ph': '+1 (000) 000-0000',
    'btn-enter': 'Enter Platform',
    // Hero
    'hero-eyebrow': 'NEXUS DIGITAL — EST. 2024',
    'hero-line1': 'Crafting The',
    'hero-line2': 'Future Of Digital',
    'hero-line3': 'Presence',
    'hero-sub': 'Luxury web experiences engineered for the elite.<br/>Where technology meets artistry.',
    'btn-explore': 'Explore Packages',
    'btn-preview': 'Live Preview',
    'stat-label-1': 'Projects Delivered',
    'stat-label-2': '% Client Satisfaction',
    'stat-label-3': 'Countries Served',
    // Sections
    'services-label': 'OUR EXPERTISE',
    'services-title': 'What We <span class="gold">Engineer</span>',
    'services-sub': 'Every pixel crafted with intention. Every interaction designed to impress.',
    'preview-label': 'TRANSPARENCY FIRST',
    'preview-title': 'Live Preview <span class="gold">Before Payment</span>',
    'preview-sub': "We believe in complete transparency. Every client receives a fully functional live preview of their custom website before any final payment is made. See exactly what you're getting — no surprises, no compromises.",
    'pricing-label': 'INVESTMENT TIERS',
    'pricing-title': 'Choose Your <span class="gold">Package</span>',
    'pricing-sub': 'Three tiers of excellence. Each one a masterpiece in its own right.',
    'process-label': 'HOW IT WORKS',
    'process-title': 'The <span class="gold">Process</span>',
    'testimonials-label': 'CLIENT VOICES',
    'testimonials-title': 'What Our <span class="gold">Clients Say</span>',
    'contact-label': 'GET IN TOUCH',
    'contact-title': 'Start Your <span class="gold">Project</span>',
    'contact-sub': "Ready to elevate your digital presence? Let's create something extraordinary together.",
    // Packages
    'starter-name': 'Starter',
    'starter-tagline': 'Clean. Professional. Impactful.',
    'pro-name': 'Professional',
    'pro-tagline': 'Advanced. Cinematic. Powerful.',
    'elite-name': 'Elite',
    'elite-tagline': 'World-Class. Unstoppable. Legendary.',
    'btn-view-preview': 'View Preview',
    'btn-order': 'Order This Package',
    // Contact form
    'label-fullname': 'Full Name',
    'label-email': 'Email',
    'label-package': 'Package Interest',
    'label-details': 'Project Details',
    'ph-name': 'Your name',
    'ph-email': 'your@email.com',
    'ph-details': 'Tell us about your vision...',
    'btn-send': 'Send Inquiry',
    'select-default': 'Select a package',
    // Footer
    'footer-tagline': 'Luxury Web Experiences Beyond Imagination',
    'footer-copy': '© 2024 NEXUS DIGITAL. All rights reserved. All designs, code, and content are protected intellectual property.',
    'footer-legal': 'Unauthorized reproduction or distribution is strictly prohibited and subject to legal action.',
    // Guarantee
    'guarantee-badge': '◆ 100% SATISFACTION GUARANTEE ◆',
    'guarantee-text': "If you're not completely satisfied with the preview, we revise until you are — at no extra cost.",
    // Process steps
    'step1-title': 'Discovery Call',
    'step1-desc': 'We understand your vision, goals, and brand identity in depth.',
    'step2-title': 'Design & Build',
    'step2-desc': 'Our team crafts your bespoke digital experience with precision.',
    'step3-title': 'Live Preview',
    'step3-desc': 'You receive a fully functional preview before any payment.',
    'step4-title': 'Launch & Support',
    'step4-desc': 'Full deployment with ongoing premium support and maintenance.',
    // Preview steps
    'pf1-title': 'Request Your Build',
    'pf1-desc': 'Choose your package and share your vision. We begin crafting immediately.',
    'pf2-title': 'Receive Live Preview',
    'pf2-desc': 'Within the agreed timeline, receive a fully live, interactive preview link.',
    'pf3-title': 'Approve & Pay',
    'pf3-desc': 'Only after your full satisfaction and approval do we process final payment.',
    'pf4-title': 'Full Delivery',
    'pf4-desc': 'Complete handover with all files, credentials, and ongoing support.',
    // Lang toggle
    'lang-btn': '🌐 عربي',
    // Scroll
    'scroll-text': 'SCROLL',
    // Contact info
    'contact-wa': 'WhatsApp',
    'contact-email': 'Email',
    'contact-ig': 'Instagram',
    // Most popular
    'most-popular': 'MOST POPULAR',
    // Package desc items
    'starter-desc': [
      ['🖥️', 'A single elegant page showcasing your business or personal brand in a fully professional way'],
      ['📱', '100% responsive design that works perfectly on mobile, tablet, and desktop'],
      ['✨', 'Smooth animations and premium visual effects that make visitors stop and engage'],
      ['📞', 'Direct contact section with links to all your social media platforms'],
      ['⚡', 'High loading speed and SEO-optimized performance for search engines'],
      ['🎨', 'Custom colors and fonts that accurately reflect your brand identity']
    ],
    'pro-desc': [
      ['🎬', 'Professional cinematic intro with stunning animations similar to top global company websites'],
      ['🛒', 'Buy and order buttons that convert visitors into real customers with one click'],
      ['💬', 'Direct integration with WhatsApp, Instagram, and Messenger for instant client communication'],
      ['🎭', 'Interactive scroll effects and cinematic transitions that make browsing unforgettable'],
      ['🏆', 'Advanced UI/UX design that rivals the best websites globally in quality and professionalism'],
      ['📊', 'Showcase your products and services visually in a way that increases conversion rates']
    ],
    'elite-desc': [
      ['💳', 'Direct online payment via Visa and Mastercard — receive payments instantly through your site'],
      ['📦', 'Full product and order management system — add, edit, and track everything from your dashboard'],
      ['🔐', 'Secure client login system with advanced protection and custom permissions'],
      ['📈', 'Advanced real-time analytics — know who visits your site and what they do'],
      ['🔗', 'Integration with external APIs, databases, and content management systems'],
      ['🌐', 'Full backend system supporting thousands of simultaneous users with high performance']
    ],
  },
  ar: {
    loadingText: ['جارٍ تهيئة التجربة...','تحميل الملفات...','ضبط الفخامة...','لحظات قليلة...','أهلاً بك.'],
    'agreement-title': 'اتفاقية الوصول للمنصة',
    'agreement-subtitle': 'يرجى القراءة والموافقة قبل الدخول',
    'acceptBtn': 'قبول والدخول',
    'declineBtn': 'رفض',
    'reg-title': 'التحقق من الهوية',
    'reg-subtitle': 'الوصول الآمن يتطلب تعريفاً مختصراً',
    'visitorName-label': 'الاسم الكامل',
    'visitorName-ph': 'أدخل اسمك الكامل',
    'visitorPhone-label': 'رقم الهاتف',
    'visitorPhone-ph': '+966 5XX XXX XXXX',
    'btn-enter': 'دخول المنصة',
    'hero-eyebrow': 'نيكسوس ديجيتال — تأسست 2024',
    'hero-line1': 'نصنع مستقبل',
    'hero-line2': 'الحضور الرقمي',
    'hero-line3': 'الفاخر',
    'hero-sub': 'تجارب ويب فاخرة مصممة للنخبة.<br/>حيث تلتقي التكنولوجيا بالفن.',
    'btn-explore': 'استكشف الباقات',
    'btn-preview': 'معاينة مباشرة',
    'stat-label-1': 'مشروع مُنجز',
    'stat-label-2': '% رضا العملاء',
    'stat-label-3': 'دولة نخدمها',
    'services-label': 'خبرتنا',
    'services-title': 'ما نقوم <span class="gold">بتصميمه</span>',
    'services-sub': 'كل بكسل مصمم بعناية. كل تفاعل مبني ليُبهر.',
    'preview-label': 'الشفافية أولاً',
    'preview-title': 'معاينة مباشرة <span class="gold">قبل الدفع</span>',
    'preview-sub': 'نؤمن بالشفافية الكاملة. كل عميل يحصل على معاينة حية وتفاعلية لموقعه قبل أي دفع نهائي. شاهد بالضبط ما ستحصل عليه — بدون مفاجآت.',
    'pricing-label': 'مستويات الاستثمار',
    'pricing-title': 'اختر <span class="gold">باقتك</span>',
    'pricing-sub': 'ثلاثة مستويات من التميز. كل واحدة تحفة فنية بحد ذاتها.',
    'process-label': 'كيف نعمل',
    'process-title': '<span class="gold">مراحل</span> العمل',
    'testimonials-label': 'آراء العملاء',
    'testimonials-title': 'ماذا يقول <span class="gold">عملاؤنا</span>',
    'contact-label': 'تواصل معنا',
    'contact-title': 'ابدأ <span class="gold">مشروعك</span>',
    'contact-sub': 'هل أنت مستعد للارتقاء بحضورك الرقمي؟ لنصنع شيئاً استثنائياً معاً.',
    'starter-name': 'ستارتر',
    'starter-tagline': 'نظيف. احترافي. مؤثر.',
    'pro-name': 'بروفيشنال',
    'pro-tagline': 'متقدم. سينمائي. قوي.',
    'elite-name': 'إيليت',
    'elite-tagline': 'عالمي المستوى. لا يُوقف. أسطوري.',
    'btn-view-preview': 'شاهد المعاينة',
    'btn-order': 'اطلب هذه الباقة',
    'label-fullname': 'الاسم الكامل',
    'label-email': 'البريد الإلكتروني',
    'label-package': 'الباقة المطلوبة',
    'label-details': 'تفاصيل المشروع',
    'ph-name': 'اسمك الكامل',
    'ph-email': 'بريدك@الإلكتروني.com',
    'ph-details': 'أخبرنا عن رؤيتك...',
    'btn-send': 'إرسال الاستفسار',
    'select-default': 'اختر باقة',
    'footer-tagline': 'تجارب ويب فاخرة تتخطى الخيال',
    'footer-copy': '© 2024 نيكسوس ديجيتال. جميع الحقوق محفوظة. جميع التصاميم والأكواد والمحتوى ملكية فكرية محمية.',
    'footer-legal': 'يُحظر النسخ أو التوزيع غير المصرح به ويخضع للمساءلة القانونية.',
    'guarantee-badge': '◆ ضمان الرضا 100% ◆',
    'guarantee-text': 'إذا لم تكن راضياً تماماً عن المعاينة، نُعدّل حتى تكون راضياً — بدون أي تكلفة إضافية.',
    'step1-title': 'جلسة الاستكشاف',
    'step1-desc': 'نفهم رؤيتك وأهدافك وهوية علامتك التجارية بعمق.',
    'step2-title': 'التصميم والبناء',
    'step2-desc': 'فريقنا يصنع تجربتك الرقمية المخصصة بدقة متناهية.',
    'step3-title': 'المعاينة المباشرة',
    'step3-desc': 'تحصل على معاينة حية وتفاعلية كاملة قبل أي دفع.',
    'step4-title': 'الإطلاق والدعم',
    'step4-desc': 'نشر كامل مع دعم فني مستمر وصيانة دورية.',
    'pf1-title': 'اطلب موقعك',
    'pf1-desc': 'اختر باقتك وشاركنا رؤيتك. نبدأ الإنشاء فوراً.',
    'pf2-title': 'استلم المعاينة',
    'pf2-desc': 'خلال المدة المتفق عليها، تستلم رابط معاينة حي وتفاعلي.',
    'pf3-title': 'وافق وادفع',
    'pf3-desc': 'فقط بعد رضاك الكامل وموافقتك نُتمّ عملية الدفع.',
    'pf4-title': 'التسليم الكامل',
    'pf4-desc': 'تسليم كامل مع جميع الملفات وبيانات الدخول والدعم المستمر.',
    'lang-btn': '🌐 English',
    'scroll-text': 'مرر',
    'contact-wa': 'واتساب',
    'contact-email': 'البريد الإلكتروني',
    'contact-ig': 'إنستغرام',
    'most-popular': 'الأكثر طلباً',
    'starter-desc': [
      ['🖥️', 'صفحة واحدة أنيقة تعرض نشاطك التجاري أو الشخصي بشكل احترافي كامل'],
      ['📱', 'تصميم متجاوب 100% يعمل بشكل مثالي على الجوال والتابلت والكمبيوتر'],
      ['✨', 'انيميشن سلس وتأثيرات بصرية راقية تجعل الزوار يتوقفون ويتفاعلون'],
      ['📞', 'قسم تواصل مباشر مع روابط لجميع منصات التواصل الاجتماعي'],
      ['⚡', 'سرعة تحميل عالية وأداء محسّن لمحركات البحث SEO'],
      ['🎨', 'ألوان وخطوط مخصصة تعكس هوية علامتك التجارية بدقة']
    ],
    'pro-desc': [
      ['🎬', 'مقدمة سينمائية احترافية بانيميشن مذهل تشبه مواقع الشركات العالمية الكبرى'],
      ['🛒', 'أزرار شراء وطلب مباشرة تحول الزوار إلى عملاء فعليين بضغطة واحدة'],
      ['💬', 'تكامل مباشر مع واتساب وإنستغرام وماسنجر للتواصل الفوري مع العملاء'],
      ['🎭', 'تأثيرات تمرير تفاعلية وانتقالات سينمائية تجعل تجربة التصفح لا تُنسى'],
      ['🏆', 'تصميم UI/UX متقدم يضاهي أفضل المواقع العالمية في الجودة والاحترافية'],
      ['📊', 'عرض منتجاتك وخدماتك بطريقة بصرية جذابة تزيد من معدل التحويل']
    ],
    'elite-desc': [
      ['💳', 'دفع إلكتروني مباشر عبر الموقع بـ Visa وMastercard — استقبل مدفوعاتك فوراً'],
      ['📦', 'نظام إدارة منتجات وطلبات متكامل — أضف وعدّل وتتبع كل شيء من لوحة تحكمك'],
      ['🔐', 'نظام تسجيل دخول آمن للعملاء مع حماية متقدمة وصلاحيات مخصصة'],
      ['📈', 'تحليلات متقدمة في الوقت الفعلي — تعرف من يزور موقعك وماذا يفعل'],
      ['��', 'تكامل مع APIs خارجية وقواعد بيانات وأنظمة إدارة المحتوى'],
      ['🌐', 'نظام خلفي Backend كامل يدعم آلاف المستخدمين المتزامنين بأداء عالٍ']
    ],
  }
};

function toggleLang() {
  currentLang = currentLang === 'en' ? 'ar' : 'en';
  applyLang(currentLang);
}

function applyLang(lang) {
  const t = translations[lang];
  const root = document.getElementById('htmlRoot');
  const isAr = lang === 'ar';

  // Direction
  root.setAttribute('lang', lang);
  root.setAttribute('dir', isAr ? 'rtl' : 'ltr');

  // Lang button
  document.getElementById('langToggle').textContent = t['lang-btn'];

  // Helper
  const setText = (sel, val) => { const el = document.querySelector(sel); if (el) el.innerHTML = val; };
  const setAttr = (sel, attr, val) => { const el = document.querySelector(sel); if (el) el.setAttribute(attr, val); };
  const setAll = (sel, val) => { document.querySelectorAll(sel).forEach(el => el.innerHTML = val); };

  // Agreement
  setText('.agreement-title', t['agreement-title']);
  setText('.agreement-subtitle', t['agreement-subtitle']);
  setText('#acceptBtn', t['acceptBtn']);
  setText('#declineBtn', t['declineBtn']);

  // Registration
  setText('.reg-title', t['reg-title']);
  setText('.reg-subtitle', t['reg-subtitle']);
  setAttr('#visitorName', 'placeholder', t['visitorName-ph']);
  setAttr('#visitorPhone', 'placeholder', t['visitorPhone-ph']);
  setText('.btn-enter', t['btn-enter']);

  // Hero
  setText('.hero-eyebrow', t['hero-eyebrow']);
  const lines = document.querySelectorAll('.hero-headline .line');
  if (lines[0]) lines[0].innerHTML = t['hero-line1'];
  if (lines[1]) lines[1].innerHTML = t['hero-line2'];
  if (lines[2]) lines[2].innerHTML = t['hero-line3'];
  setText('.hero-sub', t['hero-sub']);
  const heroCta = document.querySelectorAll('.hero-cta a');
  if (heroCta[0]) heroCta[0].textContent = t['btn-explore'];
  if (heroCta[1]) heroCta[1].textContent = t['btn-preview'];
  const statLabels = document.querySelectorAll('.stat-label');
  if (statLabels[0]) statLabels[0].textContent = t['stat-label-1'];
  if (statLabels[1]) statLabels[1].textContent = t['stat-label-2'];
  if (statLabels[2]) statLabels[2].textContent = t['stat-label-3'];
  const scrollSpan = document.querySelector('.hero-scroll-indicator span');
  if (scrollSpan) scrollSpan.textContent = t['scroll-text'];

  // Sections labels/titles/subs
  const sections = [
    ['.services .section-label', t['services-label']],
    ['.services .section-title', t['services-title']],
    ['.services .section-sub', t['services-sub']],
    ['.preview-section .section-label', t['preview-label']],
    ['.preview-section .section-title', t['preview-title']],
    ['.preview-section .section-sub', t['preview-sub']],
    ['.pricing .section-label', t['pricing-label']],
    ['.pricing .section-title', t['pricing-title']],
    ['.pricing .section-sub', t['pricing-sub']],
    ['.process-section .section-label', t['process-label']],
    ['.process-section .section-title', t['process-title']],
    ['.testimonials-section .section-label', t['testimonials-label']],
    ['.testimonials-section .section-title', t['testimonials-title']],
    ['.contact-section .section-label', t['contact-label']],
    ['.contact-section .section-title', t['contact-title']],
    ['.contact-section .section-sub', t['contact-sub']],
  ];
  sections.forEach(([sel, val]) => setText(sel, val));

  // Packages
  const cards = document.querySelectorAll('.pricing-card');
  const pkgData = [
    { name: t['starter-name'], tagline: t['starter-tagline'] },
    { name: t['pro-name'], tagline: t['pro-tagline'] },
    { name: t['elite-name'], tagline: t['elite-tagline'] },
  ];
  cards.forEach((card, i) => {
    const nameEl = card.querySelector('.card-name');
    const tagEl = card.querySelector('.card-tagline');
    const btnEl = card.querySelector('.btn-package');
    if (nameEl) nameEl.textContent = pkgData[i].name;
    if (tagEl) tagEl.textContent = pkgData[i].tagline;
    if (btnEl) btnEl.textContent = t['btn-view-preview'];
  });
  const popularBadge = document.querySelector('.card-popular');
  if (popularBadge) popularBadge.textContent = t['most-popular'];

  // Update package description items
  const descKeys = ['starter-desc', 'pro-desc', 'elite-desc'];
  cards.forEach((card, i) => {
    const descContainer = card.querySelector('.card-desc');
    if (!descContainer || !t[descKeys[i]]) return;
    const items = t[descKeys[i]];
    descContainer.innerHTML = items.map(([icon, text]) =>
      `<div class="desc-item"><span class="desc-icon">${icon}</span><span>${text}</span></div>`
    ).join('');
  });

  // Preview steps
  const pfTitles = document.querySelectorAll('.preview-feat h4');
  const pfDescs = document.querySelectorAll('.preview-feat p');
  const pfKeys = ['pf1','pf2','pf3','pf4'];
  pfKeys.forEach((k,i) => {
    if (pfTitles[i]) pfTitles[i].textContent = t[k+'-title'];
    if (pfDescs[i]) pfDescs[i].textContent = t[k+'-desc'];
  });
  setText('.guarantee-badge', t['guarantee-badge']);
  setText('.preview-guarantee p', t['guarantee-text']);

  // Process steps
  const stepTitles = document.querySelectorAll('.step-content h4');
  const stepDescs = document.querySelectorAll('.step-content p');
  const stepKeys = ['step1','step2','step3','step4'];
  stepKeys.forEach((k,i) => {
    if (stepTitles[i]) stepTitles[i].textContent = t[k+'-title'];
    if (stepDescs[i]) stepDescs[i].textContent = t[k+'-desc'];
  });

  // Contact form
  const formLabels = document.querySelectorAll('.contact-form .form-group label');
  const formKeys = ['label-fullname','label-email','label-package','label-details'];
  formLabels.forEach((el,i) => { if (t[formKeys[i]]) el.textContent = t[formKeys[i]]; });
  setAttr('.contact-form input[type=text]', 'placeholder', t['ph-name']);
  setAttr('.contact-form input[type=email]', 'placeholder', t['ph-email']);
  setAttr('.contact-form textarea', 'placeholder', t['ph-details']);
  const selectDefault = document.querySelector('.contact-form select option[value=""]');
  if (selectDefault) selectDefault.textContent = t['select-default'];
  const sendBtn = document.querySelector('.contact-form .btn-primary');
  if (sendBtn) sendBtn.textContent = t['btn-send'];

  // Contact info labels
  const ciStrongs = document.querySelectorAll('.contact-item strong');
  if (ciStrongs[0]) ciStrongs[0].textContent = t['contact-wa'];
  if (ciStrongs[1]) ciStrongs[1].textContent = t['contact-email'];
  if (ciStrongs[2]) ciStrongs[2].textContent = t['contact-ig'];

  // Footer
  setText('.footer-tagline', t['footer-tagline']);
  const footerPs = document.querySelectorAll('.footer-bottom p');
  if (footerPs[0]) footerPs[0].textContent = t['footer-copy'];
  if (footerPs[1]) footerPs[1].textContent = t['footer-legal'];

  // Nav links
  const navLinks = document.querySelectorAll('.nav-links a');
  const navKeys = ['الرئيسية','خدماتنا','معاينة','الأسعار','تواصل معنا'];
  const navKeysEn = ['Home','Services','Preview','Pricing','Contact'];
  navLinks.forEach((a, i) => {
    if (isAr && navKeys[i]) a.textContent = navKeys[i];
    else if (!isAr && navKeysEn[i]) a.textContent = navKeysEn[i];
  });

  // Modal order button
  const modalCta = document.querySelector('.modal-cta .btn-primary');
  if (modalCta) modalCta.textContent = t['btn-order'];
}
