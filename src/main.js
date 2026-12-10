import './style.css';
import { business } from './business.js';
import { academy } from './academy.js';
import { career } from './career.js';
import { vizguard } from './vizguard.js';

const projects = {
  business: ['Business Intelligence', 'Sales & forecasting', '▥', business],
  academy: ['Smart Academy', 'School operations', '▧', academy],
  career: ['AI Career Assistant', 'CV & interview prep', '◇', career],
  vizguard: ['VizGuard AI', 'Chart & claim audit', '◎', vizguard],
};
const workspace = document.querySelector('#workspace');
const navigation = document.querySelector('#navigation');

function route() {
  const hash = location.hash.slice(1);
  if (hash === 'workspace') return workspace.focus();
  const active = Object.hasOwn(projects, hash) ? hash : 'business';
  navigation.innerHTML = Object.entries(projects).map(([id, [name, description, icon]]) => `
    <a href="#${id}" ${active === id ? 'aria-current="page"' : ''}><span class="nav-icon" aria-hidden="true">${icon}</span>
    <span>${name}<small>${description}</small></span></a>`).join('');
  document.title = `${projects[active][0]} | Fieldwork`;
  const screen = document.createElement('div');
  screen.className = `screen ${active}`;
  workspace.replaceChildren(screen);
  projects[active][3](screen);
  window.scrollTo(0, 0);
}

window.addEventListener('hashchange', route);
route();
