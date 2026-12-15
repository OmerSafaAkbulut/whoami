import { h, safeUrl, shortUrl } from './dom.js';
import { contactLinks } from './cv.js';
import { currentMode, setMode } from './mode.js';

export function setupPalette({ getCv, openPdf }) {
  const dialog = document.getElementById('palette');
  const output = dialog.querySelector('.term-output');
  const form = dialog.querySelector('form');
  const input = form.elements.command;
  const history = [];
  let cursor = 0;

  const print = (...lines) => {
    for (const line of lines) output.append(h('p', { text: line }));
    output.scrollTop = output.scrollHeight;
  };

  const commands = {
    help: () =>
      print(
        'whoami            who this is',
        'contact           where to reach them',
        'mode [blue|red]   switch the theme',
        'pdf               download the CV as PDF',
        'clear             clear the screen',
        'exit              close this window',
      ),
    whoami: () => {
      const { basics } = getCv();
      print(basics.name, basics.label);
    },
    contact: () => {
      for (const l of contactLinks(getCv().basics)) {
        const url = safeUrl(l.href);
        if (url) print(`${l.label.toLowerCase().padEnd(10)}${shortUrl(url)}`);
      }
    },
    mode: (arg) => {
      setMode(arg === 'red' || arg === 'blue' ? arg : undefined);
      print(`mode: ${currentMode()}`);
    },
    pdf: () => {
      dialog.close();
      openPdf();
    },
    ls: () => print('activity.log  skills/  contact'),
    sudo: () => print('guest is not in the sudoers file. This incident will be reported.'),
    clear: () => output.replaceChildren(),
    exit: () => dialog.close(),
  };

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const line = input.value.trim();
    input.value = '';
    if (!line) return;
    history.push(line);
    cursor = history.length;
    print(`$ ${line}`);
    const [name, arg] = line.toLowerCase().split(/\s+/);
    const run = commands[name];
    if (run) run(arg);
    else print(`${name}: command not found. Try help.`);
  });

  input.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    cursor = Math.min(history.length, Math.max(0, cursor + (event.key === 'ArrowUp' ? -1 : 1)));
    input.value = history[cursor] ?? '';
  });

  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });

  addEventListener('keydown', (event) => {
    if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k') return;
    event.preventDefault();
    if (dialog.open) {
      dialog.close();
      return;
    }
    if (!getCv() || document.querySelector('dialog[open]')) return;
    if (!output.childElementCount) print('Type help to see what works.');
    dialog.showModal();
    input.focus();
  });
}
