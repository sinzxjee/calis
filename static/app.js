const form = document.querySelector('#workout-form');
const list = document.querySelector('#history-list');
const status = document.querySelector('#form-status');
const today = new Date();
form.elements.date.value = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);

const STORAGE_KEY = 'calis-workouts-v1';

function storedWorkouts() {
  try {
    const items = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(items) ? items : [];
  } catch { return []; }
}

function makeWorkoutReport(data) {
  const pain = data.pain && data.pain !== 'none' ? `${data.pain} (mức ${data.pain_level || 0}/10)` : 'Không đau/khó chịu';
  return [
    `Báo cáo tập calisthenics — ${data.date || ''}`,
    `Buổi: ${data.session || ''} | Thời lượng: ${Number(data.duration || 0)} phút`,
    `Bài tập: ${data.exercises || 'Chưa ghi'}`,
    `Đau/khó chịu: ${pain}`,
    `Ghi chú: ${data.notes || 'Không có'}`,
    'Hãy dùng báo cáo này để cập nhật tiến trình của tôi trong chính cuộc trò chuyện này. Phản hồi ngắn về buổi tập và gợi ý buổi kế tiếp dựa trên nhật ký, kỹ thuật và cảm giác cơ thể. Chỉ tăng độ khó từ từ khi tập ổn và không đau tăng; nếu có đau, ưu tiên nghỉ hoặc điều chỉnh, không chẩn đoán.',
  ].join('\n');
}

async function api(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  if (path === '/api/workouts' && method === 'GET') return storedWorkouts();
  if (path === '/api/workouts' && method === 'POST') {
    const data = JSON.parse(options.body || '{}');
    if (!data.date || !data.session) throw new Error('Vui lòng chọn ngày và buổi tập.');
    const item = { ...data, id: `${Date.now()}${Math.random().toString(16).slice(2)}` };
    localStorage.setItem(STORAGE_KEY, JSON.stringify([item, ...storedWorkouts()].slice(0, 200)));
    return item;
  }
  const workoutPath = path.match(/^\/api\/workouts\/(.+)$/);
  if (workoutPath && method === 'DELETE') {
    const id = decodeURIComponent(workoutPath[1]);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(storedWorkouts().filter(item => item.id !== id)));
    return null;
  }
  if (path === '/api/chat-update' && method === 'POST') return { message: makeWorkoutReport(JSON.parse(options.body || '{}')) };
  throw new Error('Không thể hoàn thành thao tác.');
}

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

function weekStart(date = new Date()) {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return start;
}

function render(workouts) {
  const start = weekStart();
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  const week = workouts.filter(item => {
    const date = new Date(`${item.date}T00:00:00`);
    return date >= start && date < end;
  });
  document.querySelector('#week-count').textContent = week.length;
  document.querySelector('#week-minutes').textContent = week.reduce((sum, item) => sum + Number(item.duration || 0), 0);
  document.querySelector('#week-progress').style.width = `${Math.min(week.length / 3 * 100, 100)}%`;
  document.querySelector('#week-caption').textContent = week.length >= 3 ? 'Tuần mục tiêu hoàn thành.' : 'Mỗi buổi là một bước tiến.';
  document.querySelector('#history-count').textContent = `${workouts.length} BUỔI`;
  if (!workouts.length) {
    list.innerHTML = '<div class="empty-history">Nhật ký của bạn sẽ xuất hiện ở đây sau buổi tập đầu tiên.</div>';
    return;
  }
  list.innerHTML = workouts.map(item => {
    const formatted = new Date(`${item.date}T00:00:00`).toLocaleDateString('vi-VN', { day: '2-digit', month: 'short', year: 'numeric' });
    const detail = item.exercises || 'Chưa ghi bài tập';
    const note = [item.duration ? `${item.duration} phút` : '', item.pain && item.pain !== 'none' ? `Đau: ${item.pain} (${item.pain_level}/10)` : 'Không đau', item.notes].filter(Boolean).join(' · ');
    return `<article class="history-item"><span class="history-date">${escapeHtml(formatted)}</span><span class="history-badge">${escapeHtml(item.session)}</span><span class="history-detail">${escapeHtml(detail)}<small>${escapeHtml(note)}</small></span><span class="history-actions"><button class="report-button" type="button" data-report="${escapeHtml(item.id)}">Báo cáo</button><button class="delete-button" type="button" data-delete="${escapeHtml(item.id)}" aria-label="Xóa buổi tập">×</button></span></article>`;
  }).join('');
}

async function refresh() { render(await api('/api/workouts')); }

form.addEventListener('submit', async event => {
  event.preventDefault();
  const button = form.querySelector('[type="submit"]');
  const idleLabel = button.innerHTML;
  const data = Object.fromEntries(new FormData(form));
  button.disabled = true;
  button.setAttribute('aria-busy', 'true');
  button.textContent = 'Đang lưu…';
  status.textContent = '';
  try {
    await api('/api/workouts', { method: 'POST', body: JSON.stringify(data) });
    await refresh();
    form.elements.exercises.value = '';
    form.elements.notes.value = '';
    form.elements.pain.value = 'none';
    form.elements.pain_level.value = '0';
    status.textContent = 'Đã lưu buổi tập trên thiết bị này.';
    button.textContent = 'Đã lưu';
    window.setTimeout(() => { button.innerHTML = idleLabel; }, 1400);
  } catch (error) {
    status.textContent = `${error.message} Bạn có thể thử lưu lại.`;
    button.innerHTML = idleLabel;
  } finally {
    button.disabled = false;
    button.removeAttribute('aria-busy');
  }
});

list.addEventListener('click', async event => {
  const report = event.target.closest('[data-report]');
  if (report) {
    report.disabled = true;
    try {
      const workouts = await api('/api/workouts');
      const workout = workouts.find(item => item.id === report.dataset.report);
      if (!workout) throw new Error('Không tìm thấy buổi tập này.');
      await createWorkoutReport(workout);
      document.querySelector('#share-output').scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (error) { status.textContent = error.message; }
    finally { report.disabled = false; }
    return;
  }
  const button = event.target.closest('[data-delete]');
  if (!button) return;
  try {
    await api(`/api/workouts/${encodeURIComponent(button.dataset.delete)}`, { method: 'DELETE' });
    await refresh();
  } catch (error) { status.textContent = error.message; }
});

async function createWorkoutReport(workout) {
  const result = await api('/api/chat-update', { method: 'POST', body: JSON.stringify(workout) });
  document.querySelector('#share-message').value = result.message;
  document.querySelector('#copy-status').textContent = 'Báo cáo đã sẵn sàng. Sao chép rồi dán vào cuộc trò chuyện này.';
  document.querySelector('#share-output').hidden = false;
}

document.querySelector('#share-button').addEventListener('click', async () => {
  try {
    const workouts = await api('/api/workouts');
    const output = document.querySelector('#share-output');
    if (!workouts.length) {
      document.querySelector('#copy-status').textContent = 'Hãy lưu ít nhất một buổi tập trước.';
      output.hidden = false;
      return;
    }
    await createWorkoutReport(workouts[0]);
    output.scrollIntoView({ behavior: 'smooth', block: 'center' });
  } catch (error) { status.textContent = error.message; }
});

document.querySelector('#copy-button').addEventListener('click', async () => {
  const field = document.querySelector('#share-message');
  try { await navigator.clipboard.writeText(field.value); }
  catch { field.select(); document.execCommand('copy'); }
  document.querySelector('#copy-status').textContent = 'Đã sao chép. Bạn có thể dán vào cuộc trò chuyện.';
});

refresh().catch(error => { list.innerHTML = `<div class="empty-history">${escapeHtml(error.message)}</div>`; });

const exerciseGuide = {
  'wall-pushup': {
    title: 'Chống đẩy tường', dose: '2 hiệp × 6–8 lần · nghỉ 45–60 giây', video: '5NPvv40gd3Q', videoStart: 0, videoEnd: 30, source: 'https://www.nhs.uk/live-well/exercise/strength-exercises/', sourceName: 'Cách chống đẩy tường của NHS',
    steps: ['Đứng cách tường khoảng một cánh tay; đặt hai bàn tay ngang ngực, rộng hơn vai một chút.', 'Giữ người thành một đường thẳng, từ đầu đến hông và chân.', 'Gập khuỷu tay để ngực tiến gần tường; đẩy tường nhẹ nhàng để trở lại.', 'Thở đều, không khóa khuỷu tay và không ưỡn lưng.'] ,
    caution: 'Nếu cổ tay khó chịu, dừng lại. Có thể đứng gần tường hơn để giảm độ khó.'
  },
  'sit-to-stand': {
    title: 'Đứng lên, ngồi xuống ghế', dose: '1–2 hiệp × 5–8 lần · chỉ khi đầu gối và lưng thấy ổn', video: '29WFLqHgYZ0', videoStart: 0, videoEnd: 30, source: 'https://www.nhs.uk/live-well/exercise/strength-exercises/', sourceName: 'Hướng dẫn sit-to-stand của NHS',
    steps: ['Đặt ghế chắc chắn sát tường để ghế không trượt; ngồi gần mép ghế, hai bàn chân đặt phẳng.', 'Nghiêng người nhẹ về trước rồi đứng lên từ từ, đầu gối hướng cùng chiều mũi chân.', 'Đứng vững trong chốc lát, sau đó đẩy hông ra sau và ngồi xuống có kiểm soát.', 'Có thể dùng tay vịn đùi hoặc ghế để hỗ trợ. Bắt đầu với 5 lần.'],
    caution: 'Bỏ qua bài này nếu đầu gối hoặc lưng dưới đau/khó chịu. Không cố đứng lên bằng đà.'
  },
  'calf-raise': {
    title: 'Nhón gót có vịn ghế', dose: '2 hiệp × 8–10 lần · nghỉ 45 giây', video: 'Im-laBJ-epY', videoStart: 0, videoEnd: 30, source: 'https://www.nhs.uk/live-well/exercise/strength-exercises/', sourceName: 'Hình minh họa calf raise của NHS',
    steps: ['Đứng sau ghế chắc chắn và đặt nhẹ hai tay lên lưng ghế để giữ thăng bằng.', 'Hai bàn chân song song, đứng thẳng; từ từ nhón cả hai gót lên.', 'Dừng ở độ cao thoải mái rồi hạ gót xuống thật chậm.', 'Giữ trọng lượng đều trên hai chân, không nhún hoặc nghiêng người.'],
    caution: 'Chỉ dùng ghế để giữ thăng bằng, không kéo mạnh ghế. Dừng nếu xuất hiện đau.'
  },
  'shoulder-blade': {
    title: 'Kéo hai bả vai nhẹ', dose: '2 hiệp × 8 lần · giữ nhẹ 2 giây', video: 'BaL1QgRc-5k', videoStart: 95, videoEnd: 125, source: 'https://www.southtees.nhs.uk/resources/shoulder-posture/', sourceName: 'Minh họa tư thế vai của South Tees NHS',
    steps: ['Ngồi hoặc đứng thoải mái, hai tay thả lỏng dọc thân.', 'Nhẹ nhàng đưa hai bả vai về phía sau và gần nhau; giữ cổ thả lỏng.', 'Giữ 2 giây rồi thả lỏng hoàn toàn. Đây là chuyển động nhỏ, không cần ưỡn lưng.', 'Lặp lại chậm và đều.'],
    caution: 'Không nhún vai lên tai hoặc siết mạnh. Dừng nếu vai hay lưng thấy đau.'
  },
  'hip-abduction': {
    title: 'Dang chân sang bên, vịn ghế', dose: '1–2 hiệp × 8 lần mỗi bên', video: 'm6lQ1A_CV90', videoStart: 0, videoEnd: 30, source: 'https://www.nhs.uk/live-well/exercise/strength-exercises/', sourceName: 'Minh họa sideways leg lift của NHS',
    steps: ['Đứng sau ghế chắc chắn và đặt tay lên lưng ghế để giữ thăng bằng.', 'Giữ thân người thẳng; đưa một chân sang bên một đoạn nhỏ, mũi chân hướng ra trước.', 'Không nghiêng người hoặc xoay hông. Hạ chân về chậm rồi đổi bên.', 'Bắt đầu với 5–8 lần mỗi bên trong phạm vi thoải mái.'],
    caution: 'Nếu đầu gối hoặc hông đau, bỏ qua bài này. Không nâng chân quá cao.'
  },
  'march': {
    title: 'Đi bộ nâng gối tại chỗ', dose: '3 lượt × 45 giây · nghỉ 30 giây', timerSeconds: 45, video: '_Ox0N-Ab3Sc', videoStart: 0, videoEnd: 30, source: 'https://www.nhs.uk/live-well/exercise/strength-and-flex-exercise-plan-how-to-videos/', sourceName: 'Video làm nóng và vận động nhẹ của NHS',
    steps: ['Đứng gần ghế hoặc tường nếu muốn có điểm tựa.', 'Bước tại chỗ, nâng từng bàn chân vừa đủ khỏi sàn; không cần nâng gối cao.', 'Tay vung nhẹ tự nhiên, thân người thẳng và thở đều.', 'Đi chậm đến vừa trong 45 giây; nghỉ nếu hụt hơi hoặc thấy khó chịu.'],
    caution: 'Đây là đi bộ tại chỗ nhẹ, không phải chạy nâng cao gối. Giảm nhịp hoặc dừng nếu đau hay chóng mặt.'
  },
  'shoulder-roll': {
    title: 'Xoay vai nhẹ', dose: '8 vòng ra sau, sau đó 8 vòng ra trước', video: 'BaL1QgRc-5k', videoStart: 30, videoEnd: 60, source: 'https://www.nhs.uk/live-well/exercise/strength-and-flex-exercise-plan-how-to-videos/', sourceName: 'Các video vận động nhẹ của NHS',
    steps: ['Đứng hoặc ngồi thẳng thoải mái, thả lỏng hai tay.', 'Nâng vai nhẹ lên, đưa ra sau rồi hạ xuống thành vòng tròn chậm.', 'Lặp lại 8 vòng nhỏ, đổi chiều 8 vòng.', 'Giữ cổ và hàm thư giãn; không xoay nhanh hoặc cố kéo căng.'],
    caution: 'Chỉ xoay trong phạm vi dễ chịu. Dừng nếu đau hoặc tê.'
  }
};

const exerciseDialog = document.querySelector('#exercise-dialog');
function formatClock(milliseconds) {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  const pad = value => String(value).padStart(2, '0');
  return hours ? `${pad(hours)}:${pad(minutes)}:${pad(remainder)}` : `${pad(minutes)}:${pad(remainder)}`;
}

const exerciseClock = document.querySelector('#exercise-clock');
const exerciseClockStatus = document.querySelector('#exercise-clock-status');
const exerciseTimerTarget = document.querySelector('#exercise-timer-target');
const exerciseTimerToggle = document.querySelector('#exercise-timer-toggle');
let exerciseElapsedMs = 0;
let exerciseStartedAt = null;
let exerciseTargetMs = 0;
let exerciseTimerInterval = null;
let exerciseTimerFinished = false;
let exerciseTimerMode = 'movement';

function currentExerciseElapsed() {
  return exerciseElapsedMs + (exerciseStartedAt === null ? 0 : performance.now() - exerciseStartedAt);
}

function renderExerciseClock() {
  const elapsed = currentExerciseElapsed();
  const shown = exerciseTargetMs ? Math.max(0, exerciseTargetMs - elapsed) : elapsed;
  exerciseClock.textContent = formatClock(shown);
  if (exerciseTargetMs && shown <= 0 && exerciseStartedAt !== null) {
    exerciseElapsedMs = exerciseTargetMs;
    exerciseStartedAt = null;
    exerciseTimerFinished = true;
    clearInterval(exerciseTimerInterval);
    exerciseTimerInterval = null;
    exerciseTimerToggle.textContent = 'Lặp lại';
    exerciseClockStatus.textContent = exerciseTimerMode === 'rest' ? 'Hết giờ nghỉ. Tiếp tục khi bạn sẵn sàng.' : 'Hết giờ. Nghỉ nếu cần rồi tiếp tục nhẹ nhàng.';
  }
}

function resetExerciseClock(message) {
  clearInterval(exerciseTimerInterval);
  exerciseTimerInterval = null;
  exerciseElapsedMs = 0;
  exerciseStartedAt = null;
  exerciseTargetMs = Math.max(0, Math.min(900, Number(exerciseTimerTarget.value) || 0)) * 1000;
  exerciseTimerFinished = false;
  exerciseTimerMode = 'movement';
  exerciseTimerToggle.textContent = 'Bắt đầu';
  exerciseClock.textContent = formatClock(exerciseTargetMs);
  exerciseClockStatus.textContent = message || (exerciseTargetMs ? 'Sẵn sàng đếm ngược.' : 'Để trống để bấm giờ lên.');
}

function toggleExerciseClock() {
  if (exerciseStartedAt !== null) {
    exerciseElapsedMs = currentExerciseElapsed();
    exerciseStartedAt = null;
    clearInterval(exerciseTimerInterval);
    exerciseTimerInterval = null;
    exerciseTimerToggle.textContent = 'Tiếp tục';
    exerciseClockStatus.textContent = 'Đã tạm dừng.';
    renderExerciseClock();
    return;
  }
  if (exerciseTimerFinished) resetExerciseClock();
  exerciseStartedAt = performance.now();
  exerciseTimerToggle.textContent = 'Tạm dừng';
  exerciseClockStatus.textContent = exerciseTimerMode === 'rest' ? 'Đang nghỉ.' : (exerciseTargetMs ? 'Đang đếm ngược.' : 'Đang bấm giờ.');
  exerciseTimerInterval = window.setInterval(renderExerciseClock, 200);
  renderExerciseClock();
}

exerciseTimerToggle.addEventListener('click', toggleExerciseClock);
document.querySelector('#exercise-timer-reset').addEventListener('click', () => resetExerciseClock('Đồng hồ đã đặt lại.'));
exerciseTimerTarget.addEventListener('input', () => resetExerciseClock());
document.querySelector('#exercise-rest').addEventListener('click', () => {
  exerciseTimerTarget.value = '45';
  resetExerciseClock('Đếm ngược thời gian nghỉ 45 giây.');
  exerciseTimerMode = 'rest';
  toggleExerciseClock();
});

document.querySelector('.exercise-list').parentElement.parentElement.addEventListener('click', event => {
  const button = event.target.closest('[data-exercise]');
  if (!button) return;
  const item = exerciseGuide[button.dataset.exercise];
  if (!item) return;
  document.querySelector('#exercise-title').textContent = item.title;
  document.querySelector('#exercise-dose').textContent = item.dose;
  document.querySelector('#exercise-steps').innerHTML = item.steps.map(step => `<li>${escapeHtml(step)}</li>`).join('');
  document.querySelector('#exercise-caution').textContent = item.caution;
  document.querySelector('#exercise-source').href = item.source;
  document.querySelector('#exercise-source').textContent = `${item.sourceName} ↗`;
  const image = document.querySelector('#exercise-image');
  image.src = `https://img.youtube.com/vi/${item.video}/hqdefault.jpg`;
  image.alt = `Khung hình minh họa: ${item.title}`;
  document.querySelector('#exercise-video').innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${item.video}?start=${item.videoStart || 0}&end=${item.videoEnd || 30}&rel=0" title="Video hướng dẫn ${escapeHtml(item.title)}" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>`;
  exerciseTimerTarget.value = item.timerSeconds ? String(item.timerSeconds) : '';
  resetExerciseClock(item.timerSeconds ? 'Động tác này có sẵn thời lượng 45 giây.' : 'Để trống để bấm giờ lên, hoặc nhập mục tiêu đếm ngược.');
  exerciseDialog.showModal();
});

document.querySelector('.dialog-close').addEventListener('click', () => exerciseDialog.close());
exerciseDialog.addEventListener('close', () => {
  if (exerciseStartedAt !== null) {
    exerciseElapsedMs = currentExerciseElapsed();
    exerciseStartedAt = null;
  }
  clearInterval(exerciseTimerInterval);
  exerciseTimerInterval = null;
  document.querySelector('#exercise-video').innerHTML = '';
});
exerciseDialog.addEventListener('click', event => { if (event.target === exerciseDialog) exerciseDialog.close(); });





const sessionTabs = Array.from(document.querySelectorAll('.session-tab'));
const sessionCards = Array.from(document.querySelectorAll('[data-session-card]'));
function selectSession(letter) {
  sessionTabs.forEach(tab => {
    const active = tab.dataset.session === letter;
    tab.classList.toggle('is-active', active);
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
  });
  sessionCards.forEach(card => card.classList.toggle('is-active', card.dataset.sessionCard === letter));
  const selected = `Buổi ${letter}`;
  if (form.elements.session.value !== selected) form.elements.session.value = selected;
}

sessionTabs.forEach((tab, index) => {
  tab.addEventListener('click', () => selectSession(tab.dataset.session));
  tab.addEventListener('keydown', event => {
    let next = index;
    if (event.key === 'ArrowRight') next = (index + 1) % sessionTabs.length;
    else if (event.key === 'ArrowLeft') next = (index - 1 + sessionTabs.length) % sessionTabs.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = sessionTabs.length - 1;
    else return;
    event.preventDefault();
    sessionTabs[next].focus();
    selectSession(sessionTabs[next].dataset.session);
  });
});

form.elements.session.addEventListener('change', () => {
  const match = form.elements.session.value.match(/Buổi ([ABC])/);
  if (match) selectSession(match[1]);
});

const quickNav = Array.from(document.querySelectorAll('.mobile-nav a'));
quickNav.forEach(link => link.addEventListener('click', () => {
  quickNav.forEach(item => {
    const active = item === link;
    item.classList.toggle('is-current', active);
    if (active) item.setAttribute('aria-current', 'location');
    else item.removeAttribute('aria-current');
  });
}));

selectSession('A');

const workoutClock = document.querySelector('#workout-clock');
const workoutClockStatus = document.querySelector('#workout-clock-status');
const workoutToggle = document.querySelector('#workout-toggle');
const workoutFinish = document.querySelector('#workout-finish');
let workoutElapsedMs = 0;
let workoutStartedAt = null;
let workoutTimerInterval = null;
let workoutFinished = false;

function currentWorkoutElapsed() {
  return workoutElapsedMs + (workoutStartedAt === null ? 0 : performance.now() - workoutStartedAt);
}

function renderWorkoutClock() { workoutClock.textContent = formatClock(currentWorkoutElapsed()); }

function pauseWorkoutClock(statusMessage = 'Đã tạm dừng.') {
  if (workoutStartedAt === null) return;
  workoutElapsedMs = currentWorkoutElapsed();
  workoutStartedAt = null;
  clearInterval(workoutTimerInterval);
  workoutTimerInterval = null;
  workoutToggle.textContent = 'Tiếp tục';
  workoutClockStatus.textContent = statusMessage;
  renderWorkoutClock();
}

workoutToggle.addEventListener('click', () => {
  if (workoutStartedAt !== null) {
    pauseWorkoutClock();
    return;
  }
  if (workoutFinished) return;
  workoutStartedAt = performance.now();
  workoutToggle.textContent = 'Tạm dừng';
  workoutFinish.disabled = false;
  workoutClockStatus.textContent = 'Đồng hồ đang chạy.';
  workoutTimerInterval = window.setInterval(renderWorkoutClock, 250);
  renderWorkoutClock();
});

workoutFinish.addEventListener('click', () => {
  if (workoutStartedAt !== null) pauseWorkoutClock('Đã kết thúc buổi tập.');
  if (!workoutElapsedMs) return;
  workoutFinished = true;
  workoutToggle.disabled = true;
  const minutes = Math.max(1, Math.round(workoutElapsedMs / 60000));
  form.elements.duration.value = minutes;
  const activeSession = document.querySelector('.session-tab.is-active')?.dataset.session;
  if (activeSession) form.elements.session.value = `Buổi ${activeSession}`;
  workoutClockStatus.textContent = `Đã điền ${minutes} phút vào nhật ký. Kiểm tra rồi lưu buổi tập.`;
  document.querySelector('#log-form').scrollIntoView({ behavior: 'smooth', block: 'start' });
});

document.querySelector('#workout-reset').addEventListener('click', () => {
  clearInterval(workoutTimerInterval);
  workoutTimerInterval = null;
  workoutElapsedMs = 0;
  workoutStartedAt = null;
  workoutFinished = false;
  workoutClock.textContent = '00:00';
  workoutToggle.disabled = false;
  workoutToggle.textContent = 'Bắt đầu';
  workoutFinish.disabled = true;
  workoutClockStatus.textContent = 'Chưa bắt đầu';
});

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    renderWorkoutClock();
    if (exerciseDialog.open) renderExerciseClock();
  }
});


