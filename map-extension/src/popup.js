function setMsg(text, color) {
  const el = document.getElementById('msg');
  el.textContent = text;
  el.style.color = color || '#6ea8d6';
}

document.getElementById('btn-toggle').addEventListener('click', () => {
  chrome.runtime.sendMessage({ action: 'togglePanelFromPopup' }, (response) => {
    if (chrome.runtime.lastError || response?.error) {
      setMsg('Открой карту сначала', '#d63a3a');
      return;
    }
    if (response?.status === 'shown')  setMsg('Показана ✓', '#4a9a4a');
    else if (response?.status === 'hidden') setMsg('Скрыта ✓', '#c8a020');
    else if (response?.status === 'not_found') setMsg('Обнови страницу', '#d63a3a');
    else setMsg('Готово ✓', '#4a9a4a');
  });
});
