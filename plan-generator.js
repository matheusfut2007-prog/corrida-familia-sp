// ============================================================
// Gerador de plano personalizado — lógica própria (sem chamar IA
// externa a cada pessoa: mais rápido, previsível e sem custo).
//
// Entrada: { age, weightKg, monthsRunning, avgPaceSecPerKm, level }
// Saída: { planType, zones, weeks: [...] }  (mesmo formato usado no app)
// ============================================================

function fmtPace(sec){
  const m = Math.floor(sec/60);
  const s = Math.round(sec%60);
  return m + ':' + String(s).padStart(2,'0') + '/km';
}

/**
 * Decide o tipo de plano com base em experiência.
 * - Nunca correu / corre há menos de 3 meses / nível "iniciante" -> walk-run 8 semanas
 * - Já corre com regularidade -> bloco de 6 semanas (paces calculados a partir do pace médio informado)
 */
function decidePlanType({ monthsRunning, level }){
  if (level === 'iniciante' || (monthsRunning ?? 0) < 3) return 'walk_run_8w';
  return 'block_6w';
}

/**
 * Zonas de treino derivadas do pace médio autoinformado.
 * Tratamos o pace médio como esforço "moderado" e derivamos
 * fácil/limiar/intervalado/repetição relativos a ele.
 * (Aproximação prática — refinar depois de uma prova cronometrada.)
 */
function deriveZones(avgPaceSecPerKm){
  const p = avgPaceSecPerKm;
  return {
    easy:  [p + 60, p + 90],   // mais lento que o médio, sem pressa
    tempo: [p - 30, p - 20],
    interval: [p - 55, p - 40],
    rep: [p - 80, p - 60],
  };
}

function zonesLabel(zones){
  return {
    easy: `${fmtPace(zones.easy[1])}–${fmtPace(zones.easy[0])}`,
    tempo: `${fmtPace(zones.tempo[1])}–${fmtPace(zones.tempo[0])}`,
    interval: `${fmtPace(zones.interval[1])}–${fmtPace(zones.interval[0])}`,
    rep: `${fmtPace(zones.rep[1])}–${fmtPace(zones.rep[0])}`,
  };
}

// ---------- Plano A: walk-run de 8 semanas (iniciante) ----------
function walkRunPlan(){
  return {
    planType: 'walk_run_8w',
    label: 'Caminhada/Corrida — 8 semanas (base para iniciantes)',
    weeks: [
      { week:1, sessions: [
        {day:'tue', label:'Terça', desc:'8x (correr 1min / caminhar 2min) — 24min total'},
        {day:'thu', label:'Quinta', desc:'8x (correr 1min / caminhar 2min) — 24min total'},
        {day:'sun', label:'Domingo (opcional)', desc:'Caminhada leve 25min'},
      ]},
      { week:2, sessions: [
        {day:'tue', label:'Terça', desc:'6x (correr 1min30 / caminhar 2min)'},
        {day:'thu', label:'Quinta', desc:'6x (correr 1min30 / caminhar 2min)'},
        {day:'sun', label:'Domingo (opcional)', desc:'Caminhada leve 25min'},
      ]},
      { week:3, sessions: [
        {day:'tue', label:'Terça', desc:'2x (correr 1min30, caminhar 1min30, correr 3min, caminhar 3min)'},
        {day:'thu', label:'Quinta', desc:'2x (correr 1min30, caminhar 1min30, correr 3min, caminhar 3min)'},
        {day:'sun', label:'Domingo (opcional)', desc:'Caminhada leve 30min'},
      ]},
      { week:4, sessions: [
        {day:'tue', label:'Terça', desc:'Correr 3min, caminhar 1min30, correr 5min, caminhar 2min30, correr 3min, caminhar 1min30, correr 5min'},
        {day:'thu', label:'Quinta', desc:'Mesmo bloco da terça'},
        {day:'sun', label:'Domingo (opcional)', desc:'Caminhada leve 30min'},
      ]},
      { week:5, sessions: [
        {day:'tue', label:'Terça', desc:'3x (correr 5min / caminhar 3min)'},
        {day:'thu', label:'Quinta', desc:'2x (correr 8min / caminhar 5min)'},
        {day:'sun', label:'Domingo (opcional)', desc:'Correr 20min contínuo (pode intercalar 1min de caminhada se precisar)'},
      ]},
      { week:6, sessions: [
        {day:'tue', label:'Terça', desc:'Correr 5min, caminhar 3min, correr 8min, caminhar 3min, correr 5min'},
        {day:'thu', label:'Quinta', desc:'2x (correr 10min / caminhar 3min)'},
        {day:'sun', label:'Domingo (opcional)', desc:'Correr 25min contínuo'},
      ]},
      { week:7, sessions: [
        {day:'tue', label:'Terça', desc:'Correr 25min contínuo, pace confortável'},
        {day:'thu', label:'Quinta', desc:'Correr 25min contínuo, pace confortável'},
        {day:'sun', label:'Domingo (opcional)', desc:'Correr 28min contínuo'},
      ]},
      { week:8, sessions: [
        {day:'tue', label:'Terça', desc:'Correr 28min contínuo'},
        {day:'thu', label:'Quinta', desc:'Correr 28min contínuo'},
        {day:'sun', label:'Domingo (opcional)', desc:'🏁 Correr 30min contínuo (ou experimentar um 5km leve)'},
      ]},
    ]
  };
}

// ---------- Plano B: bloco de 6 semanas (já corre) ----------
function blockPlan(zones){
  const E = fmtPace((zones.easy[0]+zones.easy[1])/2 - 15) + '–' + fmtPace((zones.easy[0]+zones.easy[1])/2 + 15);
  const T1 = fmtPace(zones.tempo[1]);
  const I1 = fmtPace(zones.interval[1]);

  return {
    planType: 'block_6w',
    label: 'Bloco de 6 semanas — melhora de base e velocidade',
    weeks: [
      { week:1, sessions: [
        {day:'tue', label:'Terça · Intervalado', desc:`15min fácil + 6x400m @${I1} (rec 200m trote) + 10min fácil`},
        {day:'thu', label:'Quinta · Tempo', desc:`15min fácil + 10min contínuo @${T1} + 10min fácil`},
        {day:'sun', label:'Domingo (opcional)', desc:`6-7km fácil (${E})`},
      ]},
      { week:2, sessions: [
        {day:'tue', label:'Terça · Intervalado', desc:`15min fácil + 8x400m @${I1} + 10min fácil`},
        {day:'thu', label:'Quinta · Tempo', desc:`15min fácil + 12min contínuo @${T1} + 10min fácil`},
        {day:'sun', label:'Domingo (opcional)', desc:`7-8km fácil (${E})`},
      ]},
      { week:3, sessions: [
        {day:'tue', label:'Terça · Intervalado', desc:`15min fácil + 5x600m @${I1} (rec 300m trote) + 10min fácil`},
        {day:'thu', label:'Quinta · Tempo', desc:`15min fácil + 2x8min @${T1} (rec 3min) + 10min fácil`},
        {day:'sun', label:'Domingo (opcional)', desc:`8km fácil (${E})`},
      ]},
      { week:4, label:'Semana de recuperação', sessions: [
        {day:'tue', label:'Terça · Intervalado leve', desc:`15min fácil + 6x400m @${I1} + 10min fácil`},
        {day:'thu', label:'Quinta · Tempo curto', desc:`15min fácil + 12min @${T1} + 10min fácil`},
        {day:'sun', label:'Domingo (opcional)', desc:`6km fácil leve (${E})`},
      ]},
      { week:5, sessions: [
        {day:'tue', label:'Terça · Intervalado', desc:`15min fácil + 4x800m @${I1} (rec 400m trote) + 10min fácil`},
        {day:'thu', label:'Quinta · Tempo', desc:`15min fácil + 16min contínuo @${T1} + 10min fácil`},
        {day:'sun', label:'Domingo (opcional)', desc:`8-9km fácil (${E})`},
      ]},
      { week:6, label:'Semana de polimento (taper)', sessions: [
        {day:'tue', label:'Terça · Leve', desc:'15min fácil + 4x400m leve + strides'},
        {day:'thu', label:'Quinta · Tempo curto', desc:`10min fácil + 8min @${T1} + strides`},
        {day:'sun', label:'Domingo · Prova', desc:'🏁 Tentativa de melhor tempo nos 5km'},
      ]},
    ]
  };
}

/**
 * Função principal: gera o plano completo de uma pessoa
 * a partir das respostas do onboarding.
 */
function generatePlan({ age, weightKg, monthsRunning, avgPaceSecPerKm, level }){
  const planType = decidePlanType({ monthsRunning, level });

  if (planType === 'walk_run_8w'){
    return { ...walkRunPlan(), zones: null };
  }

  const zones = deriveZones(avgPaceSecPerKm);
  return { ...blockPlan(zones), zones: zonesLabel(zones) };
}

// Utilitário: converte "5:30" (mm:ss) digitado no onboarding para segundos
function paceStrToSec(str){
  const [m, s] = str.split(':').map(Number);
  if (isNaN(m) || isNaN(s)) return null;
  return m*60 + s;
}

// Exporta pro escopo global (o app carrega este arquivo via <script>)
window.RunPlan = { generatePlan, paceStrToSec, fmtPace };
