// Milestone checklist: shows one age at a time and prints one age or all of them.
// Ticks are not saved or sent. Without JavaScript all ages are shown and can be printed.
const sheets = [...document.querySelectorAll('.checklist-sheet')];
const buttons = [...document.querySelectorAll('[data-age]')];

function show(age) {
  sheets.forEach((sheet) => sheet.classList.toggle('hidden', sheet.id !== `age-${age}`));
  buttons.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.age === age)));
}

// The last checklist age the child has reached, from the birth date saved by the age calculator
function savedAge() {
  try {
    const [year, month, day] = JSON.parse(localStorage.getItem('magerly_baby_data')).birthDate.split('-').map(Number);
    const now = new Date();
    const months = (now.getFullYear() - year) * 12 + now.getMonth() + 1 - month - (now.getDate() < day ? 1 : 0);
    return buttons.map((button) => button.dataset.age).findLast((age) => Number(age) <= months);
  } catch {
    return null;
  }
}

buttons.forEach((button) => button.addEventListener('click', () => show(button.dataset.age)));
document.getElementById('checklist-ages').classList.remove('hidden');
document.querySelectorAll('[data-print]').forEach((button) =>
  button.addEventListener('click', () => {
    document.documentElement.classList.toggle('print-all', button.dataset.print === 'all');
    window.gtag?.('event', 'checklist_printed', { pages: button.dataset.print });
    window.print();
  })
);
window.addEventListener('afterprint', () => document.documentElement.classList.remove('print-all'));

const fromAddress = window.location.hash.replace('#age-', '');
show(buttons.some((button) => button.dataset.age === fromAddress) ? fromAddress : savedAge() || buttons[0].dataset.age);
