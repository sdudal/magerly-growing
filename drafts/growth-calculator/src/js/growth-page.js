// Growth percentile calculator. Everything is worked out in the browser; nothing is sent or saved.
import { LAST_DAY, lmsFor, percentile, valueAt, zScore } from './growth.js';

const KG_PER_LB = 0.45359237;
const CM_PER_IN = 2.54;
const MEASURES = ['weight', 'length', 'head'];
const LINES = [
  [3, -1.88079],
  [15, -1.03643],
  [50, 0],
  [85, 1.03643],
  [97, 1.88079],
];

const ordinal = (n) => {
  const ending = { one: 'st', two: 'nd', few: 'rd' }[new Intl.PluralRules('en', { type: 'ordinal' }).select(n)];
  return `${n}${ending || 'th'}`;
};

const TEXT = {
  en: {
    locale: 'en-US',
    names: { weight: 'Weight', length: 'Length', height: 'Height', head: 'Head circumference' },
    percentile: (n) => `${ordinal(n)} percentile`,
    below: 'Below the 1st percentile',
    above: 'Above the 99th percentile',
    children: { boy: 'boys', girl: 'girls' },
    meaning: (n, sex, value) =>
      `Of 100 ${sex} this age in the WHO study, about ${n} measure less than ${value} and ${100 - n} measure more.`,
    range: (low, high) => `From the 3rd to the 97th percentile at this age: ${low} to ${high}.`,
    outside: 'This is outside the range of most children. Measure again, and show the result to your doctor.',
    chart: (name, value, result) => `${name} chart with five WHO percentile lines. Your child: ${value}, ${result}.`,
    ageInMonths: 'Age in months',
    ageInYears: 'Age in years',
    child: 'Your child',
    units: { kg: 'kg', lb: 'lb', oz: 'oz', cm: 'cm', in: 'in' },
    errors: {
      sex: 'Choose boy or girl. WHO has separate tables for each.',
      birth: 'Enter the full birth date: day, month and year.',
      order: 'The measuring day must be on or after the birth date, and not in the future.',
      age: 'The WHO tables here end at 5 years.',
      none: 'Enter at least one measurement.',
      odd: (name) => `${name}: this number does not fit the age. Check it and the units.`,
    },
  },
  ru: {
    locale: 'ru-RU',
    names: { weight: 'Вес', length: 'Рост', height: 'Рост', head: 'Окружность головы' },
    percentile: (n) => `${n}-й перцентиль`,
    below: 'Ниже 1-го перцентиля',
    above: 'Выше 99-го перцентиля',
    children: { boy: 'мальчиков', girl: 'девочек' },
    meaning: (n, sex, value) =>
      `Из 100 ${sex} этого возраста в исследовании ВОЗ примерно у ${n} показатель меньше ${value}, а у ${100 - n} больше.`,
    range: (low, high) => `От 3-го до 97-го перцентиля в этом возрасте: от ${low} до ${high}.`,
    outside: 'Это за пределами значений большинства детей. Измерьте еще раз и покажите результат врачу.',
    chart: (name, value, result) => `${name}: график с пятью линиями перцентилей ВОЗ. Ваш ребенок: ${value}, ${result}.`,
    ageInMonths: 'Возраст в месяцах',
    ageInYears: 'Возраст в годах',
    child: 'Ваш ребенок',
    units: { kg: 'кг', lb: 'фунт.', oz: 'унц.', cm: 'см', in: 'дюйм.' },
    errors: {
      sex: 'Выберите, мальчик или девочка. У ВОЗ для них разные таблицы.',
      birth: 'Введите дату рождения полностью: день, месяц и год.',
      order: 'День измерения не может быть раньше рождения или в будущем.',
      age: 'Таблицы ВОЗ здесь заканчиваются на 5 годах.',
      none: 'Введите хотя бы одно измерение.',
      odd: (name) => `${name}: число не подходит к возрасту. Проверьте его и единицы.`,
    },
  },
};
const text = document.documentElement.lang === 'ru' ? TEXT.ru : TEXT.en;
// The page made to be shown inside other websites
const isEmbed = 'embed' in document.body.dataset;
const $ = (id) => document.getElementById(id);
const form = $('growth-form');
const results = $('growth-results');
const error = $('growth-error');

const today = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const dayNumber = (date) => Date.parse(`${date}T00:00:00Z`) / 86400000;
const number = (id) => Number($(id).value.trim().replace(',', '.'));
const isUS = () => form.elements.units.value === 'us';

function show(measure, value) {
  const format = (n, digits) => n.toLocaleString(text.locale, { maximumFractionDigits: digits });
  if (measure === 'weight') {
    if (!isUS()) return `${format(value, 2)} ${text.units.kg}`;
    const ounces = Math.round((value / KG_PER_LB) * 16);
    return `${Math.floor(ounces / 16)} ${text.units.lb} ${ounces % 16} ${text.units.oz}`;
  }
  return isUS() ? `${format(value / CM_PER_IN, 1)} ${text.units.in}` : `${format(value, 1)} ${text.units.cm}`;
}

function readMeasure(measure) {
  if (measure === 'weight') {
    return isUS() ? (number('weight') + number('ounces') / 16) * KG_PER_LB : number('weight');
  }
  return number(measure) * (isUS() ? CM_PER_IN : 1);
}

function chart(measure, sex, day, value, label) {
  // As wide as the card, so the text keeps its size on a phone
  const width = Math.min(640, Math.max(260, results.clientWidth - 48));
  const height = 320;
  const box = { left: 34, right: 30, top: 16, bottom: 44 };
  const years = day > 730;
  const lastDay = years ? LAST_DAY : 730;
  const days = Array.from({ length: 74 }, (_, i) => Math.round((i / 73) * lastDay));
  const unit = measure === 'weight' ? (isUS() ? KG_PER_LB : 1) : isUS() ? CM_PER_IN : 1;
  const curves = LINES.map(([, z]) => days.map((d) => valueAt(lmsFor(measure, sex, d), z) / unit));
  const point = value / unit;
  const low = Math.min(point, curves[0][0]);
  const high = Math.max(point, curves[4][days.length - 1]);
  const step = [1, 2, 5, 10, 20].find((size) => (high - low) / size <= 8) || 50;
  const min = Math.floor(low / step) * step;
  const max = Math.ceil(high / step) * step;
  const x = (d) => (box.left + (d / lastDay) * (width - box.left - box.right)).toFixed(1);
  const y = (v) => (height - box.bottom - ((v - min) / (max - min)) * (height - box.top - box.bottom)).toFixed(1);

  const rows = [];
  for (let v = min; v <= max; v += step) {
    rows.push(
      `<line x1="${box.left}" x2="${width - box.right}" y1="${y(v)}" y2="${y(v)}" stroke="#e5e7eb"/><text x="${box.left - 8}" y="${y(v)}" dy="0.35em" text-anchor="end">${v}</text>`
    );
  }
  const columns = (years ? [0, 1, 2, 3, 4, 5] : width < 480 ? [0, 6, 12, 18, 24] : [0, 3, 6, 9, 12, 15, 18, 21, 24]).map(
    (n) =>
      `<text x="${x((n / (years ? 5 : 24)) * lastDay)}" y="${height - box.bottom + 20}" text-anchor="middle">${n}</text>`
  );
  // Line names stand at the right end, at least 14 apart
  const ends = curves.map((curve) => Number(y(curve[days.length - 1])));
  [1, 0].forEach((i) => (ends[i] = Math.max(ends[i], ends[i + 1] + 14)));
  [3, 4].forEach((i) => (ends[i] = Math.min(ends[i], ends[i - 1] - 14)));
  const lines = curves.map((curve, i) => {
    const middle = LINES[i][0] === 50;
    return `<polyline points="${curve.map((v, n) => `${x(days[n])},${y(v)}`).join(' ')}" fill="none" stroke="${middle ? '#4b5563' : '#9ca3af'}" stroke-width="${middle ? 2 : 1.5}"/><text x="${width - box.right + 6}" y="${ends[i]}" dy="0.35em">${LINES[i][0]}</text>`;
  });
  const px = Number(x(day));
  const py = Number(y(point));
  const right = px > width / 2;
  // The label stands on the free side: above the curves on the left, below them on the right
  const name = `<text x="${right ? px - 4 : px + 4}" y="${right ? py + 24 : py - 14}" text-anchor="${right ? 'end' : 'start'}" font-weight="600" fill="#111827" stroke="#fff" stroke-width="4" paint-order="stroke">${text.child}</text>`;
  return `<svg viewBox="0 0 ${width} ${height}" class="w-full h-auto" role="img" aria-label="${label}" font-size="13" fill="#4b5563">
    ${rows.join('')}${columns.join('')}
    <text x="${(width + box.left - box.right) / 2}" y="${height - 6}" text-anchor="middle">${years ? text.ageInYears : text.ageInMonths}</text>
    ${lines.join('')}
    <circle cx="${px}" cy="${py}" r="7" fill="#2563eb" stroke="#fff" stroke-width="2"/>${name}
  </svg>`;
}

function resultCard({ measure, sex, day, value, z }) {
  const lms = lmsFor(measure, sex, day);
  const name = text.names[measure === 'length' && day > 730 ? 'height' : measure];
  const exact = percentile(z);
  const rounded = Math.min(99, Math.max(1, Math.round(exact)));
  const result = exact < 1 ? text.below : exact > 99 ? text.above : text.percentile(rounded);
  const shown = show(measure, value);
  const typical = Math.abs(z) <= 1.88079;
  return `
    <section class="card">
      <h2 class="text-lg font-semibold text-gray-700">${name}: ${shown}</h2>
      <p class="text-3xl font-bold text-primary-700 mt-1 mb-3">${result}</p>
      ${exact < 1 || exact > 99 ? '' : `<p class="text-gray-700">${text.meaning(rounded, text.children[sex], shown)}</p>`}
      <p class="text-gray-700">${text.range(show(measure, valueAt(lms, -1.88079)), show(measure, valueAt(lms, 1.88079)))}</p>
      ${typical ? '' : `<p class="mt-3 p-3 rounded-lg tone-play" style="background: var(--tone); color: var(--tone-ink)">${text.outside}</p>`}
      <div class="mt-4">${chart(measure, sex, day, value, text.chart(name, shown, result))}</div>
    </section>`;
}

// What to show, or a message and the field to correct
function calculate() {
  const sex = form.elements.sex.value;
  if (!sex) return { message: text.errors.sex, field: form.elements.sex[0] };
  const birth = $('growth-birth').value;
  if (!birth) return { message: text.errors.birth, field: $('growth-birth') };
  const measured = $('growth-date').value || today();
  const day = dayNumber(measured) - dayNumber(birth);
  if (day < 0 || measured > today()) return { message: text.errors.order, field: $('growth-date') };
  if (day > LAST_DAY) return { message: text.errors.age, field: $('growth-birth') };

  const filled = MEASURES.filter((measure) => $(measure).value.trim());
  if (!filled.length) return { message: text.errors.none, field: $('weight') };
  const list = filled.map((measure) => {
    const value = readMeasure(measure);
    return { measure, sex, day, value, z: value > 0 ? zScore(lmsFor(measure, sex, day), value) : NaN };
  });
  // Far outside what WHO calls possible: a slip or the wrong units
  const odd = list.find(({ z }) => !(Math.abs(z) <= 6));
  if (odd) {
    const name = text.names[odd.measure];
    return { message: text.errors.odd(name), field: $(odd.measure) };
  }
  return { list };
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const { list, message, field } = calculate();
  error.textContent = message || '';
  error.classList.toggle('hidden', !message);
  $('growth-next')?.classList.toggle('hidden', !list);
  results.innerHTML = list ? list.map(resultCard).join('') : '';
  if (!list) return field.focus();
  results.focus({ preventScroll: true });
  results.scrollIntoView({
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    block: 'start',
  });
  window.gtag?.('event', 'growth_calculator_used');
});

// Labels follow the chosen units. The numbers are cleared, so 7 kg does not turn into 7 lb.
function updateUnits() {
  const us = isUS();
  form.querySelectorAll('[data-metric]').forEach((label) => {
    label.textContent = us ? label.dataset.us : label.dataset.metric;
  });
  $('ounces-field').classList.toggle('hidden', !us);
  $('ounces').value = '';
}
form.querySelectorAll('[name="units"]').forEach((radio) =>
  radio.addEventListener('change', () => {
    MEASURES.forEach((id) => ($(id).value = ''));
    updateUnits();
  })
);

form.noValidate = true;
$('growth-birth').max = today();
$('growth-date').max = today();
$('growth-date').value = today();
try {
  // The birth date saved by the age calculator on this device
  const saved = isEmbed ? '' : JSON.parse(localStorage.getItem('magerly_baby_data'))?.birthDate;
  if (/^\d{4}-\d{2}-\d{2}$/.test(saved)) $('growth-birth').value = saved;
} catch {
  // Nothing saved
}
updateUnits();

// The website around the embedded page uses this to fit the frame to its content
if (isEmbed && window.parent !== window) {
  new ResizeObserver(() => {
    window.parent.postMessage({ magerlyHeight: Math.ceil(document.body.getBoundingClientRect().height) }, '*');
  }).observe(document.body);
}

$('embed-copy')?.addEventListener('click', async ({ currentTarget: button }) => {
  const code = $('embed-code');
  let copied = true;
  try {
    await navigator.clipboard.writeText(code.value);
  } catch {
    code.select();
    copied = document.execCommand('copy');
  }
  $('embed-status').textContent = copied ? button.dataset.done : button.dataset.fail;
});
