const form = document.querySelector('#workout-form');
const list = document.querySelector('#history-list');
const status = document.querySelector('#form-status');
const today = new Date();
form.elements.date.value = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);

const STORAGE_KEY = 'calis-workouts-v1';
const PLAN_STORAGE_KEY = 'calis-plan-v1';
const PLAN_HISTORY_KEY = 'calis-plan-history-v1';
const SESSION_LOG_KEY = 'calis-active-session-v1';

function storedWorkouts() {
  try {
    const items = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(items) ? items : [];
  } catch { return []; }
}

function makeWorkoutReport(data) {
  const pain = data.pain && data.pain !== 'none' ? `${data.pain} (mức ${data.pain_level || 0}/10)` : 'Không đau/khó chịu';
  const setSummary = Array.isArray(data.sets) && data.sets.length
    ? data.sets.map(item => `${item.exercise}: ${item.sets.map(set => set.reps).join(' / ')}`).join('; ')
    : data.exercises || 'Chưa ghi';
  return [
    `Báo cáo tập calisthenics — ${data.date || ''}`,
    `Buổi: ${data.session || ''} | Thời lượng: ${Number(data.duration || 0)} phút`,
    `Bài tập/hiệp: ${data.exercises || setSummary}`,
    `Đau/khó chịu: ${pain}`,
    `Ghi chú: ${data.notes || 'Không có'}`,
    'Hãy dùng báo cáo này để cập nhật tiến trình trong chính cuộc trò chuyện: nhận xét ngắn và đề xuất buổi kế tiếp dựa trên số hiệp, mức khó và phản hồi cơ thể. Nếu cần chỉnh giáo án, kết thúc bằng một JSON code block có dạng {"calisPlan":{"sessions":{"A":{"title":"...","intro":"...","exercises":[{"id":"wall-pushup","dose":"2 hiệp × 6 lần"}]}}}}. Chỉ dùng mã bài có trong app. Tăng tải từ từ khi kỹ thuật ổn và không đau tăng; nếu đau thì đề xuất nghỉ hoặc giảm tải.',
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

function renderWeeklyChart(workouts) {
  const currentStart = weekStart();
  const weeks = Array.from({ length: 8 }, (_, index) => {
    const start = new Date(currentStart);
    start.setDate(start.getDate() - (7 * (7 - index)));
    const end = new Date(start);
    end.setDate(end.getDate() + 7);
    const items = workouts.filter(item => {
      const date = new Date(`${item.date}T00:00:00`);
      return date >= start && date < end;
    });
    return { start, count: items.length, minutes: items.reduce((sum, item) => sum + Number(item.duration || 0), 0) };
  });
  const maxMinutes = Math.max(20, ...weeks.map(week => week.minutes));
  const chart = document.querySelector('#week-chart');
  if (!chart) return;
  chart.innerHTML = weeks.map((week, index) => {
    const label = week.start.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
    const height = week.minutes ? Math.max(8, Math.round((week.minutes / maxMinutes) * 100)) : 4;
    const current = index === weeks.length - 1;
    return `<div class="week-column${current ? ' is-current' : ''}" role="listitem" aria-label="Tuần bắt đầu ${escapeHtml(label)}: ${week.count} buổi, ${week.minutes} phút"><span class="week-column-total">${week.count}</span><div class="week-column-track"><span style="height:${height}%"></span></div><span class="week-column-label">${escapeHtml(label)}</span><small>${week.minutes}′</small></div>`;
  }).join('');
  const first = weeks[0].start.toLocaleDateString('vi-VN', { day: 'numeric', month: 'short' });
  const last = weeks[7].start.toLocaleDateString('vi-VN', { day: 'numeric', month: 'short' });
  document.querySelector('#chart-period').textContent = `${first} – ${last}`;
  const total = weeks.reduce((sum, week) => sum + week.count, 0);
  document.querySelector('#chart-summary').textContent = total
    ? `${total} buổi · ${weeks.reduce((sum, week) => sum + week.minutes, 0)} phút trong 8 tuần gần nhất.`
    : 'Lưu buổi đầu tiên để bắt đầu biểu đồ tiến độ.';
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
  renderWeeklyChart(workouts);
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
  const sessionLetter = (data.session.match(/[ABC]/) || [])[0];
  data.sets = sessionLetter ? sessionSetSummary(sessionLetter, data.date) : [];
  button.disabled = true;
  button.setAttribute('aria-busy', 'true');
  button.textContent = 'Đang lưu…';
  status.textContent = '';
  try {
    await api('/api/workouts', { method: 'POST', body: JSON.stringify(data) });
    await refresh();
    if (sessionLetter) clearSessionSetLog(sessionLetter, data.date);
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
    title: 'Chống đẩy tường', dose: '2 hiệp × 6–8 lần · nghỉ 45–60 giây', duration: '3–4 phút', muscles: ['Ngực', 'Vai', 'Tay sau'], equipment: 'Tường trống', video: '5NPvv40gd3Q', videoStart: 0, videoEnd: 30, source: 'https://www.nhs.uk/live-well/exercise/strength-exercises/', sourceName: 'Cách chống đẩy tường của NHS',
    steps: ['Đứng cách tường khoảng một cánh tay; đặt hai bàn tay ngang ngực, rộng hơn vai một chút.', 'Giữ người thành một đường thẳng, từ đầu đến hông và chân.', 'Gập khuỷu tay để ngực tiến gần tường; đẩy tường nhẹ nhàng để trở lại.', 'Thở đều, không khóa khuỷu tay và không ưỡn lưng.'] ,
    caution: 'Nếu cổ tay khó chịu, dừng lại. Có thể đứng gần tường hơn để giảm độ khó.'
  },
  'sit-to-stand': {
    title: 'Đứng lên, ngồi xuống ghế', dose: '1–2 hiệp × 5–8 lần · chỉ khi đầu gối và lưng thấy ổn', duration: '3–4 phút', muscles: ['Đùi', 'Mông'], equipment: 'Ghế chắc chắn', video: '29WFLqHgYZ0', videoStart: 0, videoEnd: 30, source: 'https://www.nhs.uk/live-well/exercise/strength-exercises/', sourceName: 'Hướng dẫn sit-to-stand của NHS',
    steps: ['Đặt ghế chắc chắn sát tường để ghế không trượt; ngồi gần mép ghế, hai bàn chân đặt phẳng.', 'Nghiêng người nhẹ về trước rồi đứng lên từ từ, đầu gối hướng cùng chiều mũi chân.', 'Đứng vững trong chốc lát, sau đó đẩy hông ra sau và ngồi xuống có kiểm soát.', 'Có thể dùng tay vịn đùi hoặc ghế để hỗ trợ. Bắt đầu với 5 lần.'],
    caution: 'Bỏ qua bài này nếu đầu gối hoặc lưng dưới đau/khó chịu. Không cố đứng lên bằng đà.'
  },
  'calf-raise': {
    title: 'Nhón gót có vịn ghế', dose: '2 hiệp × 8–10 lần · nghỉ 45 giây', duration: '3 phút', muscles: ['Bắp chân'], equipment: 'Ghế chắc chắn', video: 'Im-laBJ-epY', videoStart: 0, videoEnd: 30, source: 'https://www.nhs.uk/live-well/exercise/strength-exercises/', sourceName: 'Hình minh họa calf raise của NHS',
    steps: ['Đứng sau ghế chắc chắn và đặt nhẹ hai tay lên lưng ghế để giữ thăng bằng.', 'Hai bàn chân song song, đứng thẳng; từ từ nhón cả hai gót lên.', 'Dừng ở độ cao thoải mái rồi hạ gót xuống thật chậm.', 'Giữ trọng lượng đều trên hai chân, không nhún hoặc nghiêng người.'],
    caution: 'Chỉ dùng ghế để giữ thăng bằng, không kéo mạnh ghế. Dừng nếu xuất hiện đau.'
  },
  'shoulder-blade': {
    title: 'Kéo hai bả vai nhẹ', dose: '2 hiệp × 8 lần · giữ nhẹ 2 giây', duration: '3 phút', muscles: ['Lưng trên', 'Vai sau'], equipment: 'Không cần dụng cụ', video: 'BaL1QgRc-5k', videoStart: 95, videoEnd: 125, source: 'https://www.southtees.nhs.uk/resources/shoulder-posture/', sourceName: 'Minh họa tư thế vai của South Tees NHS',
    steps: ['Ngồi hoặc đứng thoải mái, hai tay thả lỏng dọc thân.', 'Nhẹ nhàng đưa hai bả vai về phía sau và gần nhau; giữ cổ thả lỏng.', 'Giữ 2 giây rồi thả lỏng hoàn toàn. Đây là chuyển động nhỏ, không cần ưỡn lưng.', 'Lặp lại chậm và đều.'],
    caution: 'Không nhún vai lên tai hoặc siết mạnh. Dừng nếu vai hay lưng thấy đau.'
  },
  'hip-abduction': {
    title: 'Dang chân sang bên, vịn ghế', dose: '1–2 hiệp × 8 lần mỗi bên', duration: '3–4 phút', muscles: ['Mông bên', 'Hông'], equipment: 'Ghế chắc chắn', video: 'm6lQ1A_CV90', videoStart: 0, videoEnd: 30, source: 'https://www.nhs.uk/live-well/exercise/strength-exercises/', sourceName: 'Minh họa sideways leg lift của NHS',
    steps: ['Đứng sau ghế chắc chắn và đặt tay lên lưng ghế để giữ thăng bằng.', 'Giữ thân người thẳng; đưa một chân sang bên một đoạn nhỏ, mũi chân hướng ra trước.', 'Không nghiêng người hoặc xoay hông. Hạ chân về chậm rồi đổi bên.', 'Bắt đầu với 5–8 lần mỗi bên trong phạm vi thoải mái.'],
    caution: 'Nếu đầu gối hoặc hông đau, bỏ qua bài này. Không nâng chân quá cao.'
  },
  'march': {
    title: 'Đi bộ nâng gối tại chỗ', dose: '3 lượt × 45 giây · nghỉ 30 giây', duration: '4 phút', muscles: ['Tim mạch', 'Đùi', 'Bắp chân'], equipment: 'Không cần dụng cụ', timerSeconds: 45, video: '_Ox0N-Ab3Sc', videoStart: 0, videoEnd: 30, source: 'https://www.nhs.uk/live-well/exercise/strength-and-flex-exercise-plan-how-to-videos/', sourceName: 'Video làm nóng và vận động nhẹ của NHS',
    steps: ['Đứng gần ghế hoặc tường nếu muốn có điểm tựa.', 'Bước tại chỗ, nâng từng bàn chân vừa đủ khỏi sàn; không cần nâng gối cao.', 'Tay vung nhẹ tự nhiên, thân người thẳng và thở đều.', 'Đi chậm đến vừa trong 45 giây; nghỉ nếu hụt hơi hoặc thấy khó chịu.'],
    caution: 'Đây là đi bộ tại chỗ nhẹ, không phải chạy nâng cao gối. Giảm nhịp hoặc dừng nếu đau hay chóng mặt.'
  },
  'shoulder-roll': {
    title: 'Xoay vai nhẹ', dose: '8 vòng ra sau, sau đó 8 vòng ra trước', duration: '2 phút', muscles: ['Vai', 'Lưng trên'], equipment: 'Không cần dụng cụ', video: 'BaL1QgRc-5k', videoStart: 30, videoEnd: 60, source: 'https://www.nhs.uk/live-well/exercise/strength-and-flex-exercise-plan-how-to-videos/', sourceName: 'Các video vận động nhẹ của NHS',
    steps: ['Đứng hoặc ngồi thẳng thoải mái, thả lỏng hai tay.', 'Nâng vai nhẹ lên, đưa ra sau rồi hạ xuống thành vòng tròn chậm.', 'Lặp lại 8 vòng nhỏ, đổi chiều 8 vòng.', 'Giữ cổ và hàm thư giãn; không xoay nhanh hoặc cố kéo căng.'],
    caution: 'Chỉ xoay trong phạm vi dễ chịu. Dừng nếu đau hoặc tê.'
  }
};

const DEFAULT_PLAN = {
  A: { title: 'Nền tảng toàn thân', intro: 'Tập đẩy, đứng lên từ ghế và bắp chân.', exercises: [
    { id: 'wall-pushup', dose: '2 hiệp × 6–8 lần · nghỉ 45–60 giây' },
    { id: 'sit-to-stand', dose: '1–2 hiệp × 5–8 lần · chỉ nếu không đau' },
    { id: 'calf-raise', dose: '2 hiệp × 8–10 lần · nghỉ 45 giây' },
  ] },
  B: { title: 'Tư thế & ổn định', intro: 'Tập nhẹ phần thân trên và hông, có ghế để giữ thăng bằng.', exercises: [
    { id: 'shoulder-blade', dose: '2 hiệp × 8 lần · giữ 2 giây' },
    { id: 'hip-abduction', dose: '1–2 hiệp × 8 lần mỗi bên' },
    { id: 'wall-pushup', dose: '2 hiệp × 6 lần · nhẹ nhàng' },
  ] },
  C: { title: 'Vận động nhẹ', intro: 'Một buổi ngắn để cơ thể vận động thoải mái, không cần tập nhanh.', exercises: [
    { id: 'march', dose: '3 lượt × 45 giây · nghỉ 30 giây' },
    { id: 'calf-raise', dose: '2 hiệp × 8 lần · thật chậm' },
    { id: 'shoulder-roll', dose: '8 vòng ra sau, rồi 8 vòng ra trước' },
  ] },
};

function validPlanSessions(source, base = DEFAULT_PLAN) {
  if (!source || typeof source !== 'object') throw new Error('Thiếu mục sessions trong JSON.');
  const result = structuredClone(base);
  let changed = 0;
  for (const letter of ['A', 'B', 'C']) {
    const next = source[letter];
    if (next === undefined) continue;
    if (!next || typeof next !== 'object') throw new Error(`Buổi ${letter} không hợp lệ.`);
    if (next.title !== undefined) result[letter].title = String(next.title).trim().slice(0, 80);
    if (next.intro !== undefined) result[letter].intro = String(next.intro).trim().slice(0, 240);
    if (next.exercises !== undefined) {
      if (!Array.isArray(next.exercises) || next.exercises.length < 1 || next.exercises.length > 8) {
        throw new Error(`Buổi ${letter} cần có từ 1 đến 8 bài tập.`);
      }
      result[letter].exercises = next.exercises.map(exercise => {
        if (!exerciseGuide[exercise.id]) throw new Error(`Mã bài tập không được hỗ trợ: ${exercise.id || '(trống)'}`);
        const dose = String(exercise.dose || '').trim();
        if (!dose || dose.length > 120) throw new Error('Mỗi bài tập cần có chỉ dẫn số hiệp/lần ngắn.');
        return { id: exercise.id, dose };
      });
    }
    changed += 1;
  }
  if (!changed) throw new Error('JSON chưa có buổi A, B hoặc C để cập nhật.');
  return result;
}

function loadPlan() {
  try {
    const saved = JSON.parse(localStorage.getItem(PLAN_STORAGE_KEY) || 'null');
    if (!saved?.sessions) return { version: 1, updatedAt: null, sessions: structuredClone(DEFAULT_PLAN) };
    return { version: Math.max(1, Number(saved.version) || 1), updatedAt: saved.updatedAt || null, sessions: validPlanSessions(saved.sessions) };
  } catch { return { version: 1, updatedAt: null, sessions: structuredClone(DEFAULT_PLAN) }; }
}

let currentPlan = loadPlan();
let planHistory = [];
try { planHistory = JSON.parse(localStorage.getItem(PLAN_HISTORY_KEY) || '[]').slice(0, 20); } catch { planHistory = []; }

function renderPlan() {
  for (const letter of ['A', 'B', 'C']) {
    const card = document.querySelector(`[data-session-card="${letter}"]`);
    const session = currentPlan.sessions[letter];
    card.querySelector('h3').textContent = session.title;
    card.querySelector('.session-intro').textContent = session.intro;
    card.querySelector('.exercise-list').innerHTML = session.exercises.map((exercise, index) => {
      const guide = exerciseGuide[exercise.id];
      return `<button class="exercise-button" type="button" data-exercise="${escapeHtml(exercise.id)}" data-session="${letter}" data-plan-index="${index}"><span class="exercise-thumb"><img src="https://img.youtube.com/vi/${escapeHtml(guide.video)}/mqdefault.jpg" alt="Minh họa ${escapeHtml(guide.title)}" loading="lazy" decoding="async" width="112" height="72"><i>▶</i></span><span class="exercise-copy"><strong>${escapeHtml(guide.title)}</strong><small>${escapeHtml(exercise.dose)}</small><span class="exercise-meta"><span>◷ ${escapeHtml(guide.duration)}</span>${guide.muscles.map(muscle => `<span>${escapeHtml(muscle)}</span>`).join('')}<span>◇ ${escapeHtml(guide.equipment)}</span></span></span><span class="exercise-open">Xem ↗</span></button>`;
    }).join('');
  }
  const version = document.querySelector('#plan-version');
  if (version) version.textContent = currentPlan.version;
  const statusText = document.querySelector('#plan-status');
  if (statusText) statusText.textContent = currentPlan.updatedAt
    ? `Cập nhật ${new Date(currentPlan.updatedAt).toLocaleDateString('vi-VN')}. Lịch sử phiên bản được lưu trên thiết bị.`
    : 'Giáo án gốc tuần 1. Dán thay đổi từ phản hồi chat để lưu phiên bản mới.';
}

function renderPlanHistory() {
  const historyList = document.querySelector('#plan-history-list');
  if (!historyList) return;
  historyList.innerHTML = planHistory.length ? planHistory.map(item => {
    const date = new Date(item.updatedAt).toLocaleString('vi-VN', { dateStyle: 'medium', timeStyle: 'short' });
    const changes = Array.isArray(item.changes) ? `<ul>${item.changes.map(change => `<li>${escapeHtml(change)}</li>`).join('')}</ul>` : '';
    return `<li><strong>Phiên bản ${Number(item.version)}</strong><span>${escapeHtml(date)}</span><p>${escapeHtml(item.summary || 'Cập nhật giáo án')}</p>${changes}</li>`;
  }).join('') : '<li class="empty-history">Chưa có lần điều chỉnh nào.</li>';
}

function extractSessionSetLog() {
  try {
    const data = JSON.parse(localStorage.getItem(SESSION_LOG_KEY) || '{}');
    return data && typeof data === 'object' ? data : {};
  } catch { return {}; }
}

function setLogKey(session, index, id, date = form.elements.date.value) {
  return `${date}|${session}|${index}|${id}`;
}

function sessionSetSummary(session, date) {
  const log = extractSessionSetLog();
  return currentPlan.sessions[session].exercises.map((exercise, index) => ({
    exercise: exerciseGuide[exercise.id].title,
    sets: log[setLogKey(session, index, exercise.id, date)] || [],
  })).filter(item => item.sets.length);
}

function formatSessionSetText(session, date) {
  const log = extractSessionSetLog();
  return currentPlan.sessions[session].exercises.map((exercise, index) => {
    const sets = log[setLogKey(session, index, exercise.id, date)] || [];
    const details = sets.length ? sets.map((set, setIndex) => `hiệp ${setIndex + 1}: ${Number(set.reps)} lần`).join(', ') : 'chưa ghi hiệp';
    return `${exerciseGuide[exercise.id].title} — ${details}`;
  }).join('\n');
}

function clearSessionSetLog(session, date) {
  const log = extractSessionSetLog();
  for (const exercise of currentPlan.sessions[session].exercises) {
    const index = currentPlan.sessions[session].exercises.indexOf(exercise);
    delete log[setLogKey(session, index, exercise.id, date)];
  }
  localStorage.setItem(SESSION_LOG_KEY, JSON.stringify(log));
}

let activePlanExercise = null;

function renderSetTracker() {
  if (!activePlanExercise) return;
  const { session, index, id, dose } = activePlanExercise;
  const log = extractSessionSetLog();
  const key = setLogKey(session, index, id);
  const sets = log[key] || [];
  const target = Number((dose.match(/(\d+)\s*(?:hiệp|lượt)/i) || [])[1]) || 1;
  const repsInput = document.querySelector('#set-reps');
  const repsDefault = (dose.match(/×\s*(\d+)/) || [])[1] || '';
  repsInput.value = repsDefault;
  repsInput.placeholder = repsDefault ? `Ví dụ ${repsDefault}` : 'Nhập số lần';
  document.querySelector('#set-progress').textContent = `${sets.length} / ${target} hiệp`;
  document.querySelector('#set-list').innerHTML = sets.map((set, setIndex) => `<li><span>Hiệp ${setIndex + 1}: ${Number(set.reps)} lần</span><button type="button" data-remove-set="${setIndex}" aria-label="Xóa hiệp ${setIndex + 1}">Hoàn tác</button></li>`).join('');
}

function applyPlanUpdate(rawText) {
  let parsed;
  try {
    const jsonText = rawText.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    parsed = JSON.parse(jsonText);
  } catch { throw new Error('JSON không đọc được. Sao chép nguyên phần JSON trong phản hồi.'); }
  const source = parsed.calisPlan || parsed;
  const merged = validPlanSessions(source.sessions, currentPlan.sessions);
  const updatedSessions = Object.keys(source.sessions).filter(key => ['A', 'B', 'C'].includes(key));
  const changes = [];
  for (const letter of updatedSessions) {
    const before = currentPlan.sessions[letter];
    const after = merged[letter];
    if (before.title !== after.title) changes.push(`Buổi ${letter}: đổi tên thành “${after.title}”.`);
    const oldItems = before.exercises;
    const newItems = after.exercises;
    oldItems.forEach(oldItem => {
      const match = newItems.find(item => item.id === oldItem.id);
      if (!match) changes.push(`Buổi ${letter}: bỏ ${exerciseGuide[oldItem.id].title}.`);
      else if (match.dose !== oldItem.dose) changes.push(`Buổi ${letter}: ${exerciseGuide[oldItem.id].title}, ${oldItem.dose} → ${match.dose}.`);
    });
    newItems.forEach(newItem => {
      if (!oldItems.some(item => item.id === newItem.id)) changes.push(`Buổi ${letter}: thêm ${exerciseGuide[newItem.id].title} (${newItem.dose}).`);
    });
    if (before.intro !== after.intro) changes.push(`Buổi ${letter}: cập nhật mô tả buổi tập.`);
  }
  const updatedAt = new Date().toISOString();
  const nextVersion = currentPlan.version + 1;
  planHistory.unshift({ version: nextVersion, updatedAt, summary: `Cập nhật buổi ${updatedSessions.join(', ')}`, changes, sessions: merged });
  planHistory = planHistory.slice(0, 20);
  currentPlan = { version: nextVersion, updatedAt, sessions: merged };
  localStorage.setItem(PLAN_STORAGE_KEY, JSON.stringify(currentPlan));
  localStorage.setItem(PLAN_HISTORY_KEY, JSON.stringify(planHistory));
  renderPlan();
  renderPlanHistory();
  return `Đã lưu giáo án phiên bản ${nextVersion}.`;
}

renderPlan();
renderPlanHistory();
document.querySelector('#plan-exercise-ids').textContent = Object.entries(exerciseGuide).map(([id, item]) => `${id} — ${item.title}`).join(' · ');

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

document.querySelector('.plan-grid').addEventListener('click', event => {
  const button = event.target.closest('[data-exercise]');
  if (!button) return;
  const item = exerciseGuide[button.dataset.exercise];
  if (!item) return;
  const session = button.dataset.session || document.querySelector('.session-tab.is-active')?.dataset.session || 'A';
  const index = Number(button.dataset.planIndex) || 0;
  const planExercise = currentPlan.sessions[session].exercises[index];
  activePlanExercise = { session, index, id: button.dataset.exercise, dose: planExercise.dose };
  document.querySelector('#exercise-title').textContent = item.title;
  document.querySelector('#exercise-dose').textContent = planExercise.dose;
  document.querySelector('#exercise-meta').innerHTML = `<span>◷ ${escapeHtml(item.duration)}</span>${item.muscles.map(muscle => `<span>${escapeHtml(muscle)}</span>`).join('')}<span>◇ ${escapeHtml(item.equipment)}</span>`;
  document.querySelector('#exercise-session-name').textContent = `BUỔI ${session} · ĐỘNG TÁC ${index + 1}/${currentPlan.sessions[session].exercises.length}`;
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
  renderSetTracker();
  document.body.classList.add('is-working-out');
  exerciseDialog.showModal();
});

document.querySelector('#set-log').addEventListener('click', () => {
  if (!activePlanExercise) return;
  const reps = Number(document.querySelector('#set-reps').value);
  if (!Number.isInteger(reps) || reps < 1 || reps > 1000) {
    document.querySelector('#exercise-clock-status').textContent = 'Nhập số lần từ 1 đến 1000 trước khi ghi hiệp.';
    return;
  }
  const log = extractSessionSetLog();
  const key = setLogKey(activePlanExercise.session, activePlanExercise.index, activePlanExercise.id);
  log[key] ||= [];
  log[key].push({ reps, at: new Date().toISOString() });
  localStorage.setItem(SESSION_LOG_KEY, JSON.stringify(log));
  renderSetTracker();
  document.querySelector('#exercise-clock-status').textContent = 'Đã ghi hiệp. Nghỉ nếu cần trước khi tiếp tục.';
});

document.querySelector('#set-list').addEventListener('click', event => {
  const button = event.target.closest('[data-remove-set]');
  if (!button || !activePlanExercise) return;
  const log = extractSessionSetLog();
  const key = setLogKey(activePlanExercise.session, activePlanExercise.index, activePlanExercise.id);
  log[key]?.splice(Number(button.dataset.removeSet), 1);
  if (!log[key]?.length) delete log[key];
  localStorage.setItem(SESSION_LOG_KEY, JSON.stringify(log));
  renderSetTracker();
});

document.querySelector('#set-rest').addEventListener('click', () => document.querySelector('#exercise-rest').click());

document.querySelector('#plan-import-open').addEventListener('click', () => document.querySelector('#plan-import-dialog').showModal());
document.querySelector('#plan-history-open').addEventListener('click', () => {
  renderPlanHistory();
  document.querySelector('#plan-history-dialog').showModal();
});
document.querySelectorAll('[data-close-dialog]').forEach(button => button.addEventListener('click', () => {
  document.querySelector(`#${button.dataset.closeDialog}`)?.close();
}));
document.querySelector('#plan-apply').addEventListener('click', () => {
  const feedback = document.querySelector('#plan-import-status');
  try {
    feedback.textContent = applyPlanUpdate(document.querySelector('#plan-json').value);
    document.querySelector('#plan-json').value = '';
  } catch (error) { feedback.textContent = error.message; }
});

function downloadBackup() {
  const backup = {
    format: 'calis-backup', version: 1, exportedAt: new Date().toISOString(),
    workouts: storedWorkouts(), plan: currentPlan, planHistory,
    activeSessionSets: extractSessionSetLog(),
  };
  const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `calis-backup-${new Date().toISOString().slice(0, 10)}.json`;
  anchor.click();
  URL.revokeObjectURL(url);
  document.querySelector('#backup-status').textContent = 'Đã tải bản sao lưu về thiết bị.';
}

document.querySelector('#export-backup').addEventListener('click', downloadBackup);
document.querySelector('#import-backup').addEventListener('click', () => document.querySelector('#backup-file').click());
document.querySelector('#backup-file').addEventListener('change', async event => {
  const file = event.target.files?.[0];
  const message = document.querySelector('#backup-status');
  if (!file) return;
  try {
    const backup = JSON.parse(await file.text());
    if (backup.format !== 'calis-backup' || !Array.isArray(backup.workouts)) throw new Error('File không phải bản sao lưu Calis hợp lệ.');
    const merged = [...storedWorkouts()];
    const known = new Set(merged.map(item => item.id));
    backup.workouts.filter(item => item?.date && item?.session).forEach((item, index) => {
      const id = item.id || `import-${Date.now()}-${index}`;
      if (!known.has(id)) { merged.push({ ...item, id }); known.add(id); }
    });
    localStorage.setItem(STORAGE_KEY, JSON.stringify(merged.slice(0, 200)));
    if (backup.plan?.sessions) {
      currentPlan = { version: Math.max(currentPlan.version, Number(backup.plan.version) || 1), updatedAt: backup.plan.updatedAt || new Date().toISOString(), sessions: validPlanSessions(backup.plan.sessions) };
      localStorage.setItem(PLAN_STORAGE_KEY, JSON.stringify(currentPlan));
      renderPlan();
    }
    if (Array.isArray(backup.planHistory)) {
      planHistory = [...backup.planHistory, ...planHistory].slice(0, 20);
      localStorage.setItem(PLAN_HISTORY_KEY, JSON.stringify(planHistory));
      renderPlanHistory();
    }
    if (backup.activeSessionSets && typeof backup.activeSessionSets === 'object') {
      localStorage.setItem(SESSION_LOG_KEY, JSON.stringify({ ...extractSessionSetLog(), ...backup.activeSessionSets }));
    }
    await refresh();
    message.textContent = 'Đã nhập và gộp nhật ký, giáo án, hiệp tập từ bản sao lưu.';
  } catch (error) { message.textContent = error.message || 'Không thể đọc file này.'; }
  finally { event.target.value = ''; }
});

document.querySelector('#plan-json').value = '';

document.querySelector('.dialog-close').addEventListener('click', () => exerciseDialog.close());
exerciseDialog.addEventListener('close', () => {
  document.body.classList.remove('is-working-out');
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
  if (activeSession) {
    form.elements.session.value = `Buổi ${activeSession}`;
    form.elements.exercises.value = formatSessionSetText(activeSession, form.elements.date.value);
  }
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

const connectionStatus = document.querySelector('#connection-status');
function updateConnectionStatus() {
  const online = navigator.onLine;
  connectionStatus.textContent = online ? 'Đang kết nối' : 'Ngoại tuyến · bản đã lưu';
  connectionStatus.classList.toggle('is-offline', !online);
}
window.addEventListener('online', updateConnectionStatus);
window.addEventListener('offline', updateConnectionStatus);
updateConnectionStatus();

let deferredInstallPrompt = null;
const installButton = document.querySelector('#install-app');
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  deferredInstallPrompt = event;
  installButton.hidden = false;
});
installButton.addEventListener('click', async () => {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  installButton.hidden = true;
});
window.addEventListener('appinstalled', () => {
  installButton.hidden = true;
  connectionStatus.textContent = 'Calis đã được cài';
});

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  navigator.serviceWorker.register('./sw.js').catch(() => {
    connectionStatus.textContent = navigator.onLine ? 'Đang kết nối' : 'Ngoại tuyến';
  });
}


