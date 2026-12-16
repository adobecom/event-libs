import { createTag } from '../../../utils/utils.js';

/*
 * C2 sponsor-form: the sponsorship interest form of summit.adobe.com/na/become-a-sponsor, posting
 * to the same systems as the source page (assets/app.js):
 *  1. if the visitor opts in to emails, the Adobe subscription API (JSON: email, sname,
 *     consent_notice, current_url); a failure doesn't stop step 2, as on the source;
 *  2. the sponsor lead action (form-encoded: eventhost, first_name, last_name, title, email,
 *     phone, company, company_type, area_of_expertise, how_did_you_hear_about_event,
 *     referral_name, promo_email). When the response echoes the event host, the visitor goes to
 *     the thank-you page; otherwise an error message shows.
 * A hidden honeypot field (left empty by people) blocks bot submissions, as on the source.
 *
 * Authoring:
 *   | Sponsor Form |
 *   | <h2>title</h2> intro text            |   (row 1, optional)
 *   | endpoint     | <lead action URL>     |
 *   | event-host   | <event host key>      |
 *   | subscription | <subscription name>   |   (optional: no opt-in call without it)
 *   | redirect     | <thank-you path>      |
 *   | consent      | consent text (links)  |
 *   | error        | error message         |   (optional)
 *
 * Previews (aem.page, aem.live, hlx.page/live, localhost) don't send anything: the form
 * validates, logs what it would send and goes to the thank-you page. Add ?sponsor-form=live to a
 * preview URL to send for real.
 */

export const FIELDS = [
  { name: 'first_name', label: 'First name', type: 'text', required: true, maxlength: 40, autocomplete: 'given-name', error: 'Please enter a first name.' },
  { name: 'last_name', label: 'Last name', type: 'text', required: true, maxlength: 80, autocomplete: 'family-name', error: 'Please enter a last name.' },
  { name: 'title', label: 'Title', type: 'text', required: true, maxlength: 40, autocomplete: 'organization-title', error: 'Please enter a title.' },
  { name: 'email', label: 'Email', type: 'email', required: true, maxlength: 80, autocomplete: 'email', error: 'Please enter an email address.' },
  { name: 'phone', label: 'Phone', type: 'tel', required: true, maxlength: 40, autocomplete: 'tel', error: 'Please enter a phone number.' },
  { name: 'company', label: 'Company name', type: 'text', required: true, maxlength: 40, autocomplete: 'organization', error: 'Please enter a company name.' },
  {
    name: 'company_type',
    label: 'Company type',
    type: 'select',
    required: true,
    placeholder: 'Select type...',
    error: 'Please select a company type.',
    options: ['Agency', 'Ecommerce', 'Education/Training', 'Hardware', 'Independent Software', 'Lifestyles', 'Social Media', 'Staffing', 'Technology Software & Services', 'Telecommunications', 'Other'],
  },
  {
    name: 'area_of_expertise',
    label: 'Area of expertise',
    type: 'select',
    placeholder: 'Select an option...',
    // options per company type; the field shows only for these types (source become.js)
    byType: {
      Agency: ['Advertising/Media Buying', 'Consulting', 'Design', 'Experiential Marketing', 'Marketing', 'System Integrator', 'Web Development', 'Other'],
      Hardware: ['Data Storage', 'Displays', 'Laptop', 'Work Station'],
      'Independent Software': ['Billing/Project/Time Software', 'Web Apps', 'Other'],
      Lifestyles: ['Apparel', 'Automotive', 'Bank/Financial Services', 'Entertainment', 'Insurance', 'Retail', 'Travel/Hospitality', 'Other'],
      'Technology Software & Services': ['Asset Management', 'Content Management', 'Customer Experience', 'Customer Intelligence', 'Hosting', 'Marketing Automation', 'Project Management', 'Storage', 'Other'],
    },
  },
  {
    name: 'how_did_you_hear_about_event',
    label: 'How did you learn about Adobe Summit?',
    type: 'select',
    required: true,
    placeholder: 'Select an option...',
    error: 'Select how you learned about Summit.',
    options: ['Adobe Representative', 'Past sponsor', 'From a colleague', 'Summit website', 'Social Media', 'Internet search', 'By a previous Summit attendee', 'Summit newsletter', 'Other'],
  },
  { name: 'referral_name', label: 'Referral name', type: 'text', maxlength: 80 },
];

const OPT_IN = { name: 'promo_email', legend: 'Would you like to receive email updates on Summit sponsorship opportunities?', error: 'Select yes or no.' };
const HONEYPOT = 'htitle';
const SUBSCRIBE_URL = 'https://www.adobe.com/api2/subscribe_v1';
const DEFAULT_ERROR = 'There was a problem submitting your data. Please try again later.';

export const env = {
  navigate: (url) => window.location.assign(url),
  isLive: () => {
    if (new URLSearchParams(window.location.search).get('sponsor-form') === 'live') return true;
    const host = window.location.hostname;
    return !(/\.(aem|hlx)\.(page|live)$/.test(host) || host === 'localhost' || host === '127.0.0.1');
  },
};

function readConfig(el) {
  const config = {};
  let intro = null;
  [...el.querySelectorAll(':scope > div')].forEach((row, i) => {
    const cells = [...row.children];
    if (cells.length >= 2 && cells[0].textContent.trim()) {
      const key = cells[0].textContent.trim().toLowerCase();
      config[key] = key === 'consent' ? cells[1] : cells[1].textContent.trim();
    } else if (i === 0 && cells[0]) {
      intro = cells[0];
    }
  });
  return { config, intro };
}

let uid = 0;

function errorFor(id, text) {
  return createTag('p', { class: 'sponsor-form-error', id: `${id}-error`, hidden: '' }, text || '');
}

function buildField(field) {
  uid += 1;
  const id = `sponsor-form-${field.name}-${uid}`;
  const wrap = createTag('div', { class: `sponsor-form-field field-${field.name.replace(/_/g, '-')}` });
  const label = createTag('label', { for: id }, field.label);
  if (field.required) label.append(createTag('span', { class: 'sponsor-form-required', 'aria-hidden': 'true' }, '*'));
  let control;
  if (field.type === 'select') {
    control = createTag('select', { id, name: field.name });
    control.append(createTag('option', { value: '', selected: '', disabled: '' }, field.placeholder));
    (field.options || []).forEach((o) => control.append(createTag('option', { value: o }, o)));
  } else {
    control = createTag('input', { id, name: field.name, type: field.type, autocomplete: field.autocomplete || 'off' });
    if (field.maxlength) control.maxLength = field.maxlength;
  }
  if (field.required) control.required = true;
  wrap.append(label, control);
  if (field.error) {
    wrap.append(errorFor(id, field.error));
    control.setAttribute('aria-describedby', `${id}-error`);
  }
  return wrap;
}

function buildOptIn() {
  uid += 1;
  const id = `sponsor-form-optin-${uid}`;
  const fieldset = createTag('fieldset', { class: 'sponsor-form-field sponsor-form-optin', 'aria-describedby': `${id}-error` });
  const legend = createTag('legend', {}, OPT_IN.legend);
  legend.append(createTag('span', { class: 'sponsor-form-required', 'aria-hidden': 'true' }, '*'));
  const options = createTag('div', { class: 'sponsor-form-radios' });
  ['Yes', 'No'].forEach((v) => {
    const input = createTag('input', { type: 'radio', name: OPT_IN.name, value: v, id: `${id}-${v.toLowerCase()}`, required: '' });
    options.append(createTag('label', { for: input.id }, [input, ` ${v}`]));
  });
  fieldset.append(legend, options, errorFor(id, OPT_IN.error));
  return fieldset;
}

function showErrors(form) {
  let first = null;
  form.querySelectorAll('.sponsor-form-field').forEach((field) => {
    if (field.hidden) return;
    const controls = [...field.querySelectorAll('input, select')];
    const invalid = controls.length && !controls.some((c) => c.type === 'radio' && c.checked) && controls.some((c) => !c.checkValidity());
    const message = field.querySelector('.sponsor-form-error');
    controls.forEach((c) => c.setAttribute('aria-invalid', String(invalid)));
    if (message) message.hidden = !invalid;
    if (invalid && !first) first = controls[0];
  });
  return first;
}

export function payloadOf(form, eventHost) {
  const value = (name) => form.querySelector(`[name="${name}"]`)?.value.trim() || '';
  const area = form.querySelector('.field-area-of-expertise');
  return {
    eventhost: eventHost,
    first_name: value('first_name'),
    last_name: value('last_name'),
    title: value('title'),
    email: value('email'),
    phone: value('phone'),
    company: value('company'),
    company_type: value('company_type'),
    area_of_expertise: area && !area.hidden ? value('area_of_expertise') : '',
    how_did_you_hear_about_event: value('how_did_you_hear_about_event'),
    referral_name: value('referral_name'),
    promo_email: form.querySelector(`[name="${OPT_IN.name}"]:checked`)?.value || '',
  };
}

async function subscribe(email, config, consent) {
  if (!config.subscription) return;
  try {
    await fetch(SUBSCRIBE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ email, sname: config.subscription, consent_notice: consent?.innerHTML || '', current_url: window.location.href }),
    });
  } catch (e) {
    // as on the source, a failed opt-in call doesn't stop the lead
    window.lana?.log(`sponsor-form: subscription failed: ${e.message}`, { tags: 'sponsor-form' });
  }
}

async function sendLead(payload, config) {
  const res = await fetch(config.endpoint, { method: 'POST', body: new URLSearchParams(payload) });
  const data = await res.json().catch(() => ({}));
  return res.ok && data.eventhost === config['event-host'];
}

export default function init(el) {
  const { config, intro } = readConfig(el);
  const form = createTag('form', { class: 'sponsor-form-form', novalidate: '' });
  const fields = FIELDS.map(buildField);
  form.append(...fields);

  // area of expertise: options and visibility follow the company type
  const areaField = form.querySelector('.field-area-of-expertise');
  const areaSelect = areaField.querySelector('select');
  const area = FIELDS.find((f) => f.name === 'area_of_expertise');
  const typeSelect = form.querySelector('[name="company_type"]');
  const updateArea = () => {
    const options = area.byType[typeSelect.value];
    areaField.hidden = !options;
    areaSelect.replaceChildren(createTag('option', { value: '', selected: '', disabled: '' }, area.placeholder));
    (options || []).forEach((o) => areaSelect.append(createTag('option', { value: o }, o)));
  };
  typeSelect.addEventListener('change', updateArea);
  updateArea();

  const honeypot = createTag('div', { class: 'sponsor-form-hp', 'aria-hidden': 'true' }, createTag('input', { type: 'text', name: HONEYPOT, tabindex: '-1', autocomplete: 'off' }));
  form.append(honeypot, buildOptIn());
  if (config.consent) form.append(createTag('div', { class: 'sponsor-form-consent' }, [...config.consent.childNodes]));
  const status = createTag('p', { class: 'sponsor-form-status', role: 'alert', hidden: '' });
  const submit = createTag('button', { type: 'submit', class: 'con-button fill button-md' }, 'Submit');
  form.append(createTag('p', { class: 'sponsor-form-note' }, '*Required'), status, createTag('div', { class: 'sponsor-form-actions' }, submit));

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    status.hidden = true;
    if (form.querySelector(`[name="${HONEYPOT}"]`).value) return;
    const invalid = showErrors(form);
    if (invalid) { invalid.focus(); return; }
    const payload = payloadOf(form, config['event-host']);
    if (!env.isLive()) {
      // eslint-disable-next-line no-console
      console.info('sponsor-form (preview dry run, nothing sent):', payload);
      env.navigate(config.redirect);
      return;
    }
    submit.disabled = true;
    try {
      if (payload.promo_email === 'Yes') await subscribe(payload.email, config, config.consent ? form.querySelector('.sponsor-form-consent') : null);
      if (await sendLead(payload, config)) {
        env.navigate(config.redirect);
        return;
      }
      throw new Error('unexpected response');
    } catch (e) {
      status.textContent = config.error || DEFAULT_ERROR;
      status.hidden = false;
      window.lana?.log(`sponsor-form: submit failed: ${e.message}`, { tags: 'sponsor-form' });
    } finally {
      submit.disabled = false;
    }
  });
  // after a first submit attempt, messages update as fields are fixed
  ['input', 'change'].forEach((type) => form.addEventListener(type, () => {
    if (form.dataset.tried) showErrors(form);
  }));
  submit.addEventListener('click', () => { form.dataset.tried = 'true'; });

  el.replaceChildren(...(intro ? [createTag('div', { class: 'sponsor-form-intro' }, [...intro.childNodes])] : []), form);
}
