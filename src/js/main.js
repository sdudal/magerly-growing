// Main JavaScript for Magerly Website

import { detectPlatform } from './platform.js';
import { campaignName, storeUrl } from './stores.js';
import { initLanguageChoice } from './language-choice.js';
import { fill, loadText, pageLanguage, plural } from './text.js';

// Google Analytics loads only after the visitor accepts it. The choice stays in this browser.
const GA_ID = 'G-27QDM88JLM';
const CONSENT_KEY = 'magerly_analytics_consent';

const analytics = {
  readChoice() {
    try {
      return localStorage.getItem(CONSENT_KEY);
    } catch {
      return null;
    }
  },

  saveChoice(choice) {
    try {
      localStorage.setItem(CONSENT_KEY, choice);
    } catch {
      // Storage is blocked: the choice lasts for this page only.
    }
  },

  load() {
    window[`ga-disable-${GA_ID}`] = false;
    if (window.gtag) return;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () {
      window.dataLayer.push(arguments);
    };
    window.gtag('js', new Date());
    window.gtag('config', GA_ID, { cookie_flags: 'SameSite=Lax;Secure' });
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
    document.head.appendChild(script);
  },

  stop() {
    window[`ga-disable-${GA_ID}`] = true;
    const host = window.location.hostname;
    document.cookie.split(';').forEach((cookie) => {
      const name = cookie.split('=')[0].trim();
      if (!name.startsWith('_ga')) return;
      const expired = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
      document.cookie = expired;
      document.cookie = `${expired}; domain=.${host}`;
    });
  },

  init() {
    this.text = text.consent;
    this.addSettingsButton();
    const choice = this.readChoice();
    if (choice === 'granted') this.load();
    else if (choice !== 'denied') this.showBanner();
  },

  choose(choice) {
    this.saveChoice(choice);
    if (choice === 'granted') this.load();
    else this.stop();
    document.getElementById('analytics-consent')?.remove();
  },

  showBanner() {
    if (document.getElementById('analytics-consent')) return;
    const { label, text: question, accept, decline, policy } = this.text;
    const policyUrl = `${pageLanguage === 'en' ? '' : `/${pageLanguage}`}/privacy.html#website`;
    const banner = document.createElement('section');
    banner.id = 'analytics-consent';
    banner.setAttribute('aria-label', label);
    banner.className =
      'max-h-[60vh] overflow-y-auto fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-gray-200 shadow-lg p-4';
    banner.innerHTML = `
      <div class="max-w-4xl mx-auto flex flex-col sm:flex-row sm:items-center gap-4">
        <p class="text-sm text-gray-700 flex-1">
          ${question} <a href="${policyUrl}" class="text-primary-600 underline">${policy}</a>
        </p>
        <div class="flex gap-3">
          <button type="button" data-consent="denied" class="flex-1 whitespace-nowrap px-5 py-3 rounded-lg border-2 border-primary-600 text-primary-600 font-semibold">${decline}</button>
          <button type="button" data-consent="granted" class="flex-1 whitespace-nowrap px-5 py-3 rounded-lg border-2 border-primary-600 text-primary-600 font-semibold">${accept}</button>
        </div>
      </div>
    `;
    banner.querySelectorAll('[data-consent]').forEach((button) => {
      button.addEventListener('click', () => this.choose(button.dataset.consent));
    });
    document.body.appendChild(banner);
  },

  // Lets visitors change their mind later, from the footer of any page.
  addSettingsButton() {
    const footer = document.querySelector('footer');
    if (!footer) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'block mx-auto mt-4 min-h-[44px] px-3 text-sm text-gray-400 underline hover:text-white';
    button.textContent = this.text.settings;
    button.addEventListener('click', () => {
      this.showBanner();
      document.querySelector('#analytics-consent [data-consent]')?.focus();
    });
    footer.appendChild(button);
  },
};

// Reads "YYYY-MM-DD" as a day in the visitor's own time zone. new Date(text) would read it
// as UTC, which is the previous day in the Americas.
function parseLocalDate(value) {
  const [year, month, day] = String(value).slice(0, 10).split('-').map(Number);
  return new Date(year, month - 1, day);
}

function formatLocalDate(date) {
  const pad = (number) => String(number).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// Utility functions
const utils = {
  // Enhanced Google Analytics 4 event tracking
  trackEvent(eventName, properties = {}) {
    // gtag exists only after the visitor has accepted analytics
    if (typeof window.gtag === 'function') window.gtag('event', eventName, properties);
  },
  
};

// App initialization
let text;
document.addEventListener('DOMContentLoaded', async () => {
  start([initDownloadLinks, initSmoothScrolling, initLanguageMenu, initCarousel]);
  // These show texts of their own
  text = await loadText();
  start([analytics.init.bind(analytics), initAgeCalculator, initFooter, initBlogFilter, initLanguageChoice]);
});

// Each part starts on its own, so a failure in one does not stop the others
function start(parts) {
  parts.forEach((part) => {
    try {
      part();
    } catch (error) {
      console.error(error);
    }
  });
}

// Download links lead to the store buttons at the top of the home page.
// On a phone they open its own store directly, on a computer a code to scan with the phone.
function initDownloadLinks() {
  const platform = detectPlatform();
  const campaign = campaignName(window.location.pathname);
  const track = (store, location) =>
    utils.trackEvent('download_button_click', {
      platform: store,
      detected_platform: platform,
      button_location: location || 'unknown',
    });
  
  document.querySelectorAll('[data-download-button]').forEach((link) => {
    const { location } = link.dataset;
    const store = link.dataset.platform || platform;
    if (store !== 'desktop') {
      link.href = storeUrl(store, campaign, location);
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }
    
    link.addEventListener('click', (event) => {
      track(store, location);
      if (store !== 'desktop' || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      event.stopImmediatePropagation(); // no scrolling behind the window
      import('./qr.js')
        .then(({ openAppDialog }) => openAppDialog(campaign, location, (chosen) => track(chosen, `${location}-window`)))
        .catch(() => (window.location.href = link.href));
    });
  });
  
  if (platform === 'desktop' && document.getElementById('hero-qr')) {
    import('./qr.js').then(({ showHeroCode }) => showHeroCode(campaign)).catch(() => {});
  }
}

// Icons for the calculator results, drawn like the ones in the page
const ICONS = {
  smile: '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 14a4.2 4.2 0 0 0 7 0M9 9.5h.01M15 9.5h.01"/>',
  move: '<circle cx="12" cy="4.5" r="2"/><path d="M12 8.5v5.5M12 14l-3.5 6.5M12 14l3.5 6.5M6.5 10l5.5-1.5 5.5 1.5"/>',
  speech: '<path d="M4.5 5h15a1 1 0 0 1 1 1v9.5a1 1 0 0 1-1 1H12l-5 4v-4H4.5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z"/>',
  list: '<path d="M4 6.5L5.5 8 8 5M4 13l1.5 1.5L8 11.5M4 19.5L5.5 21 8 18M12 6.5h8M12 13h8M12 19.5h8"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
};
const icon = (name, size) =>
  `<svg class="${size} flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;

const scrollMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';

// Enhanced Age Calculator with Milestones
class BabyAgeCalculator {
  constructor() {
    this.form = document.getElementById('baby-age-form');
    this.birthDateInput = document.getElementById('baby-birth-date');
    this.resultsContainer = document.getElementById('age-calculator-results');
    this.errorContainer = document.getElementById('birth-date-error');
    
    this.text = text.calculator;
    this.milestoneDatabase = this.loadMilestoneDatabase().map((milestone) => ({
      ...milestone,
      ...this.text.milestones[milestone.name],
    }));
    this.init();
  }
  
  init() {
    if (!this.form || !this.birthDateInput) return;
    
    // Our own messages are in the page's language; the browser's may not be
    this.form.noValidate = true;
    this.form.addEventListener('submit', this.handleSubmit.bind(this));
    this.birthDateInput.addEventListener('input', () => this.showError(''));
    
    this.birthDateInput.min = formatLocalDate(this.earliestDate());
    this.birthDateInput.max = formatLocalDate(new Date());
    
    this.restoreSavedDate();
  }
  
  earliestDate() {
    const today = new Date();
    return new Date(today.getFullYear() - 5, today.getMonth(), today.getDate());
  }
  
  handleSubmit(event) {
    event.preventDefault();
    
    const birthDate = parseLocalDate(this.birthDateInput.value);
    const error = this.getDateError(birthDate);
    this.showError(error);
    if (error) {
      this.resultsContainer.classList.add('hidden');
      this.birthDateInput.focus();
      return;
    }
    
    this.displayResults(birthDate);
    this.announce(
      ['baby-age-display', 'next-milestone-preview']
        .map((id) => document.getElementById(id)?.textContent)
        .filter(Boolean)
        .join('. ')
    );
    this.playEntrance();
    this.resultsContainer.scrollIntoView({ behavior: scrollMotion(), block: 'nearest' });
    utils.trackEvent('calculator_used');
  }
  
  // Read out by screen readers
  announce(message) {
    const status = document.getElementById('age-calculator-status');
    if (status) status.textContent = message;
  }
  
  calculatePreciseAge(birthDate) {
    const today = new Date();
    const birth = new Date(birthDate);
    
    // Calculate total days
    // Compare calendar days, so clock changes do not add or lose a day
    const dayNumber = (date) =>
      Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / (1000 * 60 * 60 * 24);
    const totalDays = dayNumber(today) - dayNumber(birth);
    
    // Calculate years, months, days
    let years = today.getFullYear() - birth.getFullYear();
    let months = today.getMonth() - birth.getMonth();
    let days = today.getDate() - birth.getDate();
    
    if (days < 0) {
      months--;
      const prevMonth = new Date(today.getFullYear(), today.getMonth(), 0);
      // Born on the 31st, last month was shorter
      days = Math.max(0, days + prevMonth.getDate());
    }
    
    if (months < 0) {
      years--;
      months += 12;
    }
    
    // Calculate total months for milestone lookup
    const totalMonths = years * 12 + months;
    
    return {
      years,
      months,
      days,
      totalDays,
      totalMonths,
      birthDate: birth
    };
  }
  
  getDateError(date) {
    if (isNaN(date.getTime())) return this.text.invalidDate;
    if (date > new Date()) return this.text.futureDate;
    if (date < this.earliestDate()) return this.text.tooOld;
    return '';
  }
  
  displayResults(birthDate) {
    const age = this.calculatePreciseAge(birthDate);
    this.resetButtonState();
    this.updateAgeDisplay(age);
    this.displayMilestones(age);
    this.updatePersonalizedMessage(age);
    
    // Say the date is saved only when it is: private browsing can block storage
    document.getElementById('data-management-options')?.remove();
    if (this.storeData(birthDate)) this.addDataManagementOptions();
    
    this.resultsContainer.classList.remove('hidden');
  }
  
  addDataManagementOptions() {
    const optionsDiv = document.createElement('div');
    optionsDiv.id = 'data-management-options';
    optionsDiv.className = 'mt-4 p-3 bg-gray-50 rounded-lg border border-gray-200';
    optionsDiv.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-x-4">
        <p class="text-sm text-gray-700">${this.text.saved}</p>
        <div class="flex flex-wrap gap-x-4">
          <button type="button" data-action="change" class="min-h-[44px] text-primary-700 text-sm underline">${this.text.changeDate}</button>
          <button type="button" data-action="clear" class="min-h-[44px] text-red-700 text-sm underline">${this.text.clearData}</button>
        </div>
      </div>
    `;
    
    this.resultsContainer.appendChild(optionsDiv);
    optionsDiv.querySelector('[data-action="change"]').addEventListener('click', () => this.birthDateInput.focus());
    optionsDiv.querySelector('[data-action="clear"]').addEventListener('click', () => this.clearStoredData());
  }
  
  // Plays the entrance only after a click, not when a saved date is restored
  playEntrance() {
    this.resultsContainer.classList.remove('is-new');
    void this.resultsContainer.offsetWidth; // restarts it when the date is changed
    this.resultsContainer.classList.add('is-new');
  }
  
  formatAge(age) {
    const years = (n) => plural(this.text.years, n);
    const months = (n) => plural(this.text.months, n);
    const weeks = (n) => plural(this.text.weeks, n);
    const days = (n) => plural(this.text.days, n);
    const join = (a, b) => (b ? fill(this.text.joined, { a, b }) : a);
    const fullWeeks = Math.floor(age.days / 7);
    
    if (age.years > 0) return join(years(age.years), age.months > 0 && months(age.months));
    if (age.months > 0) return join(months(age.months), age.days > 7 && weeks(fullWeeks));
    if (age.days >= 7) return join(weeks(fullWeeks), age.days % 7 > 0 && days(age.days % 7));
    return age.days > 0 ? days(age.days) : this.text.bornToday;
  }
  
  updateAgeDisplay(age) {
    const ageDisplay = document.getElementById('baby-age-display');
    const exactAgeDisplay = document.getElementById('exact-age-display');
    const nextMilestonePreview = document.getElementById('next-milestone-preview');
    
    if (!ageDisplay || !exactAgeDisplay) return;
    
    ageDisplay.textContent = this.formatAge(age);
    exactAgeDisplay.textContent = age.totalDays
      ? fill(this.text.totalDays, { days: plural(this.text.days, age.totalDays) })
      : '';
    
    // Older children have no next milestone, so clear the one from an earlier date
    const nextMilestone = this.getNextMilestone(age.totalMonths);
    if (nextMilestonePreview) {
      nextMilestonePreview.textContent = nextMilestone
        ? `${this.text.nextMilestone}: ${nextMilestone.title} (${nextMilestone.ageRange})`
        : '';
    }
  }
  
  displayMilestones(age) {
    const milestoneContent = document.getElementById('milestone-content');
    if (!milestoneContent) return;
    
    const relevantMilestones = this.getMilestonesForAge(age.totalMonths);
    
    if (relevantMilestones.length === 0) {
      milestoneContent.innerHTML = `
        <div class="text-center py-8 text-gray-500">
          <p>${this.text.noMilestones}</p>
        </div>
      `;
      return;
    }
    
    milestoneContent.innerHTML = relevantMilestones.map((milestone, index) => `
      <div style="--order: ${index}" class="milestone-card relative border border-primary-200 bg-white p-4 rounded-lg shadow-sm group">
        <div class="flex items-start space-x-4">
          <span class="icon-tile tone-${milestone.tone}">${icon(milestone.icon, 'w-6 h-6')}</span>
          <div class="flex-1">
            <h3 id="milestone-title-${index}" class="font-semibold text-gray-900 mb-1 group-hover:text-primary-600 transition-colors">${milestone.title}</h3>
            <p class="text-gray-600 text-sm mb-2">${milestone.description}</p>
            <div class="flex flex-wrap items-center justify-between gap-x-2">
              <span class="inline-block bg-primary-100 text-primary-800 text-xs px-2 py-1 rounded-full font-medium">
                ${milestone.ageRange}
              </span>
              <div class="flex items-center space-x-2">
                ${milestone.isComplete ? 
                  `<span class="tone-grow inline-flex items-center gap-1 text-xs font-medium" style="color: var(--tone-ink)">${icon('check', 'milestone-check w-4 h-4')}${this.text.likelyAchieved}</span>` : 
                  `<span class="tone-play inline-flex items-center gap-1 text-xs font-medium" style="color: var(--tone-ink)">${icon('clock', 'w-4 h-4')}${this.text.comingSoon}</span>`
                }
                <button type="button" id="milestone-toggle-${index}" aria-expanded="false" aria-controls="milestone-tip-${index}"
                        aria-labelledby="milestone-toggle-${index} milestone-title-${index}"
                        class="milestone-toggle min-h-[44px] px-2 text-primary-700 text-sm font-medium underline underline-offset-2 after:absolute after:inset-0">${this.text.showTips}</button>
              </div>
            </div>
            <div id="milestone-tip-${index}" class="expanded-content hidden relative mt-3 p-3 bg-primary-50 rounded-lg">
              <h4 class="font-medium text-primary-800 mb-2">${this.text.howToEncourage}</h4>
              <p class="text-sm text-primary-700">${milestone.tip}</p>
            </div>
          </div>
        </div>
      </div>
    `).join('') + `<p class="text-sm text-gray-600">${this.text.ownPace}</p>`;
    
    milestoneContent.querySelectorAll('.milestone-toggle').forEach(initDisclosure);
  }
  
  getMilestonesForAge(ageInMonths) {
    // Get milestones for current age range and upcoming ones
    const currentMilestones = this.milestoneDatabase.filter(milestone => 
      ageInMonths >= milestone.minAgeMonths && ageInMonths <= milestone.maxAgeMonths
    );
    
    const upcomingMilestones = this.milestoneDatabase.filter(milestone => 
      milestone.minAgeMonths > ageInMonths && milestone.minAgeMonths <= ageInMonths + 6
    );
    
    // Mark completed milestones
    const allRelevantMilestones = [
      ...currentMilestones.map(m => ({ ...m, isComplete: true })),
      ...upcomingMilestones.slice(0, 2).map(m => ({ ...m, isComplete: false }))
    ];
    
    return allRelevantMilestones.slice(0, 4); // Show max 4 milestones
  }
  
  getNextMilestone(ageInMonths) {
    return this.milestoneDatabase
      .filter(milestone => milestone.minAgeMonths > ageInMonths)
      .sort((a, b) => a.minAgeMonths - b.minAgeMonths)[0];
  }
  
  // The app counts weeks the same way: the first seven days are week 1. It covers 104 weeks.
  updatePersonalizedMessage(age) {
    const heading = document.getElementById('personalized-heading');
    const message = document.getElementById('personalized-message');
    if (!heading || !message) return;
    
    const week = Math.floor(age.totalDays / 7) + 1;
    heading.textContent = week <= 104 ? this.text.thisWeek : this.text.older;
    message.textContent = week <= 104 ? fill(this.text.weekMessage, { week }) : this.text.olderMessage;
  }
  
  resetButtonState() {
    const button = document.getElementById('calculate-baby-age');
    const text = document.getElementById('calculate-text');
    
    if (button && text) {
      button.disabled = false;
      text.textContent = this.text.recalculate;
    }
  }
  
  // The titles, descriptions and tips are in text/<language>.json under the name
  loadMilestoneDatabase() {
    return [
      {
        name: "First Smiles",
        icon: "smile",
        tone: "play",
        minAgeMonths: 1.5,
        maxAgeMonths: 2
      },
      {
        name: "Head Control",
        icon: "move",
        tone: "grow",
        minAgeMonths: 2,
        maxAgeMonths: 4
      },
      {
        name: "Rolling Over",
        icon: "move",
        tone: "grow",
        minAgeMonths: 4,
        maxAgeMonths: 6
      },
      {
        name: "Sitting Supported",
        icon: "move",
        tone: "grow",
        minAgeMonths: 4,
        maxAgeMonths: 7
      },
      {
        name: "Babbling",
        icon: "speech",
        tone: "guide",
        minAgeMonths: 5,
        maxAgeMonths: 8
      },
      {
        name: "Sitting Independently",
        icon: "move",
        tone: "grow",
        minAgeMonths: 6,
        maxAgeMonths: 9
      },
      {
        name: "Crawling",
        icon: "move",
        tone: "grow",
        minAgeMonths: 7,
        maxAgeMonths: 11
      },
      {
        name: "Pulling to Stand",
        icon: "move",
        tone: "grow",
        minAgeMonths: 8,
        maxAgeMonths: 12
      },
      {
        name: "First Words",
        icon: "speech",
        tone: "guide",
        minAgeMonths: 10,
        maxAgeMonths: 14
      },
      {
        name: "Walking",
        icon: "move",
        tone: "grow",
        minAgeMonths: 12,
        maxAgeMonths: 18
      },
      {
        name: "Two-Word Phrases",
        icon: "speech",
        tone: "guide", 
        minAgeMonths: 18,
        maxAgeMonths: 24
      },
      {
        name: "Running",
        icon: "move",
        tone: "grow",
        minAgeMonths: 20,
        maxAgeMonths: 30
      },
      {
        name: "Potty Training",
        icon: "list",
        tone: "care",
        minAgeMonths: 24,
        maxAgeMonths: 36
      },
      {
        name: "Playing with Others",
        icon: "smile",
        tone: "play",
        minAgeMonths: 30,
        maxAgeMonths: 42
      }
    ];
  }
  
  storeData(birthDate) {
    try {
      localStorage.setItem('magerly_baby_data', JSON.stringify({ birthDate: formatLocalDate(birthDate) }));
      return true;
    } catch {
      return false;
    }
  }
  
  removeStoredData() {
    try {
      localStorage.removeItem('magerly_baby_data');
      localStorage.removeItem('magerly_calculator_used');
    } catch {
      // Storage is blocked, so nothing was saved
    }
  }
  
  // Shows the saved result again, without moving the page
  restoreSavedDate() {
    let saved;
    try {
      saved = localStorage.getItem('magerly_baby_data');
    } catch {
      return;
    }
    if (!saved) return;
    
    let birthDate;
    try {
      birthDate = parseLocalDate(JSON.parse(saved).birthDate);
    } catch {
      birthDate = new Date(NaN);
    }
    
    // Damaged, or the child is now over 5: start fresh
    if (this.getDateError(birthDate)) {
      this.removeStoredData();
      return;
    }
    
    this.birthDateInput.value = formatLocalDate(birthDate);
    this.displayResults(birthDate);
  }
  
  clearStoredData() {
    this.removeStoredData();
    this.birthDateInput.value = '';
    this.resultsContainer.classList.add('hidden');
    this.birthDateInput.focus();
    this.announce(this.text.cleared);
    
    const confirmation = document.createElement('div');
    confirmation.className = 'fixed top-4 inset-x-4 sm:left-auto bg-primary-700 text-white px-4 py-2 rounded-lg shadow-lg z-50';
    confirmation.setAttribute('aria-hidden', 'true');
    confirmation.textContent = this.text.cleared;
    document.body.appendChild(confirmation);
    setTimeout(() => confirmation.remove(), 4000);
  }
  
  showError(message) {
    this.birthDateInput.setAttribute('aria-invalid', String(Boolean(message)));
    if (!this.errorContainer) return;
    this.errorContainer.textContent = message;
    this.errorContainer.classList.toggle('hidden', !message);
  }
}

// Initialize age calculator
function initAgeCalculator() {
  const calculator = new BabyAgeCalculator();
   
  return calculator;
}

// Smooth scrolling for navigation links
// Enhanced navigation functionality
class NavigationController {
  constructor() {
    this.header = null;
    this.mobileMenuButton = null;
    this.mobileMenu = null;
    this.isMenuOpen = false;
    this.lastScrollY = window.scrollY;
    
    this.init();
  }
  
  init() {
    this.header = document.querySelector('nav[role="navigation"]') || document.querySelector('header nav');
    this.mobileMenuButton = document.getElementById('mobile-menu-button');
    this.mobileMenu = document.getElementById('mobile-menu-overlay');
    
    // Initialize smooth scrolling
    this.initSmoothScrolling();
    
    // Initialize mobile menu
    this.initMobileMenu();
    
    // Initialize header scroll effects
    this.initScrollEffects();
    
  }
  
  initSmoothScrolling() {
  const navLinks = document.querySelectorAll('a[href^="#"]');
  
  navLinks.forEach(link => {
      link.addEventListener('click', (e) => {
        // Leave Ctrl, Shift and Cmd clicks to the browser
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        
        const targetId = link.getAttribute('href').substring(1);
        const targetElement = document.getElementById(targetId);
        
        if (targetElement) {
          e.preventDefault();
          
          // Close mobile menu if open
          this.closeMobileMenu();
          
          // Smooth scroll to target
          const headerHeight = this.header ? this.header.offsetHeight : 0;
          const targetPosition = targetElement.getBoundingClientRect().top + window.scrollY - headerHeight - 20;
          
          window.scrollTo({
            top: targetPosition,
            behavior: scrollMotion()
          });
          
          // Update URL hash without jumping
          history.replaceState(null, null, `#${targetId}`);
      
      // Track navigation click
      utils.trackEvent('navigation_click', {
            target_section: targetId,
            source: 'navigation_menu'
          });
          
          // Focus the target element for accessibility
          setTimeout(() => {
            targetElement.setAttribute('tabindex', '-1');
            targetElement.focus({preventScroll: true});
          }, 500);
        }
      });
    });
  }
  
  initMobileMenu() {
    if (!this.mobileMenuButton || !this.mobileMenu) return;
    
    // Mobile menu toggle
    this.mobileMenuButton.addEventListener('click', () => {
      this.toggleMobileMenu();
    });
    
    this.trapFocus();
    
    // Close menu when clicking outside
    this.mobileMenu.addEventListener('click', (e) => {
      if (e.target === this.mobileMenu) {
        this.closeMobileMenu();
      }
    });
    
    // Close menu with escape key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.isMenuOpen) {
        this.closeMobileMenu();
      }
    });
    
    // Close menu button
    const closeButton = this.mobileMenu.querySelector('#mobile-menu-close');
    if (closeButton) {
      closeButton.addEventListener('click', () => {
        this.closeMobileMenu();
      });
    }
    
    // Close menu when navigation links are clicked
    const mobileNavLinks = this.mobileMenu.querySelectorAll('a');
    mobileNavLinks.forEach(link => {
      link.addEventListener('click', () => {
        this.closeMobileMenu();
      });
    });
  }
  
  toggleMobileMenu() {
    if (this.isMenuOpen) {
      this.closeMobileMenu();
    } else {
      this.openMobileMenu();
    }
  }
  
  openMobileMenu() {
    this.mobileMenu.classList.remove('hidden');
    this.mobileMenu.setAttribute('aria-hidden', 'false');
    this.mobileMenuButton.setAttribute('aria-expanded', 'true');
    this.isMenuOpen = true;
    
    // Focus the first control when the menu opens
    setTimeout(() => this.mobileMenu.querySelector('a, button')?.focus(), 100);
    
    // Track menu open
    utils.trackEvent('mobile_menu_opened');
  }
  
  closeMobileMenu() {
    if (!this.isMenuOpen) return;
    
    this.mobileMenu.classList.add('hidden');
    this.mobileMenu.setAttribute('aria-hidden', 'true');
    this.mobileMenuButton.setAttribute('aria-expanded', 'false');
    this.isMenuOpen = false;
    
    // Return focus to menu button
    this.mobileMenuButton.focus();
  }
  
  trapFocus() {
    const focusableElements = this.mobileMenu.querySelectorAll(
      'a, button, [tabindex]:not([tabindex="-1"])'
    );
    const firstElement = focusableElements[0];
    const lastElement = focusableElements[focusableElements.length - 1];
    
    // Handle tab navigation within menu
    this.mobileMenu.addEventListener('keydown', (e) => {
      if (e.key === 'Tab') {
        if (e.shiftKey) {
          // Shift+Tab
          if (document.activeElement === firstElement) {
            e.preventDefault();
            lastElement.focus();
          }
        } else {
          // Tab
          if (document.activeElement === lastElement) {
            e.preventDefault();
            firstElement.focus();
          }
        }
      }
    });
  }
  
  initScrollEffects() {
    if (!this.header) return;

    window.addEventListener('scroll', () => {
      const currentScrollY = window.scrollY;

      if (currentScrollY > 10) {
        this.header.classList.add('header-scrolled');
      } else {
        this.header.classList.remove('header-scrolled');
      }

      this.lastScrollY = currentScrollY;
    }, { passive: true });

    this.initActiveNavObserver();
  }

  initActiveNavObserver() {
    const sections = document.querySelectorAll('section[id]');
    const navLinks = document.querySelectorAll('nav a[href^="#"]');
    if (sections.length === 0 || navLinks.length === 0) return;

    const navLinkMap = new Map();
    navLinks.forEach(link => {
      const id = link.getAttribute('href')?.substring(1);
      if (id) navLinkMap.set(id, link);
    });

    const headerHeight = this.header ? this.header.offsetHeight : 0;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach(entry => {
          const id = entry.target.getAttribute('id');
          const link = navLinkMap.get(id);
          if (!link) return;

          if (entry.isIntersecting) {
            navLinks.forEach(l => {
              l.classList.remove('text-primary-600');
              l.removeAttribute('aria-current');
            });
            link.classList.add('text-primary-600');
            link.setAttribute('aria-current', 'location');
          }
        });
      },
      {
        rootMargin: `-${headerHeight + 20}px 0px -60% 0px`,
        threshold: 0
      }
    );

    sections.forEach(section => observer.observe(section));
  }

}

// A button that shows or hides the element named in its aria-controls
function initDisclosure(button) {
  const panel = document.getElementById(button.getAttribute('aria-controls'));
  if (!panel) return;
  
  button.addEventListener('click', () => {
    const open = button.getAttribute('aria-expanded') !== 'true';
    button.setAttribute('aria-expanded', String(open));
    panel.classList.toggle('hidden', !open);
  });
}

function initLanguageMenu() {
  const selector = document.getElementById('language-selector');
  const toggle = document.getElementById('language-toggle');
  if (!selector || !toggle) return;
  
  initDisclosure(toggle);
  const isOpen = () => toggle.getAttribute('aria-expanded') === 'true';
  
  document.addEventListener('click', (e) => {
    if (isOpen() && !selector.contains(e.target)) toggle.click();
  });
  selector.addEventListener('focusout', (e) => {
    if (isOpen() && e.relatedTarget && !selector.contains(e.relatedTarget)) toggle.click();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isOpen()) {
      toggle.click();
      toggle.focus();
    }
  });
}

function initSmoothScrolling() {
  // Enhanced navigation is now handled by NavigationController
  new NavigationController();
}

// The carousel is a native scroll area: it can be swiped, and the buttons move it by one screenshot.
function initCarousel() {
  const track = document.getElementById('carousel-track');
  const prev = document.getElementById('carousel-prev');
  const next = document.getElementById('carousel-next');
  const slide = track?.querySelector('.carousel-slide');
  if (!slide || !prev || !next) return;
  
  const move = (step) => track.scrollBy({ left: step * slide.offsetWidth, behavior: scrollMotion() });
  prev.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => move(1));
  
  // aria-disabled keeps keyboard focus on the button at either end
  const update = () => {
    // On wide screens all pictures fit, so there is nothing to scroll
    const fits = track.scrollWidth - track.clientWidth < 5;
    prev.hidden = fits;
    next.hidden = fits;
    prev.setAttribute('aria-disabled', String(track.scrollLeft < 5));
    next.setAttribute('aria-disabled', String(track.scrollLeft + track.clientWidth > track.scrollWidth - 5));
  };
  track.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  update();
}

// Blog list: filter by topic and search in titles and summaries. The choice stays in the address,
// so it is still there after opening an article and going back.
function initBlogFilter() {
  const bar = document.getElementById('blog-filter');
  if (!bar) return;
  
  const search = document.getElementById('blog-search');
  const count = document.getElementById('blog-count');
  const empty = document.getElementById('blog-empty');
  // A language with few articles may have none on a topic
  const buttons = [...bar.querySelectorAll('[data-topic]')].filter((button) => {
    const { topic } = button.dataset;
    const used = !topic || document.querySelector(`.post-grid > .card .topic-chip.tone-${topic}`);
    if (!used) button.remove();
    return used;
  });
  const normalize = (value) => value.toLocaleLowerCase(document.documentElement.lang).replace(/ё/g, 'е').replace(/[’]/g, "'").trim();
  const posts = [...document.querySelectorAll('.post-grid > .card')].map((card) => ({
    card,
    text: normalize(`${card.querySelector('.topic-chip').textContent} ${card.querySelector('h2').textContent} ${card.querySelector('p').textContent}`),
  }));
  const params = new URLSearchParams(location.search);
  let topic = buttons.some((button) => button.dataset.topic === params.get('topic')) ? params.get('topic') : '';
  search.value = params.get('q') || '';
  
  const update = () => {
    const words = normalize(search.value).split(/\s+/).filter(Boolean);
    let shown = 0;
    posts.forEach(({ card, text: content }) => {
      const match = (!topic || card.querySelector(`.topic-chip.tone-${topic}`)) && words.every((word) => content.includes(word));
      card.hidden = !match;
      if (match) shown += 1;
    });
    buttons.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.topic === topic)));
    const filtered = Boolean(topic || words.length);
    count.classList.toggle('hidden', !filtered || !shown);
    count.textContent = filtered ? plural(text.articles, shown) : '';
    empty.classList.toggle('hidden', shown > 0);
    
    const url = new URL(location.href);
    url.searchParams.delete('topic');
    url.searchParams.delete('q');
    if (topic) url.searchParams.set('topic', topic);
    if (words.length) url.searchParams.set('q', search.value.trim());
    if (url.href !== location.href) history.replaceState(history.state, '', url);
  };
  
  // The cards that stay glide to their new places
  const glide = () => {
    if (!document.startViewTransition || scrollMotion() === 'auto') return update();
    
    posts.forEach(({ card }, index) => (card.style.viewTransitionName = `post-${index}`));
    const transition = document.startViewTransition(update);
    transition.ready.catch(() => {});
    transition.finished.finally(() =>
      posts.forEach(({ card }) => (card.style.viewTransitionName = ''))
    );
  };
  
  buttons.forEach((button) =>
    button.addEventListener('click', () => {
      topic = button.dataset.topic;
      glide();
    })
  );
  search.addEventListener('input', update);
  document.getElementById('blog-reset').addEventListener('click', () => {
    topic = '';
    search.value = '';
    update();
    search.focus();
  });
  
  bar.classList.replace('hidden', 'flex');
  bar.classList.add('flex-col');
  update();
}

// Between pages, the picture on an article card and the cover of that article are one picture.
// The style names the cover; here the card that was opened, or left, gets the same name.
function shareCover(transition, url) {
  // The browser may skip a transition, which is no error
  transition?.ready.catch(() => {});
  if (!transition || !url) return;
  const image = [...document.querySelectorAll('a.card')].find((card) => card.href === url)?.querySelector('img');
  const box = image?.getBoundingClientRect();
  if (!box || box.bottom < 0 || box.top > window.innerHeight) return;
  
  const cover = document.querySelector(".article-column img[fetchpriority='high']");
  if (cover) cover.style.viewTransitionName = 'none';
  image.style.viewTransitionName = 'article-cover';
  transition.finished.finally(() => {
    if (cover) cover.style.viewTransitionName = '';
    image.style.viewTransitionName = '';
  });
}
window.addEventListener('pageswap', (event) => shareCover(event.viewTransition, event.activation?.entry?.url));
window.addEventListener('pagereveal', (event) => shareCover(event.viewTransition, window.navigation?.activation?.from?.url));

// Footer functionality
function initFooter() {
  // Update copyright year
  updateCopyrightYear();
  
  // Initialize social media links
  initSocialMediaLinks();
  
  // Add footer accessibility enhancements
  enhanceFooterAccessibility();
}

function updateCopyrightYear() {
  const currentYear = new Date().getFullYear();
  const copyrightElements = document.querySelectorAll('[data-copyright-year], .copyright-year');
  
  copyrightElements.forEach(element => {
    // Replace the year in the text content
    element.textContent = element.textContent.replace(/\d{4}/, currentYear);
  });
  
  // Also handle cases where we just need to set the year directly
  const yearElements = document.querySelectorAll('[data-year]');
  yearElements.forEach(element => {
    element.textContent = currentYear;
  });
}

function initSocialMediaLinks() {
  const socialLinks = document.querySelectorAll('footer a[href*="facebook"], footer a[href*="twitter"], footer a[href*="instagram"], footer a[href*="linkedin"]');
  
  socialLinks.forEach(link => {
    // Ensure external social links open in new tab with security attributes
    if (link.hostname !== window.location.hostname) {
      link.setAttribute('target', '_blank');
      link.setAttribute('rel', 'noopener noreferrer');
      
      // Add screen reader text for external links
      const srText = document.createElement('span');
      srText.className = 'sr-only';
      srText.textContent = ` (${text.newTab})`;
      link.appendChild(srText);
    }
    
    // Track social media clicks
    link.addEventListener('click', function() {
      const platform = getSocialPlatform(this.href);
      utils.trackEvent('social_media_click', {
        platform: platform,
        location: 'footer'
      });
    });
  });
}

function getSocialPlatform(url) {
  if (url.includes('facebook')) return 'facebook';
  if (url.includes('instagram')) return 'instagram';
  return 'unknown';
}

function enhanceFooterAccessibility() {
  const footer = document.querySelector('footer');
  if (!footer) return;
  
  // Add landmark role if not present
  if (!footer.getAttribute('role')) {
    footer.setAttribute('role', 'contentinfo');
  }
  
  // Add better structure to footer navigation
  const footerNavSections = footer.querySelectorAll('h3');
  footerNavSections.forEach((heading, index) => {
    const headingId = `footer-section-${index}`;
    heading.id = headingId;
    
    // Find the associated list and add aria-labelledby
    const nextElement = heading.nextElementSibling;
    if (nextElement && nextElement.tagName === 'UL') {
      nextElement.setAttribute('aria-labelledby', headingId);
    }
  });
}
