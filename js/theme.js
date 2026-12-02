/**
 * Tema claro/escuro compartilhado pelas páginas (o <head> já aplicou o tema
 * inicial antes da pintura). A escolha fica salva no localStorage.
 */
import { $, showToast } from './utils.js';

const THEME_KEY = 'annaka.natal.tema.v1';
const THEME_COLORS = { dark: '#3C0408', light: '#FBF3E6' };

function storedTheme() {
  try {
    const value = localStorage.getItem(THEME_KEY);
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[theme]);
  const btn = $('#btn-toggle-theme');
  if (btn) {
    const isLight = theme === 'light';
    btn.setAttribute('aria-pressed', String(isLight));
    btn.setAttribute('aria-label', isLight ? 'Ativar tema escuro' : 'Ativar tema claro');
    btn.title = isLight ? 'Tema claro ativo — mudar para escuro' : 'Tema escuro ativo — mudar para claro';
  }
}

export function setupTheme() {
  applyTheme(document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark');
  window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', (event) => {
    if (!storedTheme()) applyTheme(event.matches ? 'light' : 'dark');
  });
}

export function toggleTheme() {
  const next = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch {
    /* sem persistência: o tema vale só nesta visita */
  }
  applyTheme(next);
  showToast(next === 'light' ? '☀️ Tema claro ativado' : '🌙 Tema escuro ativado');
}
