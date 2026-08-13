// ============================================================
// App logic — auth, onboarding, plano dinâmico, diário e feed
// da família. Depende de: config.js, plan-generator.js, e do
// Supabase JS client (carregado via CDN no index.html).
// ============================================================

const RunPlan = window.RunPlan;
const genPlan = RunPlan.generatePlan;
const paceToSec = RunPlan.paceStrToSec;
const fmtP = RunPlan.fmtPace;
const sb = window.supabase.createClient(
  window.SUPABASE_CONFIG.url,
  window.SUPABASE_CONFIG.anonKey
);

let currentUser = null;
let currentProfile = null;
let planState = {}; // progresso de checkboxes, salvo em localStorage por usuário

const $ = (id) => document.getElementById(id);

/* ---------------- AUTH ---------------- */

async function initAuth(){
  const { data: { session } } = await sb.auth.getSession();
  if (session){
    currentUser = session.user;
    await afterLogin();
  } else {
    showScreen('auth');
  }
}

$('authForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = $('authEmail').value.trim();
  const password = $('authPassword').value;
  const mode = $('authMode').value; // 'login' | 'signup'
  $('authError').textContent = '';

  let result;
  if (mode === 'signup'){
    result = await sb.auth.signUp({ email, password });
  } else {
    result = await sb.auth.signInWithPassword({ email, password });
  }

  if (result.error){
    $('authError').textContent = result.error.message;
    return;
  }
  currentUser = result.data.user;
  await afterLogin();
});

$('authToggle').addEventListener('click', () => {
  const modeInput = $('authMode');
  const isSignup = modeInput.value === 'signup';
  modeInput.value = isSignup ? 'login' : 'signup';
  $('authSubmitBtn').textContent = isSignup ? 'Entrar' : 'Criar conta';
  $('authTitle').textContent = isSignup ? 'Entrar' : 'Criar conta';
  $('authToggle').textContent = isSignup ? 'Não tem conta? Criar uma' : 'Já tem conta? Entrar';
});

$('logoutBtn').addEventListener('click', async () => {
  await sb.auth.signOut();
  currentUser = null;
  currentProfile = null;
  showScreen('auth');
});

async function afterLogin(){
  const { data, error } = await sb
    .from('profiles')
    .select('*')
    .eq('id', currentUser.id)
    .maybeSingle();

  if (error){ console.error(error); }

  if (!data){
    showScreen('onboarding');
  } else {
    currentProfile = data;
    showScreen('app');
    renderPlan();
    renderEntries();
    renderFamily();
  }
}

function showScreen(name){
  ['auth','onboarding','app'].forEach(s => $('screen-'+s).style.display = (s===name ? 'block' : 'none'));
}

/* ---------------- ONBOARDING ---------------- */

$('onboardingForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const full_name = $('obName').value.trim();
  const age = parseInt($('obAge').value, 10);
  const weightKg = parseFloat($('obWeight').value);
  const monthsRunning = parseInt($('obMonths').value, 10);
  const level = $('obLevel').value;
  const avgPaceSecPerKm = paceToSec($('obPace').value) || 390; // default 6:30/km se vazio

  const plan = genPlan({ age, weightKg, monthsRunning, avgPaceSecPerKm, level });

  const { data, error } = await sb.from('profiles').insert({
    id: currentUser.id,
    full_name,
    age,
    weight_kg: weightKg,
    running_since_months: monthsRunning,
    avg_pace_sec_per_km: avgPaceSecPerKm,
    level,
    plan_type: plan.planType,
    plan_json: plan,
  }).select().single();

  if (error){
    alert('Erro ao salvar perfil: ' + error.message);
    return;
  }
  currentProfile = data;
  showScreen('app');
  renderPlan();
  renderEntries();
  renderFamily();
});

/* ---------------- TABS ---------------- */

document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll('.tab-btn').forEach(b=>b.classList.remove('active'));
    document.querySelectorAll('.tabpage').forEach(p=>p.classList.remove('active'));
    btn.classList.add('active');
    $('tab-'+btn.dataset.tab).classList.add('active');
    if (btn.dataset.tab === 'diario') renderEntries();
    if (btn.dataset.tab === 'familia') renderFamily();
  };
});

/* ---------------- PLANO (dinâmico por pessoa) ---------------- */

function planStorageKey(){ return 'plan_progress_' + currentUser.id; }
function loadPlanState(){
  try { return JSON.parse(localStorage.getItem(planStorageKey())) || {}; }
  catch(e){ return {}; }
}
function savePlanState(){ localStorage.setItem(planStorageKey(), JSON.stringify(planState)); }

function renderPlan(){
  planState = loadPlanState();
  const plan = currentProfile.plan_json;

  $('planHeader').innerHTML = `
    <h2>${plan.label}</h2>
    <p class="sub" style="margin:0 0 12px;">Plano de ${currentProfile.full_name} · gerado a partir do seu perfil</p>
  `;

  if (plan.zones){
    $('zonesCard').style.display = 'block';
    $('zonesBody').innerHTML = `
      <tr><th>Zona</th><th>Uso</th><th>Pace alvo</th></tr>
      <tr><td>Fácil (E)</td><td>Rodagem / aquecimento</td><td class="zone-pace">${plan.zones.easy}</td></tr>
      <tr><td>Limiar (T)</td><td>Tempo run</td><td class="zone-pace">${plan.zones.tempo}</td></tr>
      <tr><td>Intervalado (I)</td><td>VO2max</td><td class="zone-pace">${plan.zones.interval}</td></tr>
      <tr><td>Repetição (R)</td><td>Velocidade curta</td><td class="zone-pace">${plan.zones.rep}</td></tr>
    `;
  } else {
    $('zonesCard').style.display = 'none';
  }

  const container = $('weeks');
  container.innerHTML = '';
  plan.weeks.forEach(week => {
    const doneCount = week.sessions.filter((s,i) => planState['w'+week.week+'_s'+i]).length;
    const wDiv = document.createElement('div');
    wDiv.className = 'week' + (localStorage.getItem('open_w'+week.week) === '1' ? ' open' : '');
    const head = document.createElement('div');
    head.className = 'week-head';
    const pct = Math.round((doneCount / week.sessions.length) * 100);
    head.innerHTML = `<h3>Semana ${week.week}${week.label ? ' — ' + week.label : ''}</h3>
      <div class="week-meta">
        <span class="week-progress">${doneCount}/${week.sessions.length}</span>
        <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
        <span class="chev">›</span>
      </div>`;
    head.onclick = () => {
      wDiv.classList.toggle('open');
      localStorage.setItem('open_w'+week.week, wDiv.classList.contains('open') ? '1' : '0');
    };
    const body = document.createElement('div');
    body.className = 'week-body';
    week.sessions.forEach((s, i) => {
      const key = 'w'+week.week+'_s'+i;
      const isDone = !!planState[key];
      const row = document.createElement('div');
      row.className = 'session';
      row.innerHTML = `
        <div class="check ${isDone?'done':''}">${isDone?'✓':''}</div>
        <div class="session-body ${isDone?'done':''}">
          <div class="session-label ${s.day}">${s.label}</div>
          <div class="desc">${s.desc}</div>
          <button class="log-link" data-type="${s.day==='tue'?'Intervalado':s.day==='thu'?'Tempo':'Rodagem'}">+ registrar este treino</button>
        </div>`;
      row.querySelector('.check').onclick = () => { planState[key] = !planState[key]; savePlanState(); renderPlan(); };
      row.querySelector('.log-link').onclick = () => openModal(row.querySelector('.log-link').dataset.type);
      body.appendChild(row);
    });
    wDiv.appendChild(head);
    wDiv.appendChild(body);
    container.appendChild(wDiv);
  });
}

/* ---------------- DIÁRIO (Supabase: tabela workouts + storage) ---------------- */

let pendingPhotoFile = null;

$('photoInput').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  pendingPhotoFile = file;
  const reader = new FileReader();
  reader.onload = () => {
    const img = $('photoPreview');
    img.src = reader.result;
    img.style.display = 'block';
  };
  reader.readAsDataURL(file);
});

function calcPace(distKm, timeStr){
  if(!distKm || !timeStr) return '';
  const parts = timeStr.split(':').map(Number);
  if(parts.length !== 2 || isNaN(parts[0]) || isNaN(parts[1])) return '';
  const totalSec = parts[0]*60 + parts[1];
  const paceSec = totalSec / distKm;
  return fmtP(paceSec);
}
['entryDist','entryTime'].forEach(id => {
  $(id).addEventListener('input', () => {
    const d = parseFloat($('entryDist').value);
    const t = $('entryTime').value;
    $('entryPace').value = calcPace(d,t);
  });
});

function openModal(type){
  $('overlay').classList.add('open');
  $('entryDate').value = new Date().toISOString().slice(0,10);
  if (type) $('entryType').value = type;
  pendingPhotoFile = null;
  $('photoPreview').style.display='none';
  $('photoInput').value = '';
  $('entryDist').value='';
  $('entryTime').value='';
  $('entryPace').value='';
  $('entryFC').value='';
  $('entryRPE').value=5;
  $('rpeVal').textContent='5/10';
  $('entryObs').value='';
}
function closeModal(){ $('overlay').classList.remove('open'); }
$('overlay').addEventListener('click', (e)=>{ if(e.target.id==='overlay') closeModal(); });
$('entryRPE').addEventListener('input', function(){ $('rpeVal').textContent = this.value+'/10'; });
$('modalCancelBtn').addEventListener('click', closeModal);
window.openModal = openModal; // usado pelos botões "+ registrar este treino"

$('modalSaveBtn').addEventListener('click', async () => {
  const date = $('entryDate').value;
  if (!date){ alert('Coloca a data do treino.'); return; }

  let photo_url = null;
  if (pendingPhotoFile){
    const path = `${currentUser.id}/${Date.now()}_${pendingPhotoFile.name}`;
    const { error: upErr } = await sb.storage.from('workout-photos').upload(path, pendingPhotoFile);
    if (upErr){ alert('Erro ao subir foto: ' + upErr.message); return; }
    const { data: pub } = sb.storage.from('workout-photos').getPublicUrl(path);
    photo_url = pub.publicUrl;
  }

  const distance_km = parseFloat($('entryDist').value) || null;
  const timeStr = $('entryTime').value;
  let duration_sec = null, pace_sec_per_km = null;
  if (timeStr){
    const [m,s] = timeStr.split(':').map(Number);
    if (!isNaN(m) && !isNaN(s)){
      duration_sec = m*60+s;
      if (distance_km) pace_sec_per_km = Math.round(duration_sec/distance_km);
    }
  }

  const { error } = await sb.from('workouts').insert({
    user_id: currentUser.id,
    date,
    type: $('entryType').value,
    distance_km,
    duration_sec,
    pace_sec_per_km,
    avg_hr: parseInt($('entryFC').value,10) || null,
    rpe: parseInt($('entryRPE').value,10),
    notes: $('entryObs').value,
    photo_url,
  });

  if (error){ alert('Erro ao salvar treino: ' + error.message); return; }
  closeModal();
  renderEntries();
  renderFamily();
});

async function renderEntries(){
  const { data, error } = await sb
    .from('workouts')
    .select('*')
    .eq('user_id', currentUser.id)
    .order('date', { ascending: false });

  const container = $('entries');
  if (error){ container.innerHTML = `<div class="empty">Erro ao carregar: ${error.message}</div>`; return; }
  renderWorkoutList(container, data, false);
}

async function renderFamily(){
  const { data, error } = await sb
    .from('workouts')
    .select('*, profiles(full_name)')
    .order('date', { ascending: false })
    .limit(50);

  const container = $('familyEntries');
  if (error){ container.innerHTML = `<div class="empty">Erro ao carregar: ${error.message}</div>`; return; }
  renderWorkoutList(container, data, true);
}

function renderWorkoutList(container, list, showName){
  if (!list || list.length === 0){
    container.innerHTML = '<div class="empty">Nenhum treino registrado ainda.</div>';
    return;
  }
  container.innerHTML = '';
  list.forEach(entry => {
    const div = document.createElement('div');
    div.className = 'entry';
    const dateFmt = new Date(entry.date+'T00:00:00').toLocaleDateString('pt-BR', {day:'2-digit', month:'short', weekday:'short'});
    const nameTag = showName && entry.profiles ? entry.profiles.full_name + ' · ' : '';
    const timeStr = entry.duration_sec ? Math.floor(entry.duration_sec/60)+':'+String(entry.duration_sec%60).padStart(2,'0') : null;
    const paceStr = entry.pace_sec_per_km ? fmtP(entry.pace_sec_per_km) : null;
    div.innerHTML = `
      ${entry.photo_url ? `<img class="entry-photo" src="${entry.photo_url}">` : ''}
      <div class="entry-head">
        <span class="entry-date">${nameTag}${entry.type} · ${dateFmt}</span>
        ${entry.user_id === currentUser.id ? `<button class="del" data-id="${entry.id}">excluir</button>` : ''}
      </div>
      <div class="stat-row">
        ${entry.distance_km ? `<span class="stat">Dist: <b>${entry.distance_km}km</b></span>` : ''}
        ${timeStr ? `<span class="stat">Tempo: <b>${timeStr}</b></span>` : ''}
        ${paceStr ? `<span class="stat">Pace: <b>${paceStr}</b></span>` : ''}
        ${entry.avg_hr ? `<span class="stat">FC: <b>${entry.avg_hr}bpm</b></span>` : ''}
        ${entry.rpe ? `<span class="stat">RPE: <b>${entry.rpe}/10</b></span>` : ''}
      </div>
      ${entry.notes ? `<div class="obs">${entry.notes}</div>` : ''}
    `;
    const delBtn = div.querySelector('.del');
    if (delBtn) delBtn.onclick = () => deleteEntry(entry.id);
    container.appendChild(div);
  });
}

async function deleteEntry(id){
  if (!confirm('Apagar este registro?')) return;
  const { error } = await sb.from('workouts').delete().eq('id', id);
  if (error){ alert('Erro: ' + error.message); return; }
  renderEntries();
  renderFamily();
}

/* ---------------- INIT ---------------- */
initAuth();
